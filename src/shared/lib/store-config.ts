import { useCallback, useEffect, useState } from 'react'
import { collectCatalogAssetUrls, syncStoreAssetsAsync } from '@shared/lib/asset-cache'
import { idbGet, idbSet, readLocalJson, writeLocalJson } from '@shared/lib/offline-db'
import { supabase } from '@shared/lib/supabase'
import { StoreConfigSchema, type StoreConfig } from '@shared/types/contracts'

// '*': kolom baru (mis. use_kitchen_screen) ikut terbaca tanpa merusak bila migrasinya belum dijalankan; schema mengisi default.
const COLUMNS = '*'
const cache = new Map<string, StoreConfig>()
const CFG_PREFIX = 'pos_cfg_'

export function getCachedStoreConfig(storeId: string | null): StoreConfig | null {
  if (!storeId) return null
  const mem = cache.get(storeId)
  if (mem) return mem
  const raw = readLocalJson<unknown>(CFG_PREFIX + storeId)
  const parsed = StoreConfigSchema.safeParse(raw)
  if (parsed.success) {
    cache.set(storeId, parsed.data)
    return parsed.data
  }
  return null
}

/** Pengaturan uang/struk/langganan toko. Cache in-memory + perangkat untuk mode offline; `reload` setelah owner mengubah pengaturan. */
export function useStoreConfig(storeId: string | null) {
  const [config, setConfig] = useState<StoreConfig | null>(() => getCachedStoreConfig(storeId))

  const reload = useCallback(async () => {
    if (!storeId) return
    const { data, error } = await supabase.from('stores').select(COLUMNS).eq('id', storeId).maybeSingle()
    if (error) {
      const fromIdb = await idbGet<unknown>(`cfg:${storeId}`)
      const parsedIdb = StoreConfigSchema.safeParse(fromIdb)
      if (parsedIdb.success) {
        cache.set(storeId, parsedIdb.data)
        setConfig(parsedIdb.data)
      }
      return
    }
    const parsed = StoreConfigSchema.safeParse(data)
    if (parsed.success) {
      cache.set(storeId, parsed.data)
      writeLocalJson(CFG_PREFIX + storeId, parsed.data)
      void idbSet(`cfg:${storeId}`, parsed.data)
      void syncStoreAssetsAsync(collectCatalogAssetUrls({ config: parsed.data }))
      setConfig(parsed.data)
    }
  }, [storeId])

  useEffect(() => {
    setConfig(getCachedStoreConfig(storeId))
    void reload()
  }, [storeId, reload])

  return { config, reload }
}

export const loyaltyOn = (c: StoreConfig | null) => !!c && c.points_earn_per > 0

/** Sisa hari langganan; null = tanpa batas. Negatif = sudah berakhir. */
export function planDaysLeft(c: StoreConfig | null): number | null {
  if (!c?.plan_expires_at) return null
  return Math.ceil((new Date(c.plan_expires_at).getTime() - Date.now()) / 86_400_000)
}
