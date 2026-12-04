import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { useEffect, useState } from 'react'
import { resolveApiUrl } from './api-url'
import { canResize, sizedImage } from './image-url'
import { subscribeNetworkChange } from './native'
import { assetGet, assetKeys, assetPut } from './offline-db'
import type { Product, Store, StoreConfig } from '@shared/types/contracts'

export type AssetSyncStatus = {
  total: number
  cached: number
  downloading: boolean
}

const ASSET_EVENT = 'rasco-asset-sync'
const blobUrlMap = new Map<string, string>()
const memoryFallbackBlobs = new Map<string, Blob>()
let lastUrls: string[] = []
let currentStatus: AssetSyncStatus = { total: 0, cached: 0, downloading: false }
let activeDownload: Promise<AssetSyncStatus> | null = null
let netSubscribed = false

function emitStatus(next: AssetSyncStatus) {
  currentStatus = next
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(ASSET_EVENT))
}

function isCacheableUrl(url: string | null | undefined): url is string {
  const u = String(url ?? '').trim()
  return Boolean(u) && !u.startsWith('data:') && !u.startsWith('blob:') && (/^https?:\/\//i.test(u) || u.startsWith('/'))
}

/**
 * Kumpulkan semua URL gambar menu, galeri foto, dan logo toko yang perlu tersedia saat offline.
 */
export function collectCatalogAssetUrls(args: {
  store?: Pick<Store, 'logo_url'> | null
  products?: Pick<Product, 'image_url' | 'images'>[]
  config?: Pick<StoreConfig, 'logo_url'> | null
}): string[] {
  const seen = new Set<string>()
  const add = (u: string | null | undefined) => {
    if (isCacheableUrl(u)) seen.add(u.trim())
  }

  add(args.store?.logo_url)
  add(args.config?.logo_url)
  for (const p of args.products ?? []) {
    add(p.image_url)
    for (const extra of p.images ?? []) add(extra)
  }
  return [...seen]
}

function base64ToBlob(base64: string, mime = 'image/jpeg'): Blob {
  const clean = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64
  const bin = atob(clean)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

async function downloadAssetBlob(rawUrl: string): Promise<Blob | null> {
  // Unduh ukuran optimal (400px) untuk gambar yang mendukung resize agar hemat memori & cepat di HP Android
  const target = canResize(rawUrl) ? sizedImage(rawUrl, 400, 75) : rawUrl
  const fullUrl = resolveApiUrl(target)

  if (Capacitor.isNativePlatform() && /^https?:\/\//i.test(fullUrl)) {
    const res = await CapacitorHttp.get({
      url: fullUrl,
      responseType: 'blob',
      connectTimeout: 15_000,
      readTimeout: 25_000,
    })
    if (res.status < 200 || res.status >= 300 || !res.data) return null
    if (res.data instanceof Blob) return res.data
    if (typeof res.data === 'string') {
      const contentType =
        Object.entries(res.headers ?? {}).find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? 'image/jpeg'
      return base64ToBlob(res.data, contentType)
    }
    return null
  }

  const res = await fetch(fullUrl, { referrerPolicy: 'no-referrer' })
  if (!res.ok) return null
  return await res.blob()
}

function registerBlobUrl(rawUrl: string, blob: Blob): string | null {
  const existing = blobUrlMap.get(rawUrl)
  if (existing) return existing
  memoryFallbackBlobs.set(rawUrl, blob)
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objUrl = URL.createObjectURL(blob)
    blobUrlMap.set(rawUrl, objUrl)
    return objUrl
  }
  return null
}

/**
 * Ambil URL blob lokal (0ms dari RAM atau dari IndexedDB) bila aset sudah diunduh ke perangkat.
 */
export async function getOfflineAssetUrl(rawUrl: string): Promise<string | null> {
  if (!isCacheableUrl(rawUrl)) return null
  const mem = blobUrlMap.get(rawUrl)
  if (mem) return mem
  const rec = await assetGet(rawUrl)
  if (!rec?.blob) return null
  return registerBlobUrl(rawUrl, rec.blob)
}

export function getSyncOfflineAssetUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null
  return blobUrlMap.get(rawUrl) ?? null
}

