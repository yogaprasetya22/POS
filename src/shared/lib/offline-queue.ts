import { useCallback, useEffect, useState } from 'react'
import { rpc } from './api'
import { subscribeNetworkChange } from './native'
import { outboxDelete, outboxList, outboxPut, readLocalJson, writeLocalJson } from './offline-db'
import { computeOfflineQuote } from './offline-quote'
import type { CartLine, Order, OrderType, PaymentMethod, Product, Promotion, StoreConfig } from '@shared/types/contracts'

export type OfflinePayMethod = Extract<PaymentMethod, 'CASH' | 'QRIS_STATIC' | 'EDC_CARD'>

export type OfflineOrderEntry = {
  id: string
  storeId: string
  userId: string | null
  createdAt: string
  paidAt: string | null
  payload: {
    customer_name: string
    order_type: OrderType
    table_no: string | null
    lines: CartLine[]
    promo_code: string | null
    member_id: string | null
    redeem_points: number
    pay_method: OfflinePayMethod | null
    cash_received: number | null
  }
  localOrder: Order
  status: 'pending' | 'syncing' | 'failed'
  lastError?: string
  attempts: number
}

const FALLBACK_KEY = 'pos_offline_outbox_fallback'
const SEQ_PREFIX = 'pos_off_seq_'
const QUEUE_EVENT = 'rasco-offline-queue'
let activeSync: Promise<{ synced: number; failed: number }> | null = null
let memoryOutbox: OfflineOrderEntry[] | null = null
const memorySeq = new Map<string, number>()

function notifyQueueChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(QUEUE_EVENT))
}

function hasIdb() {
  return typeof indexedDB !== 'undefined'
}

function sortOutbox(rows: OfflineOrderEntry[]): OfflineOrderEntry[] {
  return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.localOrder.queue_code.localeCompare(b.localOrder.queue_code))
}

async function listAll(): Promise<OfflineOrderEntry[]> {
  if (hasIdb()) {
    const rows = await outboxList<OfflineOrderEntry>()
    return sortOutbox(rows)
  }
  return sortOutbox([...(memoryOutbox ?? readLocalJson<OfflineOrderEntry[]>(FALLBACK_KEY) ?? [])])
}

async function putEntry(entry: OfflineOrderEntry): Promise<void> {
  if (hasIdb()) {
    await outboxPut(entry)
  } else {
    const rows = await listAll()
    const idx = rows.findIndex((r) => r.id === entry.id)
    const next = idx >= 0 ? rows.map((r, i) => (i === idx ? entry : r)) : sortOutbox([...rows, entry])
    memoryOutbox = next
    writeLocalJson(FALLBACK_KEY, next)
  }
  notifyQueueChanged()
}

async function deleteEntry(id: string): Promise<void> {
  if (hasIdb()) {
    await outboxDelete(id)
  } else {
    const rows = await listAll()
    const next = rows.filter((r) => r.id !== id)
    memoryOutbox = next
    writeLocalJson(FALLBACK_KEY, next)
  }
  notifyQueueChanged()
}

export function isDeviceOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

export function isNetworkError(err: unknown): boolean {
  if (isDeviceOffline()) return true
  const msg = err instanceof Error ? err.message : String(err ?? '')
  return /failed to fetch|networkerror|load failed|network request failed|internet|offline|timeout|econnrefused|502|503|504|bad gateway|service unavailable/i.test(msg)
}

