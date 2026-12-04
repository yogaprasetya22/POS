import { Capacitor } from '@capacitor/core'
import { msg } from '@shared/i18n'
import { appFetch } from './api-url'
import { supabase } from './supabase'

type Result = { data: unknown; error: Error | null }

/**
 * Panggil fungsi SQL lewat /api/rpc (Vercel; saat `vite dev` dilayani plugin di vite.config.ts).
 * Di Android native (Capacitor), panggilan staf langsung ke Supabase RPC agar lebih cepat & bebas kendala CORS/deploy Vercel.
 */
export async function rpc(name: string, args?: Record<string, unknown>, opts?: { asPublic?: boolean; token?: string }): Promise<Result> {
  // Staf di Android native: langsung panggil Supabase RPC dengan sesi terautentikasi
  if (Capacitor.isNativePlatform() && !opts?.asPublic && !opts?.token) {
    try {
      const { data, error } = await supabase.rpc(name, args ?? {})
      if (error) return { data: null, error: new Error(msg(error.message)) }
      return { data, error: null }
    } catch (e) {
      return { data: null, error: e instanceof Error ? e : new Error(String(e)) }
    }
  }

  // `token`: pakai sesi lain (mis. sesi member di HP pelanggan) alih-alih sesi staf
  const token = opts?.token ?? (opts?.asPublic ? undefined : (await supabase.auth.getSession()).data.session?.access_token)
  try {
    const res = await appFetch('/api/rpc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ name, args }),
    })
    const body = await res.json()
    return body.success ? { data: body.data, error: null } : { data: null, error: new Error(msg(body.error ?? 'Permintaan gagal')) }
  } catch (e) {
    return { data: null, error: e instanceof Error ? e : new Error(String(e)) }
  }
}

/** Katalog publik berdasarkan slug lewat /api/catalog (cache CDN). */
export async function fetchCatalogBySlug(slug: string) {
  const res = await appFetch(`/api/catalog?slug=${encodeURIComponent(slug)}`)
  const body = await res.json()
  if (!body.success) throw new Error(body.error ?? 'Gagal memuat katalog')
  return body as { store: unknown; categories: unknown[]; products: unknown[]; promotions: unknown[] }
}

/** Daftar toko aktif untuk halaman depan. */
export async function fetchStores() {
  const res = await appFetch('/api/stores')
  const body = await res.json()
  if (!body.success) throw new Error(body.error ?? 'Gagal memuat toko')
  return body.stores as { slug: string; name: string }[]
}
