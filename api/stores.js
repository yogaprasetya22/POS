import { createSingleFlightCache } from '../server/single-flight-cache.js'
import { allow, supabaseFor } from '../server/supabase.js'

export const storesCache = createSingleFlightCache({
  freshTtlMs: 60_000,
  staleTtlMs: 300_000,
  maxEntries: 10,
})

// GET /api/stores -> toko aktif (nama & slug) untuk halaman depan
export default async function handler(req, res) {
  if (!allow(req, res, 'GET')) return
  const { status, payload } = await storesCache.getOrLoad('active-stores', async () => {
    const { data, error } = await supabaseFor(req).from('stores').select('slug, name').eq('is_active', true).order('name').limit(12)
    if (error) return { status: 500, payload: { success: false, error: error.message }, cacheable: false }
    return { status: 200, payload: { success: true, stores: data } }
  })

  if (status === 200) {
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300')
  }
  res.status(status).json(payload)
}
