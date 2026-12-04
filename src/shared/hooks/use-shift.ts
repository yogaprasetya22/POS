import { useCallback, useEffect, useState } from 'react'
import { rpc } from '@shared/lib/api'
import { useStaff } from '@shared/lib/auth'
import { useBroadcast } from '@shared/lib/live'
import { readLocalJson, writeLocalJson } from '@shared/lib/offline-db'
import { ShiftStatusSchema, ShiftSummarySchema, type ShiftStatus, type ShiftSummary } from '@shared/types/contracts'

type CachedShift = { shift: ShiftSummary | null; status: ShiftStatus | null }
const SHIFT_PREFIX = 'pos_shift_'

/**
 * Shift kasir: `shift` = shift terbuka milik user ini; `status` = siapa yang memegang laci toko saat ini
 * dan uang serah terima dari shift sebelumnya (untuk modal awal & pesan "serahkan dulu").
 * Tersimpan di perangkat agar shift tetap terbaca ketika koneksi internet putus sementara.
 */
export function useShift(enabled = true) {
  const { storeId, userId } = useStaff()
  const cacheKey = storeId && userId ? `${SHIFT_PREFIX}${storeId}_${userId}` : null
  const [shift, setShift] = useState<ShiftSummary | null>(() => (enabled && cacheKey ? (readLocalJson<CachedShift>(cacheKey)?.shift ?? null) : null))
  const [status, setStatus] = useState<ShiftStatus | null>(() => (enabled && cacheKey ? (readLocalJson<CachedShift>(cacheKey)?.status ?? null) : null))
  const [loading, setLoading] = useState(() => enabled && !(cacheKey && readLocalJson<CachedShift>(cacheKey)))

  const reload = useCallback(async () => {
    if (!enabled) return setLoading(false)
    const [mine, st] = await Promise.all([rpc('shift_summary'), rpc('shift_status')])
    // Bila offline / jaringan gagal, pertahankan cache shift yang tersimpan agar kasir tetap bisa lanjut
    if (mine.error && st.error) {
      if (cacheKey) {
        const cached = readLocalJson<CachedShift>(cacheKey)
        if (cached) {
          setShift(cached.shift)
          setStatus(cached.status)
        }
      }
      setLoading(false)
      return
    }
    const m = ShiftSummarySchema.safeParse(mine.data)
    const s = ShiftStatusSchema.safeParse(st.data)
    const nextShift = mine.error ? shift : (m.success ? m.data : null)
    const nextStatus = st.error ? status : (s.success ? s.data : null)
    setShift(nextShift)
    setStatus(nextStatus)
    if (cacheKey) writeLocalJson(cacheKey, { shift: nextShift, status: nextStatus })
    setLoading(false)
  }, [enabled, cacheKey, shift, status])

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, cacheKey])

  // laci dibuka/ditutup dari perangkat lain: status ikut berubah tanpa refresh
  useBroadcast(enabled && storeId ? `store:${storeId}` : null, 'shift', () => void reload())

  return { shift, status, loading, reload }
}
