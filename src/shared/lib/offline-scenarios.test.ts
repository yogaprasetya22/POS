import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product, Promotion } from '@shared/types/contracts'
import { computeOfflineQuote } from './offline-quote'

const rpcMock = vi.fn()
vi.mock('./api', () => ({
  rpc: (...args: unknown[]) => rpcMock(...args),
}))

import {
  buildOfflineOrderEntry,
  discardOfflineOrder,
  enqueueOfflineOrder,
  getOfflineOrders,
  isNetworkError,
  nextOfflineQueueCode,
  retryOfflineOrder,
  syncOfflineOrders,
} from './offline-queue'

const STORE_ID = '00000000-0000-4000-8000-000000000001'
const USER_ID = '00000000-0000-4000-8000-000000000055'

function makeProducts(count: number): Product[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    category_id: `00000000-0000-4000-8000-99000000000${i % 5}`,
    name: `Menu Kopi ${i + 1}`,
    sku: `SKU-${i + 1}`,
    price: 15000 + (i % 10) * 1000,
    is_available: true,
    portions: null,
    modifiers: [
      {
        name: 'Ukuran',
        required: false,
        multiple: false,
        options: [{ name: 'Large', price: 4000 }],
      },
    ],
    image_url: null,
    images: [],
    video_url: null,
    description: '',
    is_featured: i < 5,
    sort: i + 1,
  }))
}

