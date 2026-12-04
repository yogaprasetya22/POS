import { createSingleFlightCache } from '../server/single-flight-cache.js'
import { allow, supabaseFor } from '../server/supabase.js'

// Cache LRU terbatas + single-flight: 15.000 hit bersamaan hanya memicu 1 query DB per slug.
export const catalogCache = createSingleFlightCache({
  freshTtlMs: 60_000,
  staleTtlMs: 300_000,
  negativeTtlMs: 10_000,
  maxEntries: 500,
})

// Produk diambil per 1.000 baris (batas bawaan PostgREST) supaya katalog besar tidak terpotong.
async function allProducts(db, storeId) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('products').select('*').eq('store_id', storeId).order('sort').order('id').range(from, from + 999)
    if (error) return { data: null, error }
    out.push(...data)
    if (data.length < 1000) return { data: out, error: null }
  }
}

// GET /api/catalog?slug=toko-saya  -> toko, kategori, produk, promo aktif (publik, dibatasi RLS)
export default async function handler(req, res) {
  if (!allow(req, res, 'GET')) return
  const slug = String(req.query?.slug || '').trim().toLowerCase()
  if (!slug || slug.length > 80) return res.status(400).json({ success: false, error: 'slug wajib diisi' })

  const { status, payload } = await catalogCache.getOrLoad(slug, async () => {
    const db = supabaseFor(req)
    const s = await db
      .from('stores')
      .select('id, slug, name, wa_number, is_active, theme, buyer_template, logo_url, tagline')
      .eq('slug', slug)
      .maybeSingle()
    if (s.error) return { status: 500, payload: { success: false, error: s.error.message }, cacheable: false }
    if (!s.data) return { status: 404, payload: { success: false, error: 'Toko tidak ditemukan' }, negative: true }

    const id = s.data.id
    const [c, p, pr] = await Promise.all([
      db.from('categories').select('*').eq('store_id', id).order('sort'),
      allProducts(db, id),
      db.from('promotions').select('*').eq('store_id', id).eq('is_active', true),
    ])
    const err = c.error ?? p.error ?? pr.error
    if (err) return { status: 500, payload: { success: false, error: err.message }, cacheable: false }

    return {
      status: 200,
      payload: { success: true, store: s.data, categories: c.data, products: p.data, promotions: pr.data },
    }
  })

  if (status === 200) {
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120')
  }
  res.status(status).json(payload)
}
