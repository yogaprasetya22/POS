import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchAll } from '@shared/lib/fetch-all'
import { z } from 'zod'
import { supabase } from '@shared/lib/supabase'
import { fetchCatalogBySlug } from '@shared/lib/api'
import { useBroadcast } from '@shared/lib/live'
import { collectCatalogAssetUrls, syncStoreAssetsAsync } from '@shared/lib/asset-cache'
import { idbGet, idbSet } from '@shared/lib/offline-db'
import { CategorySchema, ProductSchema, PromotionSchema, StoreSchema, type Category, type Product, type Promotion, type Store } from '@shared/types/contracts'

type Catalog = { store: Store; categories: Category[]; products: Product[]; promotions: Promotion[] }

// ponytail: in-memory cache + sessionStorage + localStorage + IndexedDB agar katalog besar tetap bertahan offline.
const memoryCatalogCache = new Map<string, Catalog>()
const SESSION_CACHE_PREFIX = 'pos_cat_'
const inflightCatalog = new Map<string, Promise<Catalog>>()

function getCatalogCache(by: 'slug' | 'id', value: string): Catalog | null {
  const key = `${by}:${value}`
  const mem = memoryCatalogCache.get(key)
  if (mem) return mem
  try {
    const raw = sessionStorage.getItem(SESSION_CACHE_PREFIX + key) || localStorage.getItem(SESSION_CACHE_PREFIX + key)
    if (raw) {
      const parsed = JSON.parse(raw) as Catalog
      memoryCatalogCache.set(key, parsed)
      return parsed
    }
  } catch {
    // Abaikan jika parse atau quota gagal
  }
  return null
}

function setCatalogCache(catalog: Catalog) {
  const idKey = `id:${catalog.store.id}`
  const slugKey = `slug:${catalog.store.slug}`
  memoryCatalogCache.set(idKey, catalog)
  memoryCatalogCache.set(slugKey, catalog)
  void idbSet(`cat:${idKey}`, catalog)
  void idbSet(`cat:${slugKey}`, catalog)
  try {
    const str = JSON.stringify(catalog)
    sessionStorage.setItem(SESSION_CACHE_PREFIX + idKey, str)
    sessionStorage.setItem(SESSION_CACHE_PREFIX + slugKey, str)
    localStorage.setItem(SESSION_CACHE_PREFIX + idKey, str)
    localStorage.setItem(SESSION_CACHE_PREFIX + slugKey, str)
  } catch {
    // Abaikan jika quota localStorage penuh; IndexedDB tetap menyimpan salinan penuh
  }
}

/** 
 * Katalog satu toko, dicari lewat slug (halaman publik) atau id (halaman staf). value null = belum siap.
 * // ponytail: parallel fetching + SWR + IndexedDB offline cache + single-flight deduplication.
 */
export function useCatalog(by: 'slug' | 'id', value: string | null) {
  const [data, setData] = useState<Catalog | null>(() => (value ? getCatalogCache(by, value) : null))
  const [error, setError] = useState('')
  const hasDataRef = useRef(Boolean(data))
  hasDataRef.current = Boolean(data)

  useEffect(() => {
    if (!value) return
    const cached = getCatalogCache(by, value)
    if (cached) {
      setData(cached)
      return
    }
    let alive = true
    void idbGet<Catalog>(`cat:${by}:${value}`).then((idbCat) => {
      if (!alive || !idbCat) return
      memoryCatalogCache.set(`${by}:${value}`, idbCat)
      setData((prev) => prev ?? idbCat)
      setError('')
    })
    return () => {
      alive = false
    }
  }, [by, value])

  const fetchCatalog = useCallback(async (active: { current: boolean }) => {
    if (!value) return
    const reqKey = `${by}:${value}`

    try {
      let pending = inflightCatalog.get(reqKey)
      if (!pending) {
        pending = (async () => {
          let store: Store
          let catData: unknown[]
          let prodData: unknown[]
          let promoData: unknown[]

          if (by === 'id') {
            const [s, c, p, pr] = await Promise.all([
              supabase.from('stores').select('id, slug, name, wa_number, is_active, theme, buyer_template, logo_url, tagline').eq('id', value).maybeSingle(),
              supabase.from('categories').select('*').eq('store_id', value).order('sort'),
              fetchAll((a, b) => supabase.from('products').select('*').eq('store_id', value).order('sort').order('id').range(a, b)),
              supabase.from('promotions').select('*').eq('store_id', value).eq('is_active', true),
            ])
            if (s.error) throw new Error(s.error.message)
            if (!s.data) throw new Error('Toko tidak ditemukan')
            const err = c.error ?? p.error ?? pr.error
            if (err) throw new Error(err.message)

            store = StoreSchema.parse(s.data)
            catData = c.data ?? []
            prodData = p.data ?? []
            promoData = pr.data ?? []
          } else {
            const viaApi = await fetchCatalogBySlug(value)
            store = StoreSchema.parse(viaApi.store)
            catData = viaApi.categories
            prodData = viaApi.products
            promoData = viaApi.promotions
          }

          return {
            store,
            categories: z.array(CategorySchema).parse(catData),
            products: z.array(ProductSchema).parse(prodData),
            promotions: z.array(PromotionSchema).parse(promoData),
          } satisfies Catalog
        })().finally(() => {
          inflightCatalog.delete(reqKey)
        })
        inflightCatalog.set(reqKey, pending)
      }

      const nextCatalog = await pending
      if (!active.current) return
      setError('')
      setCatalogCache(nextCatalog)
      setData(nextCatalog)
      void syncStoreAssetsAsync(collectCatalogAssetUrls(nextCatalog))
    } catch (e) {
      if (!active.current) return
      const msg = e instanceof Error ? e.message : 'Gagal memuat katalog'
      // Jika sudah ada cache perangkat (termasuk dari IndexedDB), tetap sajikan menu offline alih-alih layar error!
      if (hasDataRef.current || getCatalogCache(by, value)) {
        return
      }
      const idbCat = await idbGet<Catalog>(`cat:${reqKey}`)
      if (!active.current) return
      if (idbCat) {
        memoryCatalogCache.set(reqKey, idbCat)
        setError('')
        setData(idbCat)
        return
      }
      setError(msg)
    }
  }, [by, value])

  const reload = useCallback(() => {
    fetchCatalog({ current: true })
  }, [fetchCatalog])

  useEffect(() => {
    const active = { current: true }
    fetchCatalog(active)
    return () => {
      active.current = false
    }
  }, [fetchCatalog])

  // Menu habis/tersedia & sisa porsi berubah langsung, tanpa refresh (pembeli dan layar Jualan)
  useBroadcast<{ id: string; is_available: boolean; portions: number | null }>(data ? `store:${data.store.id}` : null, 'product', (p) => {
    setData((d) => {
      if (!d || !d.products.some((x) => x.id === p.id)) return d
      const next = { ...d, products: d.products.map((x) => (x.id === p.id ? { ...x, is_available: p.is_available, portions: p.portions } : x)) }
      setCatalogCache(next)
      return next
    })
  })

  return { data, error, reload }
}
