import { describe, expect, it } from 'vitest'
import { MESSAGE_MAX, supportEmail, supportMailto, validateSupportMessage } from './supportMessage.js'

const valid = {
  name: 'Marie Joseph',
  email: 'marie@example.org',
  topic: 'bug',
  message: 'La page des ressources ne se charge pas sur mon téléphone.',
}

describe('support message', () => {
  it('accepts a complete message', () => {
    expect(validateSupportMessage(valid)).toEqual({})
  })

  it('reports each missing or invalid field', () => {
    const errors = validateSupportMessage({ name: ' ', email: 'marie@', topic: 'unknown', message: 'Trop court' })
    expect(Object.keys(errors).sort()).toEqual(['email', 'message', 'name', 'topic'])
  })

  it('refuses messages too long for a mailto link', () => {
    expect(validateSupportMessage({ ...valid, message: 'a'.repeat(MESSAGE_MAX + 1) }).message).toMatch(/1 500/)
  })

  it('builds an encoded mailto link with the topic, the message and the reply address', () => {
    const url = supportMailto('support@juripredictai.com', supportEmail(valid))
    expect(url.startsWith('mailto:support@juripredictai.com?subject=')).toBe(true)
    const params = new URLSearchParams(url.split('?')[1])
    expect(params.get('subject')).toBe('[JuriPredict] Signaler un problème technique — Marie Joseph')
    expect(params.get('body')).toContain('La page des ressources ne se charge pas')
    expect(params.get('body')).toContain('marie@example.org')
  })
})
