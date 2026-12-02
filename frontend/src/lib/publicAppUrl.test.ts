import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { buildProductQrUrl, getPublicAppUrlInfo } from './publicAppUrl.ts'

describe('public app URL for product QR codes', () => {
  it('builds a full /qr/<publicCode> URL from VITE_PUBLIC_APP_URL', () => {
    const result = buildProductQrUrl(
      '11111111-2222-4333-8444-555555555555',
      'https://honeyfinder.example.com/',
    )
    assert.equal(result.isLocalOnly, false)
    assert.equal(result.origin, 'https://honeyfinder.example.com')
    assert.equal(
      result.url,
      'https://honeyfinder.example.com/qr/11111111-2222-4333-8444-555555555555',
    )
  })

  it('marks localhost configured origins as local-only', () => {
    const result = getPublicAppUrlInfo('http://127.0.0.1:5174', undefined)
    assert.equal(result.origin, 'http://127.0.0.1:5174')
    assert.equal(result.isLocalOnly, true)
  })

  it('marks missing public domain as local-only even on a browser origin', () => {
    const result = buildProductQrUrl('abc-code', undefined, 'http://localhost:5174')
    assert.equal(result.isLocalOnly, true)
    assert.equal(result.url, 'http://localhost:5174/qr/abc-code')
  })

  it('never encodes UUID-only payloads', () => {
    const code = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
    const { url } = buildProductQrUrl(code, 'https://app.honeyfinder.test')
    assert.match(url, /^https:\/\/app\.honeyfinder\.test\/qr\//)
    assert.notEqual(url, code)
  })
})
