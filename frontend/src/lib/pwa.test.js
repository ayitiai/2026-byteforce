import { afterEach, describe, expect, it, vi } from 'vitest'
import { installGuide, installMode, promptInstall, setupPwa, usePwa } from './pwa.js'

afterEach(() => usePwa.setState({ promptEvent: null, installed: false, iosManual: false, online: true }))

describe('installable app', () => {
  it('offers the browser prompt, iOS instructions, or nothing once installed', () => {
    expect(installMode({ promptEvent: {}, installed: false, iosManual: false })).toBe('prompt')
    expect(installMode({ promptEvent: null, installed: false, iosManual: true })).toBe('ios')
    expect(installMode({ promptEvent: {}, installed: true, iosManual: true })).toBeNull()
    expect(installMode({ promptEvent: null, installed: false, iosManual: false })).toBeNull()
    expect(installMode({ promptEvent: null, installed: false, iosManual: false, guide: 'android' })).toBe('manual')
  })

  it('picks the manual steps of the browser in use', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'
    const android = 'Mozilla/5.0 (Android 15; Mobile; rv:140.0)'
    expect(installGuide(`${iphone} Version/18.0 Safari/604.1`, true)).toBe('ios-safari')
    expect(installGuide(`${iphone} CriOS/140.0 Safari/604.1`, true)).toBe('ios-other')
    expect(installGuide(`${iphone} [FBAN/FBIOS]`, true)).toBe('in-app')
    expect(installGuide(`${android} Gecko/140.0 Firefox/140.0`, false)).toBe('android')
    expect(installGuide('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0', false)).toBeNull()
  })

  it('keeps the install event for its own button and uses it once', async () => {
    setupPwa({ production: false })
    const event = new Event('beforeinstallprompt', { cancelable: true })
    event.prompt = vi.fn()
    event.userChoice = Promise.resolve({ outcome: 'accepted' })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(usePwa.getState().promptEvent).toBe(event)
    await expect(promptInstall()).resolves.toBe(true)
    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(usePwa.getState()).toMatchObject({ promptEvent: null, installed: true })
  })

  it('tracks connectivity and never registers the service worker in development', () => {
    const register = vi.fn()
    Object.defineProperty(navigator, 'serviceWorker', { value: { register }, configurable: true })
    setupPwa({ production: false })
    window.dispatchEvent(new Event('offline'))
    expect(usePwa.getState().online).toBe(false)
    window.dispatchEvent(new Event('online'))
    expect(usePwa.getState().online).toBe(true)
    expect(usePwa.getState().backOnline).toBe(true)
    window.dispatchEvent(new Event('load'))
    expect(register).not.toHaveBeenCalled()
  })
})
