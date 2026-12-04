import { describe, expect, it } from 'vitest'
import { resolveApiUrl } from './api-url'

describe('resolveApiUrl', () => {
  it('keeps relative paths when base URL is empty', () => {
    expect(resolveApiUrl('/api/rpc', '')).toBe('/api/rpc')
    expect(resolveApiUrl('/api/midtrans?action=qris', undefined)).toBe('/api/midtrans?action=qris')
  })

  it('prepends base URL without trailing slash when configured', () => {
    expect(resolveApiUrl('/api/rpc', 'https://pos.example.com/')).toBe('https://pos.example.com/api/rpc')
    expect(resolveApiUrl('api/stores', 'https://pos.example.com')).toBe('https://pos.example.com/api/stores')
  })

  it('does not modify already absolute URLs', () => {
    expect(resolveApiUrl('https://cdn.example.com/a.png', 'https://pos.example.com')).toBe('https://cdn.example.com/a.png')
  })
})
