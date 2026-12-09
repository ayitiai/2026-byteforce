// Writes a Markdown summary of a test run to $GITHUB_STEP_SUMMARY (and stdout).
//
//   node test-summary.mjs jest   <title> <report.json>   Jest --json / Vitest json reporter
//   node test-summary.mjs python <title> <unittest.log>  python -m unittest -v output
//
// Only counts and the names of failed tests are written: no environment
// variable, no request payload. Exits 0: the test step decides pass/fail.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

const [kind, title, file] = process.argv.slice(2)
const lines = [`### ${title}`, '']

function table(counts) {
  lines.push('| Passed | Failed | Skipped | Expected failures | Total |', '|---:|---:|---:|---:|---:|')
  lines.push(`| ${counts.passed} | ${counts.failed} | ${counts.skipped} | ${counts.expected ?? 0} | ${counts.total} |`, '')
}

if (!file || !existsSync(file)) {
  lines.push(`⚠️ No report found (\`${file}\`): the tests did not run to completion.`)
} else if (kind === 'jest') {
  const report = JSON.parse(readFileSync(file, 'utf8'))
  const skipped = (report.numPendingTests ?? 0) + (report.numTodoTests ?? 0)
  table({ passed: report.numPassedTests, failed: report.numFailedTests, skipped, total: report.numTotalTests })
  const suitesFailed = report.numFailedTestSuites ?? 0
  if (suitesFailed) lines.push(`❌ ${suitesFailed} test file(s) failed (including files that could not load).`, '')
  for (const suite of report.testResults ?? []) {
    for (const test of suite.assertionResults ?? []) {
      if (test.status === 'failed') lines.push(`- ❌ ${test.fullName ?? test.title}`)
    }
    if (suite.status === 'failed' && !(suite.assertionResults ?? []).some((t) => t.status === 'failed')) {
      lines.push(`- ❌ ${suite.name.split(/[\\/]/).slice(-2).join('/')} (file failed to run)`)
    }
  }
} else if (kind === 'python') {
  const log = readFileSync(file, 'utf8')
  const count = (pattern) => (log.match(pattern) ?? []).length
  const passed = count(/ \.\.\. ok$/gm)
  const skipped = count(/ \.\.\. skipped/gm)
  const expected = count(/ \.\.\. expected failure$/gm)
  const failed = count(/^(FAIL|ERROR): /gm) + count(/ \.\.\. unexpected success$/gm)
  const ran = /^Ran (\d+) tests?/m.exec(log)
  table({ passed, failed, skipped, expected, total: ran ? Number(ran[1]) : passed + failed + skipped + expected })
  for (const match of log.matchAll(/^(FAIL|ERROR): (.+)$/gm)) lines.push(`- ❌ ${match[1]}: ${match[2]}`)
  if (!ran) lines.push('⚠️ The test run did not finish (no "Ran N tests" line).')
}

const markdown = `${lines.join('\n')}\n`
process.stdout.write(markdown)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