describe('Brutal Offline Field Scenarios & Stress Tests', () => {
  beforeEach(async () => {
    rpcMock.mockReset()
    const existing = await getOfflineOrders()
    for (const e of existing) await discardOfflineOrder(e.id)
  })

  it('Scenario 1: computes offline quotes on a 1,500-product catalog + 50-item cart in under 250ms', () => {
    const bigCatalog = makeProducts(1500)
    const promotions: Promotion[] = [
      {
        id: '00000000-0000-4000-8000-000000000901',
        store_id: STORE_ID,
        name: 'Promo Harian 10%',
        code: null,
        type: 'PERCENTAGE',
        scope: 'CART_TOTAL',
        target_id: null,
        buy_qty: 1,
        get_qty: 1,
        discount_percent: 10,
        discount_amount: 0,
        min_spend: 0,
        is_active: true,
        start_at: null,
        end_at: null,
      },
    ]
    const lines = bigCatalog.slice(0, 50).map((p, idx) => ({
      product_id: p.id,
      qty: (idx % 3) + 1,
      choices: idx % 2 === 0 ? [{ group: 'Ukuran', option: 'Large' }] : [],
      note: 'less sugar',
    }))

    const t0 = performance.now()
    let lastTotal = 0
    for (let i = 0; i < 100; i++) {
      lastTotal = computeOfflineQuote({
        lines,
        products: bigCatalog,
        promotions,
        config: { service_bp: 500, tax_bp: 1100, tax_inclusive: false, rounding_to: 100 },
      }).quote.total
    }
    const elapsedMs = performance.now() - t0
    expect(lastTotal).toBeGreaterThan(0)
    expect(elapsedMs).toBeLessThan(250)
  })

  it('Scenario 2: recovers orders stuck in syncing status after app crash / battery died mid-sync', async () => {
    const prod = makeProducts(1)[0]
    const entry = buildOfflineOrderEntry({
      id: '00000000-0000-4000-8000-000000000201',
      queueCode: 'OFF-001',
      storeId: STORE_ID,
      userId: USER_ID,
      customerName: 'Crash Test',
      orderType: 'TAKEAWAY',
      tableNo: null,
      lines: [{ product_id: prod.id, qty: 1, choices: [], note: '' }],
      products: [prod],
      payMethod: 'CASH',
      cashReceived: 20000,
    })
    // Simulasi app mati mendadak saat status sedang 'syncing'
    await enqueueOfflineOrder({ ...entry, status: 'syncing' })

    rpcMock.mockResolvedValueOnce({ data: entry.localOrder, error: null })
    const res = await syncOfflineOrders(STORE_ID)
    expect(res).toEqual({ synced: 1, failed: 0 })
    expect(rpcMock).toHaveBeenCalledTimes(1)
    expect((await getOfflineOrders(STORE_ID)).length).toBe(0)
  })

  it('Scenario 3: handles flaky network disconnecting mid-batch (resumes FIFO without duplicating)', async () => {
    const prod = makeProducts(1)[0]
    for (let i = 1; i <= 5; i++) {
      const entry = buildOfflineOrderEntry({
        id: `00000000-0000-4000-8000-00000000030${i}`,
        queueCode: `OFF-00${i}`,
        storeId: STORE_ID,
        userId: USER_ID,
        customerName: `Pelanggan ${i}`,
        orderType: i === 4 ? 'DINE_IN' : 'TAKEAWAY',
        tableNo: i === 4 ? 'A1' : null,
        lines: [{ product_id: prod.id, qty: 1, choices: [], note: '' }],
        products: [prod],
        payMethod: i === 4 ? null : i === 2 ? 'QRIS_STATIC' : i === 3 ? 'EDC_CARD' : 'CASH',
        cashReceived: i === 1 || i === 5 ? 20000 : null,
      })
      await enqueueOfflineOrder(entry)
    }

    // Batch 1: item 1 & 2 sukses, item 3 putus sinyal (502 Bad Gateway / Failed to fetch)
    rpcMock
      .mockResolvedValueOnce({ data: {}, error: null })
      .mockResolvedValueOnce({ data: {}, error: null })
      .mockResolvedValueOnce({ data: null, error: new Error('502 Bad Gateway') })

    const r1 = await syncOfflineOrders(STORE_ID)
    expect(r1).toEqual({ synced: 2, failed: 0 })
    const left = await getOfflineOrders(STORE_ID)
    expect(left.map((e) => e.id)).toEqual([
      '00000000-0000-4000-8000-000000000303',
      '00000000-0000-4000-8000-000000000304',
      '00000000-0000-4000-8000-000000000305',
    ])
    expect(left.every((e) => e.status === 'pending')).toBe(true)

    // Batch 2: internet stabil kembali -> sisa 3 item masuk urut tanpa menduplikasi item 1 & 2
    rpcMock.mockResolvedValue({ data: {}, error: null })
    const r2 = await syncOfflineOrders(STORE_ID)
    expect(r2).toEqual({ synced: 3, failed: 0 })
    expect(await getOfflineOrders(STORE_ID)).toHaveLength(0)
  })

  it('Scenario 4: mutex lock prevents duplicate RPCs under concurrent reconnect + manual sync triggers', async () => {
    const prod = makeProducts(1)[0]
    for (let i = 1; i <= 10; i++) {
      await enqueueOfflineOrder(
        buildOfflineOrderEntry({
          id: `00000000-0000-4000-8000-0000000004${String(i).padStart(2, '0')}`,
          queueCode: `OFF-${String(i).padStart(3, '0')}`,
          storeId: STORE_ID,
          userId: USER_ID,
          customerName: `Concurrent ${i}`,
          orderType: 'TAKEAWAY',
          tableNo: null,
          lines: [{ product_id: prod.id, qty: 1, choices: [], note: '' }],
          products: [prod],
          payMethod: 'CASH',
          cashReceived: 20000,
        }),
      )
    }

    rpcMock.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 5))
      return { data: {}, error: null }
    })

    const [a, b, c] = await Promise.all([syncOfflineOrders(STORE_ID), syncOfflineOrders(STORE_ID), syncOfflineOrders(STORE_ID)])
    expect(rpcMock).toHaveBeenCalledTimes(10)
    expect(a).toEqual({ synced: 10, failed: 0 })
    expect(b).toEqual({ synced: 10, failed: 0 })
    expect(c).toEqual({ synced: 10, failed: 0 })
    expect(await getOfflineOrders(STORE_ID)).toHaveLength(0)
  })

  it('Scenario 5: bursts 500 offline orders during full-day outage and syncs all cleanly FIFO', async () => {
    const prod = makeProducts(1)[0]
    const seenCodes = new Set<string>()
    for (let i = 0; i < 500; i++) {
      const code = nextOfflineQueueCode(STORE_ID)
      seenCodes.add(code)
      await enqueueOfflineOrder(
        buildOfflineOrderEntry({
          id: `00000000-0000-4000-8000-${String(1000 + i).padStart(12, '0')}`,
          queueCode: code,
          storeId: STORE_ID,
          userId: USER_ID,
          customerName: `Outage ${i}`,
          orderType: 'TAKEAWAY',
          tableNo: null,
          lines: [{ product_id: prod.id, qty: 1, choices: [], note: '' }],
          products: [prod],
          payMethod: 'CASH',
          cashReceived: 20000,
        }),
      )
    }
    expect(seenCodes.size).toBe(500)
    expect((await getOfflineOrders(STORE_ID)).length).toBe(500)

    rpcMock.mockResolvedValue({ data: {}, error: null })
    const res = await syncOfflineOrders(STORE_ID)
    expect(res).toEqual({ synced: 500, failed: 0 })
    expect((await getOfflineOrders(STORE_ID)).length).toBe(0)
  })

  it('Scenario 6: isolates permanent business error on one order without blocking subsequent orders', async () => {
    const prod = makeProducts(1)[0]
    for (let i = 1; i <= 3; i++) {
      await enqueueOfflineOrder(
        buildOfflineOrderEntry({
          id: `00000000-0000-4000-8000-00000000060${i}`,
          queueCode: `OFF-60${i}`,
          storeId: STORE_ID,
          userId: USER_ID,
          customerName: `User ${i}`,
          orderType: 'TAKEAWAY',
          tableNo: null,
          lines: [{ product_id: prod.id, qty: 1, choices: [], note: '' }],
          products: [prod],
          payMethod: 'CASH',
          cashReceived: 20000,
        }),
      )
    }

    rpcMock
      .mockResolvedValueOnce({ data: {}, error: null })
      .mockResolvedValueOnce({ data: null, error: new Error('Menu tidak ditemukan') })
      .mockResolvedValueOnce({ data: {}, error: null })

    const res = await syncOfflineOrders(STORE_ID)
    expect(res).toEqual({ synced: 2, failed: 1 })
    const remaining = await getOfflineOrders(STORE_ID)
    expect(remaining).toHaveLength(1)
    expect(remaining[0].status).toBe('failed')
    expect(remaining[0].lastError).toBe('Menu tidak ditemukan')

    // Retry setelah owner memperbaiki menu -> berhasil
    await retryOfflineOrder(remaining[0].id)
    rpcMock.mockResolvedValueOnce({ data: {}, error: null })
    const res2 = await syncOfflineOrders(STORE_ID)
    expect(res2).toEqual({ synced: 1, failed: 0 })
  })

  it('Scenario 7: offline open bill edited and paid offline updates same client_order_id cleanly', async () => {
    const prod = makeProducts(1)[0]
    const id = '00000000-0000-4000-8000-000000000701'
    const openBill = buildOfflineOrderEntry({
      id,
      queueCode: 'OFF-701',
      storeId: STORE_ID,
      userId: USER_ID,
      customerName: 'Meja 3',
      orderType: 'DINE_IN',
      tableNo: '3',
      lines: [{ product_id: prod.id, qty: 1, choices: [], note: '' }],
      products: [prod],
      payMethod: null,
      cashReceived: null,
    })
    await enqueueOfflineOrder(openBill)
    expect((await getOfflineOrders(STORE_ID))[0].localOrder.status).toBe('UNPAID')

    // Pelanggan tambah item lalu bayar tunai saat masih offline
    const paid = buildOfflineOrderEntry({
      id,
      queueCode: 'OFF-701',
      storeId: STORE_ID,
      userId: USER_ID,
      customerName: 'Meja 3',
      orderType: 'DINE_IN',
      tableNo: '3',
      lines: [{ product_id: prod.id, qty: 3, choices: [], note: '' }],
      products: [prod],
      payMethod: 'CASH',
      cashReceived: 50000,
    })
    await enqueueOfflineOrder(paid)
    const list = await getOfflineOrders(STORE_ID)
    expect(list).toHaveLength(1)
    expect(list[0].localOrder.status).toBe('IN_KITCHEN')
    expect(list[0].localOrder.total).toBe(45000)

    rpcMock.mockResolvedValueOnce({ data: paid.localOrder, error: null })
    await syncOfflineOrders(STORE_ID)
    expect(rpcMock).toHaveBeenCalledWith(
      'sync_offline_order',
      expect.objectContaining({
        p_client_order_id: id,
        p_pay_method: 'CASH',
        p_cash_received: 50000,
      }),
    )
  })

  it('Scenario 8: rejects insufficient cash offline and classifies transient HTTP 502/503/504 as network error', () => {
    const prod = makeProducts(1)[0]
    expect(() =>
      buildOfflineOrderEntry({
        storeId: STORE_ID,
        userId: USER_ID,
        customerName: 'Kurang',
        orderType: 'TAKEAWAY',
        tableNo: null,
        lines: [{ product_id: prod.id, qty: 2, choices: [], note: '' }],
        products: [prod],
        payMethod: 'CASH',
        cashReceived: 10000,
      }),
    ).toThrow('Uang tunai kurang')

    expect(isNetworkError(new Error('502 Bad Gateway'))).toBe(true)
    expect(isNetworkError(new Error('503 Service Unavailable'))).toBe(true)
    expect(isNetworkError(new Error('Failed to fetch'))).toBe(true)
    expect(isNetworkError(new Error('Toko sedang tutup'))).toBe(false)
  })
})
