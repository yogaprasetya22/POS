import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { rpc } from '@shared/lib/api'
import { idbGet, readLocalJson } from '@shared/lib/offline-db'
import { computeOfflineQuote } from '@shared/lib/offline-quote'
import { getCachedStoreConfig } from '@shared/lib/store-config'
import { QuoteSchema, type CartLine, type Product, type Promotion, type Quote, type StoreConfig } from '@shared/types/contracts'

type Args = {
  storeId: string | null
  lines: CartLine[]
  code?: string
  memberId?: string | null
  redeem?: number
  enabled?: boolean
}

async function tryOfflineQuote({ storeId, lines, code, memberId, redeem }: Pick<Args, 'storeId' | 'lines' | 'code' | 'memberId' | 'redeem'>): Promise<Quote | null> {
  if (!storeId) return null
  let cachedCatalog = readLocalJson<{ products?: Product[]; promotions?: Promotion[] }>(`pos_cat_id:${storeId}`)
  if (!cachedCatalog?.products?.length) {
    cachedCatalog = await idbGet<{ products?: Product[]; promotions?: Promotion[] }>(`cat:id:${storeId}`)
  }
  if (!cachedCatalog?.products?.length) return null
  const cfg = getCachedStoreConfig(storeId) ?? (await idbGet<StoreConfig>(`cfg:${storeId}`))
  try {
    return computeOfflineQuote({
      lines,
      products: cachedCatalog.products,
      promotions: cachedCatalog.promotions ?? [],
      config: cfg,
      promoCode: code || null,
      memberId: memberId ?? null,
      redeemPoints: redeem ?? 0,
    }).quote
  } catch {
    return null
  }
}

/** Total pesanan dari database (promo, voucher, poin, service, pajak, pembulatan) dengan fallback offline dari cache perangkat. */
export function useQuote({ storeId, lines, code = '', memberId = null, redeem = 0, enabled = true }: Args) {
  const [quote, setQuote] = useState<Quote | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const seq = useRef(0)
  const key = JSON.stringify([storeId, lines, code, memberId, redeem])

  useEffect(() => {
    if (!enabled || !storeId || lines.length === 0) {
      setQuote(null)
      setError('')
      setLoading(false)
      return
    }
    const mine = ++seq.current
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setLoading(false)
      void tryOfflineQuote({ storeId, lines, code, memberId, redeem }).then((local) => {
        if (mine !== seq.current) return
        setQuote(local)
        setError(local ? '' : 'Offline: menu belum tersimpan di perangkat')
      })
      return
    }
    setLoading(true)
    const t = setTimeout(async () => {
      const { data, error: err } = await rpc('quote_order', {
        p_store_id: storeId,
        p_lines: lines,
        p_promo_code: code || null,
        p_member_id: memberId,
        p_redeem_points: redeem,
      })
      if (mine !== seq.current) return
      setLoading(false)
      if (err) {
        if (typeof navigator === 'undefined' || navigator.onLine === false || /fetch|network|offline|failed/i.test(err.message)) {
          const offline = await tryOfflineQuote({ storeId, lines, code, memberId, redeem })
          if (mine !== seq.current) return
          if (offline) {
            setError('')
            return setQuote(offline)
          }
        }
        setQuote(null)
        return setError(err.message)
      }
      const parsed = QuoteSchema.safeParse(data)
      if (!parsed.success) return setError('Format total dari server tidak dikenali')
      setError('')
      setQuote(parsed.data)
    }, 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled])

  return { quote, error, loading }
}

export const QuoteListSchema = z.array(QuoteSchema)
