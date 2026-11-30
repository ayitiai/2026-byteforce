import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'

const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])
const LOCAL_SUPABASE_PORT = '54321'
const SUPABASE_CONFIG_PATH = fileURLToPath(new URL('../../supabase/config.toml', import.meta.url))
const EXPECTED_PROJECT_ID = 'juripredict-e2e-local'

function requireValue(env, name) {
  const value = env[name]?.trim()
  if (!value) throw new Error(`Missing required E2E setting: ${name}`)
  return value
}

function parseLocalUrl(value, name, { port } = {}) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error(`${name} must be a valid URL.`)
  }
  if (
    url.protocol !== 'http:' ||
    !LOOPBACK.has(url.hostname.toLowerCase()) ||
    url.username || url.password || url.search || url.hash
  ) {
    throw new Error(`${name} must be an HTTP loopback URL without credentials, query, or fragment.`)
  }
  if (port && url.port !== port) throw new Error(`${name} must use the local Supabase port ${port}.`)
  return url
}

function isPublishableAnonKey(value) {
  if (value.startsWith('sb_secret_') || value.startsWith('sb_service_role_')) return false
  if (value.startsWith('sb_publishable_')) return true

  const parts = value.split('.')
  if (parts.length !== 3) return false
  try {
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    return claims.role === 'anon'
  } catch {
    return false
  }
}

function readProjectId() {
  if (!existsSync(SUPABASE_CONFIG_PATH)) throw new Error('Local supabase/config.toml is missing.')
  const config = readFileSync(SUPABASE_CONFIG_PATH, 'utf8')
  const match = config.match(/^\s*project_id\s*=\s*["']([^"']+)["']\s*$/m)
  if (!match) throw new Error('Local Supabase project_id could not be read from supabase/config.toml.')
  return match[1]
}

export function validateE2EAuthEnvironment(env = process.env) {
  if (requireValue(env, 'E2E_ENV') !== 'local') {
    throw new Error('E2E_ENV must be exactly "local". Remote Supabase projects are disabled by this preflight.')
  }
  const expectedProjectId = readProjectId()
  if (expectedProjectId !== EXPECTED_PROJECT_ID) {
    throw new Error('supabase/config.toml project_id does not match the approved local test project id.')
  }
  if (requireValue(env, 'E2E_SUPABASE_PROJECT_REF') !== expectedProjectId) {
    throw new Error('E2E_SUPABASE_PROJECT_REF must exactly match supabase/config.toml project_id.')
  }

  const supabaseUrl = parseLocalUrl(requireValue(env, 'E2E_SUPABASE_URL'), 'E2E_SUPABASE_URL', { port: LOCAL_SUPABASE_PORT })
  const apiUrl = parseLocalUrl(requireValue(env, 'E2E_API_BASE_URL'), 'E2E_API_BASE_URL')
  const anonKey = requireValue(env, 'E2E_SUPABASE_ANON_KEY')
  if (!isPublishableAnonKey(anonKey)) {
    throw new Error('E2E_SUPABASE_ANON_KEY must be a publishable/anon key; private service-role keys are rejected.')
  }

  const email = requireValue(env, 'E2E_SUPABASE_TEST_USER_EMAIL')
  if (!/^[^@\s]+@[^@\s]+\.test$/i.test(email)) {
    throw new Error('E2E_SUPABASE_TEST_USER_EMAIL must use the reserved .test domain.')
  }
  requireValue(env, 'E2E_SUPABASE_TEST_USER_PASSWORD')

  return { supabaseOrigin: supabaseUrl.origin, apiOrigin: apiUrl.origin, projectId: expectedProjectId }
}

function loadLocalEnvironmentFile() {
  const envFile = resolve(process.cwd(), '.env.e2e.local')
  if (!existsSync(envFile)) return false
  if (typeof process.loadEnvFile !== 'function') throw new Error('Node.js with process.loadEnvFile support is required.')
  process.loadEnvFile(envFile)
  return true
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    loadLocalEnvironmentFile()
    const target = validateE2EAuthEnvironment()
    console.log(`[e2e-auth] Loopback configuration is structurally valid (${target.supabaseOrigin}, ${target.apiOrigin}).`)
    console.log('[e2e-auth] This preflight does not log in, create a session, or validate Supabase Auth/Nest.')
  } catch (error) {
    console.error(`[e2e-auth] ${error instanceof Error ? error.message : 'Configuration validation failed.'}`)
    process.exitCode = 1
  }
}