export function jakartaDay(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export function nextOfflineQueueCode(storeId: string, now = new Date()): string {
  const day = jakartaDay(now)
  const key = `${SEQ_PREFIX}${storeId}_${day}`
  const prev = readLocalJson<number>(key) ?? memorySeq.get(key) ?? 0
  const next = prev + 1
  memorySeq.set(key, next)
  writeLocalJson(key, next)
  return `OFF-${String(next).padStart(3, '0')}`
}

export function buildOfflineOrderEntry(args: {
  id?: string
  queueCode?: string
  storeId: string
  userId: string | null
  customerName: string
  orderType: OrderType
  tableNo: string | null
  lines: CartLine[]
  products: Product[]
  promotions?: Promotion[]
  config?: StoreConfig | null
  promoCode?: string | null
  memberId?: string | null
  memberPoints?: number
  redeemPoints?: number
  payMethod: OfflinePayMethod | null
  cashReceived: number | null
  now?: Date
}): OfflineOrderEntry {
  const now = args.now ?? new Date()
  const iso = now.toISOString()
  const id = args.id ?? crypto.randomUUID()
  const queueCode = args.queueCode ?? nextOfflineQueueCode(args.storeId, now)
  const customerName = args.customerName.trim().slice(0, 40) || 'Pelanggan'
  const tableNo = args.orderType === 'DINE_IN' ? (args.tableNo ?? '').trim().slice(0, 10) : null

  const { quote, items } = computeOfflineQuote({
    lines: args.lines,
    products: args.products,
    promotions: args.promotions,
    config: args.config,
    promoCode: args.promoCode,
    memberId: args.memberId,
    memberPoints: args.memberPoints,
    redeemPoints: args.redeemPoints,
    now,
  })

  if (args.payMethod === 'CASH' && (args.cashReceived ?? 0) < quote.total) {
    throw new Error('Uang tunai kurang dari total transaksi')
  }

  const paidAt = args.payMethod ? iso : null
  const localOrder: Order = {
    id,
    queue_code: queueCode,
    business_day: jakartaDay(now),
    customer_name: customerName,
    order_type: args.orderType,
    table_no: tableNo,
    items,
    total: quote.total,
    subtotal: quote.subtotal,
    discount_amount: quote.promo_discount,
    promo_name: quote.promo_name,
    promo_code: args.promoCode?.trim().toUpperCase() || null,
    voucher_discount: quote.voucher_discount,
    points_redeemed: quote.points_redeemed,
    points_discount: quote.points_discount,
    points_earned: quote.points_earned,
    member_id: args.memberId ?? null,
    service_amount: quote.service,
    tax_amount: quote.tax,
    rounding_amount: quote.rounding,
    void_reason: null,
    created_by: args.userId,
    status: args.payMethod ? 'IN_KITCHEN' : 'UNPAID',
    payment_method: args.payMethod,
    cash_received: args.payMethod === 'CASH' ? args.cashReceived : null,
    created_at: iso,
    paid_at: paidAt,
    items_done: [],
    midtrans_snap_token: null,
    midtrans_payment_type: null,
    midtrans_status: null,
  }

  return {
    id,
    storeId: args.storeId,
    userId: args.userId,
    createdAt: iso,
    paidAt,
    payload: {
      customer_name: customerName,
      order_type: args.orderType,
      table_no: tableNo,
      lines: args.lines,
      promo_code: args.promoCode?.trim().toUpperCase() || null,
      member_id: args.memberId ?? null,
      redeem_points: args.redeemPoints ?? 0,
      pay_method: args.payMethod,
      cash_received: args.payMethod === 'CASH' ? args.cashReceived : null,
    },
    localOrder,
    status: 'pending',
    attempts: 0,
  }
}

export async function enqueueOfflineOrder(entry: OfflineOrderEntry): Promise<OfflineOrderEntry> {
  await putEntry(entry)
  return entry
}

export async function getOfflineOrders(storeId?: string | null): Promise<OfflineOrderEntry[]> {
  const all = await listAll()
  return storeId ? all.filter((e) => e.storeId === storeId) : all
}

export async function discardOfflineOrder(id: string): Promise<void> {
  await deleteEntry(id)
}

export async function retryOfflineOrder(id: string): Promise<void> {
  const all = await listAll()
  const hit = all.find((e) => e.id === id)
  if (!hit) return
  await putEntry({ ...hit, status: 'pending', lastError: undefined })
}

export async function syncOfflineOrders(storeId?: string | null): Promise<{ synced: number; failed: number }> {
  if (isDeviceOffline()) return { synced: 0, failed: 0 }
  if (activeSync) return activeSync

  activeSync = (async () => {
    let synced = 0
    let failed = 0
    // Pulihkan transaksi berstatus 'syncing' yang tertinggal bila aplikasi sempat mati/crash di tengah proses sync
    const allEntries = await getOfflineOrders(storeId)
    const queue: OfflineOrderEntry[] = []
    for (const entry of allEntries) {
      if (entry.status === 'syncing') {
        const recovered: OfflineOrderEntry = { ...entry, status: 'pending' }
        await putEntry(recovered)
        queue.push(recovered)
      } else if (entry.status === 'pending') {
        queue.push(entry)
      }
    }
    for (const item of queue) {
      await putEntry({ ...item, status: 'syncing' })
      const { error } = await rpc('sync_offline_order', {
        p_client_order_id: item.id,
        p_store_id: item.storeId,
        p_customer_name: item.payload.customer_name,
        p_order_type: item.payload.order_type,
        p_table_no: item.payload.table_no,
        p_lines: item.payload.lines,
        p_promo_code: item.payload.promo_code,
        p_member_id: item.payload.member_id,
        p_redeem_points: item.payload.redeem_points,
        p_pay_method: item.payload.pay_method,
        p_cash_received: item.payload.cash_received,
        p_created_at: item.createdAt,
        p_paid_at: item.paidAt,
      })

      if (!error) {
        await deleteEntry(item.id)
        synced += 1
        continue
      }

      if (isNetworkError(error)) {
        await putEntry({ ...item, status: 'pending', attempts: item.attempts + 1, lastError: error.message })
        break
      }

      await putEntry({ ...item, status: 'failed', attempts: item.attempts + 1, lastError: error.message })
      failed += 1
    }
    return { synced, failed }
  })()

  try {
    return await activeSync
  } finally {
    activeSync = null
  }
}

export function useOfflineQueue(storeId: string | null, onSynced?: () => void) {
  const [entries, setEntries] = useState<OfflineOrderEntry[]>([])
  const [syncing, setSyncing] = useState(false)

  const refresh = useCallback(async () => {
    setEntries(await getOfflineOrders(storeId))
  }, [storeId])

  const syncNow = useCallback(async () => {
    if (!storeId) return { synced: 0, failed: 0 }
    setSyncing(true)
    try {
      const res = await syncOfflineOrders(storeId)
      await refresh()
      if (res.synced > 0) onSynced?.()
      return res
    } finally {
      setSyncing(false)
    }
  }, [storeId, refresh, onSynced])

  useEffect(() => {
    void refresh()
    const onChange = () => void refresh()
    window.addEventListener(QUEUE_EVENT, onChange)
    const unsubNet = subscribeNetworkChange((connected) => {
      if (connected) void syncNow()
    })
    if (!isDeviceOffline()) {
      void syncNow()
    }
    const timer = setInterval(() => {
      if (!isDeviceOffline()) {
        void getOfflineOrders(storeId).then((rows) => {
          if (rows.some((r) => r.status === 'pending')) void syncNow()
        })
      }
    }, 25_000)
    return () => {
      window.removeEventListener(QUEUE_EVENT, onChange)
      unsubNet()
      clearInterval(timer)
    }
  }, [storeId, refresh, syncNow])

  const pendingCount = entries.filter((e) => e.status === 'pending' || e.status === 'syncing').length
  const failedCount = entries.filter((e) => e.status === 'failed').length

  return { entries, syncing, pendingCount, failedCount, syncNow, refresh }
}
