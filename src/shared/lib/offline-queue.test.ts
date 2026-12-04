import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '@shared/types/contracts'

const rpcMock = vi.fn()
vi.mock('./api', () => ({
  rpc: (...args: unknown[]) => rpcMock(...args),
}))

import {
  buildOfflineOrderEntry,
  discardOfflineOrder,
  enqueueOfflineOrder,
  getOfflineOrders,
  retryOfflineOrder,
  syncOfflineOrders,
} from './offline-queue'

const STORE_ID = '00000000-0000-4000-8000-000000000001'
const PRODUCT: Product = {
  id: '00000000-0000-4000-8000-000000000011',
  category_id: null,
  name: 'Americano',
  sku: null,
  price: 18000,
  is_available: true,
  portions: null,
  modifiers: [],
  image_url: null,
  images: [],
  video_url: null,
  description: '',
  is_featured: false,
  sort: 1,
}

describe('offline-queue', () => {
  beforeEach(async () => {
    rpcMock.mockReset()
    const existing = await getOfflineOrders()
    for (const e of existing) await discardOfflineOrder(e.id)
  })

  it('builds, enqueues, and syncs an offline paid order FIFO', async () => {
    const entry = buildOfflineOrderEntry({
      id: '00000000-0000-4000-8000-000000000101',
      queueCode: 'OFF-001',
      storeId: STORE_ID,
      userId: '00000000-0000-4000-8000-000000000055',
      customerName: 'Budi',
      orderType: 'TAKEAWAY',
      tableNo: null,
      lines: [{ product_id: PRODUCT.id, qty: 2, choices: [], note: '' }],
      products: [PRODUCT],
      payMethod: 'CASH',
      cashReceived: 50000,
    })

    expect(entry.localOrder.total).toBe(36000)
    expect(entry.localOrder.status).toBe('IN_KITCHEN')
    await enqueueOfflineOrder(entry)
    expect((await getOfflineOrders(STORE_ID)).length).toBe(1)

    rpcMock.mockResolvedValueOnce({ data: entry.localOrder, error: null })
    const res = await syncOfflineOrders(STORE_ID)
    expect(res).toEqual({ synced: 1, failed: 0 })
    expect(rpcMock).toHaveBeenCalledWith(
      'sync_offline_order',
      expect.objectContaining({
        p_client_order_id: entry.id,
        p_store_id: STORE_ID,
        p_pay_method: 'CASH',
        p_cash_received: 50000,
      }),
    )
    expect((await getOfflineOrders(STORE_ID)).length).toBe(0)
  })

  it('keeps order pending on network error and marks failed on business error with retry support', async () => {
    const entry = buildOfflineOrderEntry({
      id: '00000000-0000-4000-8000-000000000102',
      queueCode: 'OFF-002',
      storeId: STORE_ID,
      userId: null,
      customerName: 'Sari',
      orderType: 'TAKEAWAY',
      tableNo: null,
      lines: [{ product_id: PRODUCT.id, qty: 1, choices: [], note: '' }],
      products: [PRODUCT],
      payMethod: 'QRIS_STATIC',
      cashReceived: null,
    })
    await enqueueOfflineOrder(entry)

    rpcMock.mockResolvedValueOnce({ data: null, error: new Error('Failed to fetch') })
    const netRes = await syncOfflineOrders(STORE_ID)
    expect(netRes).toEqual({ synced: 0, failed: 0 })
    expect((await getOfflineOrders(STORE_ID))[0].status).toBe('pending')

    rpcMock.mockResolvedValueOnce({ data: null, error: new Error('Toko sedang tutup') })
    const bizRes = await syncOfflineOrders(STORE_ID)
    expect(bizRes).toEqual({ synced: 0, failed: 1 })
    expect((await getOfflineOrders(STORE_ID))[0].status).toBe('failed')

    await retryOfflineOrder(entry.id)
    expect((await getOfflineOrders(STORE_ID))[0].status).toBe('pending')
  })
})
