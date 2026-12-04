import type { CartItem } from '@features/cart-checkout/cart'
import { calculatePromo } from './promo'
import type { CartLine, Order, Product, Promotion, Quote, StoreConfig } from '@shared/types/contracts'

export type OfflineQuoteResult = {
  quote: Quote
  items: Order['items']
}

const DEFAULT_CHARGES: Pick<StoreConfig, 'service_bp' | 'tax_bp' | 'tax_inclusive' | 'rounding_to' | 'points_earn_per' | 'points_value'> = {
  service_bp: 0,
  tax_bp: 0,
  tax_inclusive: true,
  rounding_to: 1,
  points_earn_per: 0,
  points_value: 0,
}

/**
 * Hitung total pesanan secara lokal (matching SQL `calc_charges` + `compute_from_items`)
 * untuk fallback offline saat server tidak dapat dihubungi.
 */
export function computeOfflineQuote(args: {
  lines: CartLine[]
  products: Product[]
  promotions?: Promotion[]
  config?: Partial<Pick<StoreConfig, 'service_bp' | 'tax_bp' | 'tax_inclusive' | 'rounding_to' | 'points_earn_per' | 'points_value'>> | null
  promoCode?: string | null
  memberId?: string | null
  memberPoints?: number
  redeemPoints?: number
  now?: Date
}): OfflineQuoteResult {
  const { lines, products, promotions = [], config, promoCode, memberId = null, memberPoints = 0, redeemPoints = 0, now } = args
  const cfg = { ...DEFAULT_CHARGES, ...config }
  const prodMap = new Map(products.map((p) => [p.id, p]))

  const pricedItems: Order['items'] = []
  const cartItems: CartItem[] = []
  let subtotal = 0

  for (const line of lines) {
    const product = prodMap.get(line.product_id)
    if (!product) {
      throw new Error('Menu tidak ditemukan di cache perangkat')
    }
    let unitPrice = product.price
    const pricedChoices = line.choices.map((c) => {
      const grp = product.modifiers.find((g) => g.name === c.group)
      const opt = grp?.options.find((o) => o.name === c.option)
      const price = opt?.price ?? 0
      unitPrice += price
      return { group: c.group, option: c.option, price }
    })
    const lineSub = unitPrice * line.qty
    subtotal += lineSub
    pricedItems.push({
      product_id: product.id,
      name: product.name,
      qty: line.qty,
      unit_price: unitPrice,
      choices: pricedChoices,
      note: line.note.slice(0, 200),
      subtotal: lineSub,
    })
    cartItems.push({
      key: `${product.id}:${line.note}`,
      product_id: product.id,
      qty: line.qty,
      choices: line.choices,
      note: line.note,
      name: product.name,
      unit_price: unitPrice,
    })
  }

  const promo = calculatePromo(cartItems, promotions, products, promoCode, now)
  const promoDiscount = Math.min(subtotal, promo.discount)
  const afterPromo = Math.max(0, subtotal - promoDiscount)

  let pointsRedeemed = 0
  let pointsDiscount = 0
  if (memberId && redeemPoints > 0 && cfg.points_value > 0) {
    pointsRedeemed = Math.min(redeemPoints, memberPoints, Math.floor((afterPromo + cfg.points_value - 1) / cfg.points_value))
    pointsDiscount = Math.min(afterPromo, pointsRedeemed * cfg.points_value)
  }

  const base = Math.max(afterPromo - pointsDiscount, 0)
  const service = Math.floor((base * cfg.service_bp + 5000) / 10000)
  const tBase = base + service
  let tax: number
  let tt: number
  if (cfg.tax_inclusive) {
    tax = tBase - Math.floor((tBase * 10000 + Math.floor((10000 + cfg.tax_bp) / 2)) / (10000 + cfg.tax_bp))
    tt = tBase
  } else {
    tax = Math.floor((tBase * cfg.tax_bp + 5000) / 10000)
    tt = tBase + tax
  }
  const rounding =
    cfg.rounding_to > 1
      ? Math.floor((tt + Math.floor(cfg.rounding_to / 2)) / cfg.rounding_to) * cfg.rounding_to - tt
      : 0
  const total = tt + rounding
  const pointsEarned = memberId && cfg.points_earn_per > 0 ? Math.floor(total / cfg.points_earn_per) : 0

  return {
    quote: {
      subtotal,
      promo_discount: promoDiscount,
      promo_name: promo.appliedPromo?.name ?? null,
      voucher_id: null,
      voucher_discount: 0,
      points_redeemed: pointsRedeemed,
      points_discount: pointsDiscount,
      points_earned: pointsEarned,
      service,
      tax,
      rounding,
      total,
    },
    items: pricedItems,
  }
}
