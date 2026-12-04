import { beforeEach, describe, expect, it, vi } from 'vitest'

let catalogDbHits = 0
let storesDbHits = 0
let rpcDbHits = 0

function makeSupabaseMock() {
  return {
    from(table) {
      const state = { table, slug: null }
      const chain = {
        select() {
          return chain
        },
        eq(col, val) {
          if (col === 'slug') state.slug = val
          return chain
        },
        order() {
          return chain
        },
        limit() {
          if (state.table === 'stores') {
            storesDbHits += 1
            return Promise.resolve({
              data: [{ slug: 'warkop-nusantara', name: 'Warkop Nusantara' }],
              error: null,
            })
          }
          return Promise.resolve({ data: [], error: null })
        },
        range() {
          return Promise.resolve({
            data: [{ id: 'p-1', name: 'Kopi Susu', price: 18000, sort: 1 }],
            error: null,
          })
        },
        async maybeSingle() {
          await new Promise((r) => setTimeout(r, 8))
          if (state.table === 'stores') {
            catalogDbHits += 1
            if (state.slug === 'warkop-nusantara') {
              return {
                data: {
                  id: 'store-1',
                  slug: 'warkop-nusantara',
                  name: 'Warkop Nusantara',
                  wa_number: '6281234567890',
                  is_active: true,
                  theme: 'terakota',
                  buyer_template: 'klasik',
                  logo_url: '',
                  tagline: '',
                },
                error: null,
              }
            }
            return { data: null, error: null }
          }
          return { data: null, error: null }
        },
        then(resolve) {
          return Promise.resolve({ data: [], error: null }).then(resolve)
        },
      }
      return chain
    },
    async rpc(name, args) {
      rpcDbHits += 1
      return { data: { ok: true, name, args }, error: null }
    },
  }
}

vi.mock('../server/supabase.js', async () => {
  const actual = await vi.importActual('../server/supabase.js')
  return {
    ...actual,
    supabaseFor: () => makeSupabaseMock(),
  }
})

import catalogHandler, { catalogCache } from '../api/catalog.js'
import storesHandler, { storesCache } from '../api/stores.js'
import rpcHandler, { rpcPublicLimiter } from '../api/rpc.js'

function mockReqRes({ method = 'GET', query = {}, body = {}, headers = {} } = {}) {
  const resHeaders = {}
  const out = { statusCode: 0, body: null, ended: false, headers: resHeaders }
  const req = { method, query, body, headers, socket: { remoteAddress: '127.0.0.1' } }
  const res = {
    setHeader(k, v) {
      resHeaders[k] = v
    },
    status(code) {
      out.statusCode = code
      return res
    },
    json(payload) {
      out.body = payload
      return res
    },
    end() {
      out.ended = true
      return res
    },
  }
  return { req, res, out }
}

describe('Brutal 15,000-Hit Load & Concurrency Stress Tests', () => {
  beforeEach(() => {
    catalogDbHits = 0
    storesDbHits = 0
    rpcDbHits = 0
    catalogCache.clear()
    storesCache.clear()
    rpcPublicLimiter.clear()
  })

  it('survives 15,000 concurrent buyer hits on GET /api/catalog with only 1 DB query (single-flight)', async () => {
    const t0 = performance.now()
    const batch = Array.from({ length: 15_000 }, () => {
      const { req, res, out } = mockReqRes({ method: 'GET', query: { slug: 'warkop-nusantara' } })
      return catalogHandler(req, res).then(() => out)
    })
    const results = await Promise.all(batch)
    const elapsedMs = performance.now() - t0

    expect(results).toHaveLength(15_000)
    for (const r of results) {
      expect(r.statusCode).toBe(200)
      expect(r.body.success).toBe(true)
      expect(r.body.store.slug).toBe('warkop-nusantara')
    }
    expect(catalogDbHits).toBe(1)
    expect(elapsedMs).toBeLessThan(5000)
  })

  it('caps memory and negative-caches 15,000 unknown-slug flood hits on /api/catalog', async () => {
    const batch = Array.from({ length: 15_000 }, (_, idx) => {
      // 3,000 slug palsu diulang 5x (simulasi bot/QR rusak massal)
      const slug = `toko-palsu-${idx % 3000}`
      const { req, res, out } = mockReqRes({ method: 'GET', query: { slug } })
      return catalogHandler(req, res).then(() => out)
    })
    const results = await Promise.all(batch)

    expect(results.every((r) => r.statusCode === 404)).toBe(true)
    expect(catalogCache.size()).toBeLessThanOrEqual(500)
  })

  it('survives 15,000 concurrent hits on GET /api/stores with single DB query', async () => {
    const batch = Array.from({ length: 15_000 }, () => {
      const { req, res, out } = mockReqRes({ method: 'GET' })
      return storesHandler(req, res).then(() => out)
    })
    const results = await Promise.all(batch)

    expect(results.every((r) => r.statusCode === 200 && r.body.stores.length === 1)).toBe(true)
    expect(storesDbHits).toBe(1)
  })

  it('handles 15,000 unique-IP hits on POST /api/rpc in O(1) bounded memory without O(N^2) stall', async () => {
    const t0 = performance.now()
    const batch = Array.from({ length: 15_000 }, (_, i) => {
      const ip = `10.${Math.floor(i / 65025) & 255}.${Math.floor(i / 255) & 255}.${i % 255}`
      const { req, res, out } = mockReqRes({
        method: 'POST',
        headers: { 'x-forwarded-for': ip },
        body: { name: 'create_order', args: { p_store_id: 'store-1' } },
      })
      return rpcHandler(req, res).then(() => out)
    })
    const results = await Promise.all(batch)
    const elapsedMs = performance.now() - t0

    expect(results.every((r) => r.statusCode === 200)).toBe(true)
    expect(rpcDbHits).toBe(15_000)
    expect(rpcPublicLimiter.size()).toBeLessThanOrEqual(5000)
    expect(elapsedMs).toBeLessThan(5000)

    // Spam dari 1 IP sama: 6 pertama lolos, ke-7..20 ditolak 429
    const spamOuts = []
    for (let j = 0; j < 20; j++) {
      const { req, res, out } = mockReqRes({
        method: 'POST',
        headers: { 'x-forwarded-for': '192.168.99.99' },
        body: { name: 'create_order', args: {} },
      })
      await rpcHandler(req, res)
      spamOuts.push(out.statusCode)
    }
    expect(spamOuts.slice(0, 6).every((s) => s === 200)).toBe(true)
    expect(spamOuts.slice(6).every((s) => s === 429)).toBe(true)
  })

  it('handles Capacitor Android CORS preflight OPTIONS and rejects malformed RPC args', async () => {
    const preflight = mockReqRes({ method: 'OPTIONS' })
    await rpcHandler(preflight.req, preflight.res)
    expect(preflight.out.statusCode).toBe(204)
    expect(preflight.out.headers['Access-Control-Allow-Origin']).toBe('*')

    const badArgs = mockReqRes({ method: 'POST', body: { name: 'create_order', args: ['invalid-array'] } })
    await rpcHandler(badArgs.req, badArgs.res)
    expect(badArgs.out.statusCode).toBe(400)
  })
})
