import { describe, expect, it } from 'vitest'
import type { Product, Promotion } from '@shared/types/contracts'
import { computeOfflineQuote } from './offline-quote'

const products: Product[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    category_id: '00000000-0000-4000-8000-000000000010',
    name: 'Kopi Susu',
    sku: null,
    price: 20000,
    is_available: true,
    portions: null,
    modifiers: [
      {
        name: 'Ukuran',
        required: false,
        multiple: false,
        options: [{ name: 'Large', price: 5000 }],
      },
    ],
    image_url: null,
    images: [],
    video_url: null,
    description: '',
    is_featured: false,
    sort: 1,
  },
]

const promotions: Promotion[] = [
  {
    id: '00000000-0000-4000-8000-000000000099',
    store_id: '00000000-0000-4000-8000-000000000000',
    name: 'Diskon 10%',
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

describe('computeOfflineQuote', () => {
  it('calculates modifier pricing, exclusive tax, service, and rounding like SQL calc_charges', () => {
    const res = computeOfflineQuote({
      lines: [
        {
          product_id: products[0].id,
          qty: 2,
          choices: [{ group: 'Ukuran', option: 'Large' }],
          note: 'less ice',
        },
      ],
      products,
      config: {
        service_bp: 500, // 5%
        tax_bp: 1100, // 11%
        tax_inclusive: false,
        rounding_to: 100,
      },
    })

    // unit = 20000 + 5000 = 25000, subtotal = 50000
    // service = 2500, t_base = 52500, tax = 5775, tt = 58275 -> rounding to 100 = +25 -> 58300
    expect(res.quote.subtotal).toBe(50000)
    expect(res.quote.service).toBe(2500)
    expect(res.quote.tax).toBe(5775)
    expect(res.quote.rounding).toBe(25)
    expect(res.quote.total).toBe(58300)
    expect(res.items[0].unit_price).toBe(25000)
    expect(res.items[0].choices[0].price).toBe(5000)
  })

  it('applies active percentage promotion and tax-inclusive mode', () => {
    const res = computeOfflineQuote({
      lines: [{ product_id: products[0].id, qty: 1, choices: [], note: '' }],
      products,
      promotions,
      config: {
        service_bp: 0,
        tax_bp: 1000,
        tax_inclusive: true,
        rounding_to: 1,
      },
    })

    // subtotal = 20000, 10% promo = 2000, base = 18000, inclusive 10% tax = 18000 - round(18000*10000/11000) = 1636
    expect(res.quote.promo_discount).toBe(2000)
    expect(res.quote.promo_name).toBe('Diskon 10%')
    expect(res.quote.tax).toBe(1636)
    expect(res.quote.total).toBe(18000)
  })
})
