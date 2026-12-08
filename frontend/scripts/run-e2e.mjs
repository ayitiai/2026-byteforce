import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

const port = Number(process.env.PLAYWRIGHT_PORT ?? 5180)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PLAYWRIGHT_PORT must be a valid TCP port.')
}

const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  {
    cwd: process.cwd(),
    // Keep browser tests isolated from a developer's configured API endpoint.
    // Contract tests opt into a separately validated loopback origin.
    env: { ...process.env, VITE_API_BASE_URL: 'http://127.0.0.1:9', VITE_USE_MOCKS: 'false', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
    stdio: 'inherit',
    windowsHide: true,
  },
)

function waitForExit(child) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve({ code: child.exitCode, signal: child.signalCode })
  }
  return new Promise((resolve) => child.once('exit', (code, signal) => resolve({ code, signal })))
}

async function waitForServer() {
  const exit = waitForExit(server)
  const deadline = Date.now() + 30_000
  let lastError
  while (Date.now() < deadline) {
    const exited = await Promise.race([exit.then((result) => ({ result })), delay(100).then(() => null)])
    if (exited) throw new Error(`Vite exited before becoming ready (${exited.result.code ?? exited.result.signal}).`)
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`)
      if (response.ok) return
    } catch (error) {
      lastError = error
    }
    await delay(100)
  }
  throw new Error(`Vite did not become ready within 30 seconds. ${lastError?.message ?? ''}`)
}

async function stopServer() {
  if (server.exitCode !== null || server.signalCode !== null) {
    return { mode: 'already-exited', code: server.exitCode, signal: server.signalCode }
  }
  server.kill('SIGINT')
  const result = await Promise.race([waitForExit(server), delay(3_000).then(() => null)])
  if (result) return { mode: 'graceful', ...result }
  else {
    // Terminate only the Vite child this runner created; never a global Node process set.
    server.kill('SIGTERM')
    return { mode: 'SIGTERM-fallback', ...(await waitForExit(server)) }
  }
}

let runner
try {
  await waitForServer()
  runner = spawn(
    process.execPath,
    ['node_modules/playwright/cli.js', 'test', ...process.argv.slice(2)],
    {
      cwd: process.cwd(),
      env: { ...process.env, PLAYWRIGHT_PORT: String(port), PLAYWRIGHT_REUSE_SERVER: 'true' },
      stdio: 'inherit',
      windowsHide: true,
    },
  )
  const result = await waitForExit(runner)
  process.exitCode = result.code ?? 1
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  const shutdown = await stopServer()
  console.log(`[e2e] Vite shutdown: ${shutdown.mode}, code=${shutdown.code}, signal=${shutdown.signal}`)
}
