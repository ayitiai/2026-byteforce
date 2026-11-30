import assert from 'node:assert/strict'
import test from 'node:test'
import { validateE2EAuthEnvironment } from './validate-e2e-auth-env.mjs'

const safeLocalSettings = {
  E2E_ENV: 'local',
  E2E_SUPABASE_PROJECT_REF: 'juripredict-e2e-local',
  E2E_SUPABASE_URL: 'http://127.0.0.1:54321',
  E2E_SUPABASE_ANON_KEY: 'sb_publishable_unit_placeholder',
  E2E_SUPABASE_TEST_USER_EMAIL: 'admin@juripredict.test',
  E2E_SUPABASE_TEST_USER_PASSWORD: 'local-placeholder-only',
  E2E_API_BASE_URL: 'http://127.0.0.1:3000',
}

test('accepts a structurally valid loopback-only configuration without performing auth', () => {
  assert.deepEqual(validateE2EAuthEnvironment(safeLocalSettings), {
    supabaseOrigin: 'http://127.0.0.1:54321',
    apiOrigin: 'http://127.0.0.1:3000',
    projectId: 'juripredict-e2e-local',
  })
})

test('rejects a remote Supabase project even when E2E_ENV says local', () => {
  assert.throws(
    () => validateE2EAuthEnvironment({
      ...safeLocalSettings,
      E2E_SUPABASE_URL: 'https://prod-ref.supabase.co',
    }),
    /loopback URL/,
  )
})

test('requires the configured local project id to match exactly', () => {
  assert.throws(
    () => validateE2EAuthEnvironment({ ...safeLocalSettings, E2E_SUPABASE_PROJECT_REF: 'another-local-project' }),
    /exactly match supabase\/config.toml project_id/,
  )
})

test('rejects a remote API host', () => {
  assert.throws(
    () => validateE2EAuthEnvironment({ ...safeLocalSettings, E2E_API_BASE_URL: 'https://api.example.test' }),
    /loopback URL/,
  )
})

test('rejects a private service-role key', () => {
  assert.throws(
    () => validateE2EAuthEnvironment({ ...safeLocalSettings, E2E_SUPABASE_ANON_KEY: 'sb_secret_private-placeholder' }),
    /publishable\/anon key/,
  )
})

test('requires test-only email addresses', () => {
  assert.throws(
    () => validateE2EAuthEnvironment({ ...safeLocalSettings, E2E_SUPABASE_TEST_USER_EMAIL: 'person@example.com' }),
    /reserved .test domain/,
  )
})