/**
 * Mengunduh seluruh aset gambar secara asinkron di latar belakang ke penyimpanan lokal HP/browser.
 * Tidak memblokir UI, melewati file yang sudah tersimpan, dan otomatis lanjut bila sinyal kembali.
 */
export async function syncStoreAssetsAsync(urls: string[]): Promise<AssetSyncStatus> {
  const unique = [...new Set(urls.filter(isCacheableUrl))]
  lastUrls = unique
  if (!netSubscribed && typeof window !== 'undefined') {
    netSubscribed = true
    subscribeNetworkChange((connected) => {
      if (connected && lastUrls.length > 0) void syncStoreAssetsAsync(lastUrls)
    })
  }

  if (unique.length === 0) {
    emitStatus({ total: 0, cached: 0, downloading: false })
    return currentStatus
  }

  if (activeDownload) return activeDownload

  activeDownload = (async () => {
    const hasIdb = typeof indexedDB !== 'undefined'
    const storedKeys = hasIdb ? new Set(await assetKeys()) : new Set(memoryFallbackBlobs.keys())
    const missing = unique.filter((u) => !storedKeys.has(u))
    let cachedCount = unique.length - missing.length

    emitStatus({ total: unique.length, cached: cachedCount, downloading: missing.length > 0 })
    if (missing.length === 0 || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      emitStatus({ total: unique.length, cached: cachedCount, downloading: false })
      return currentStatus
    }

    let cursor = 0
    const workers = Array.from({ length: Math.min(4, missing.length) }, async () => {
      while (cursor < missing.length) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) break
        const url = missing[cursor++]
        try {
          const blob = await downloadAssetBlob(url)
          if (blob && blob.size > 0) {
            if (hasIdb) {
              await assetPut({ url, blob, mime: blob.type || 'image/jpeg', updatedAt: Date.now() })
            }
            registerBlobUrl(url, blob)
            cachedCount += 1
            emitStatus({ total: unique.length, cached: cachedCount, downloading: cursor < missing.length })
          }
        } catch {
          // Abaikan aset tunggal yang gagal; akan dicoba lagi pada sinkronisasi berikutnya
        }
      }
    })

    await Promise.all(workers)
    emitStatus({ total: unique.length, cached: cachedCount, downloading: false })
    return currentStatus
  })()

  try {
    return await activeDownload
  } finally {
    activeDownload = null
  }
}

/**
 * Hook gambar ramah-offline: langsung mengembalikan `blob://...` lokal bila tersedia di perangkat,
 * atau fallback ke URL asli saat sedang online.
 */
export function useOfflineAssetSrc(url: string | null | undefined): string {
  const clean = String(url ?? '').trim()
  const [resolved, setResolved] = useState<string>(() => (clean ? (getSyncOfflineAssetUrl(clean) ?? clean) : ''))

  useEffect(() => {
    if (!clean) {
      setResolved('')
      return
    }
    const immediate = getSyncOfflineAssetUrl(clean)
    if (immediate) {
      setResolved(immediate)
      return
    }
    setResolved(clean)
    let alive = true
    void getOfflineAssetUrl(clean).then((localUrl) => {
      if (alive && localUrl) setResolved(localUrl)
    })
    return () => {
      alive = false
    }
  }, [clean])

  return resolved
}

export function useAssetSyncStatus(): AssetSyncStatus {
  const [status, setStatus] = useState<AssetSyncStatus>(currentStatus)
  useEffect(() => {
    const onChange = () => setStatus({ ...currentStatus })
    window.addEventListener(ASSET_EVENT, onChange)
    return () => window.removeEventListener(ASSET_EVENT, onChange)
  }, [])
  return status
}

export function clearAssetMemoryCacheForTest() {
  blobUrlMap.clear()
  memoryFallbackBlobs.clear()
  lastUrls = []
  currentStatus = { total: 0, cached: 0, downloading: false }
}
