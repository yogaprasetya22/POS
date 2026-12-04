import { liquid } from '@shared/lib/motion'
import { richToPlain } from '@shared/lib/rich-text'
import { GRID, applyBuyerLook, asTemplate } from '@shared/lib/buyer-look'
import { rememberMenu } from '@shared/lib/last-menu'
import { Progressive } from '@shared/components/progressive'
import { LiquidPill } from '@shared/components/liquid-pill'
import { AnimatedRupiah } from '@shared/components/animated-rupiah'
import { ArrowRight, Search, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { CheckoutPanel, MyOrders, cartTotal, itemKey, unitPrice, useCartStore } from '@features/cart-checkout'
import { Button } from '@shared/components/ui/button'
import { Input } from '@shared/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@shared/components/ui/toggle-group'
import { MenuSkeleton } from '@shared/components/page-skeleton'
import { rupiah } from '@shared/lib/utils'
import { calculatePromo } from '@shared/lib/promo'
import { useOfflineAssetSrc } from '@shared/lib/asset-cache'
import type { Product } from '@shared/types/contracts'
import { MenuCard } from './components/menu-card'
import { ProductPicker } from './components/product-picker'
import { toast } from 'sonner'
import { Toaster } from '@shared/components/ui/sonner'
import { useCatalog } from './use-catalog'

/**
 * Halaman Katalog Pelanggan (/s/:slug)
 * // ponytail: responsivitas mobile & desktop ditangani 100% via Tailwind utility breakpoint (sm/md/lg/xl),
 * tanpa perlu routing ganda atau hook window listener yang membebani rendering.
 */
export function MenuPage() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const { data, error } = useCatalog('slug', slug)
  const { items, add, bind } = useCartStore()
  const [picking, setPicking] = useState<Product | null>(null)
  const [checkout, setCheckout] = useState(false)
  const [category, setCategory] = useState<string | null>(null)
  const [search, setSearch] = useState<string | null>(null)

  useEffect(() => {
    if (data) bind(data.store.id)
  }, [data, bind])

  // Ingat menu + meja ini supaya tombol "kembali" di halaman lain mengarah ke sini, bukan ke landing page
  const query = params.toString()
  useEffect(() => {
    if (data) rememberMenu(`/s/${slug}${query ? `?${query}` : ''}`, new URLSearchParams(query).get('meja'))
  }, [data, slug, query])

  // Warna toko + template pilihan pemilik; ?template=... untuk pratinjau dari Pengaturan toko
  const template = asTemplate(params.get('template') ?? data?.store.buyer_template)
  const storeTheme = data?.store.theme
  useEffect(() => {
    if (storeTheme) return applyBuyerLook(storeTheme, template)
  }, [storeTheme, template])
  const glowBg = template === 'kaca' || template === 'aurora'
  const storeLogoSrc = useOfflineAssetSrc(data?.store.logo_url)
  const q = search?.trim().toLowerCase() ?? ''

  const shown = useMemo(() => {
    if (!data) return []
    return data.products
      .filter((p) => (!category || p.category_id === category) && (p.name.toLowerCase().includes(q) || richToPlain(p.description).toLowerCase().includes(q)))
      // menu andalan di atas; urutan lain tetap seperti yang diatur pemilik
      .sort((a, b) => Number(b.is_featured) - Number(a.is_featured))
  }, [data, category, q])

  const qtyByProduct = useMemo(() => {
    const m = new Map<string, number>()
    for (const i of items) m.set(i.product_id, (m.get(i.product_id) ?? 0) + i.qty)
    return m
  }, [items])

  const promo = useMemo(
    () => calculatePromo(items, data?.promotions ?? [], data?.products ?? []),
    [items, data],
  )

  if (error)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-md">
          <h1 className="text-xl font-medium">
            {error === 'Toko tidak ditemukan' ? 'Toko tidak ditemukan' : 'Gagal memuat menu'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {error === 'Toko tidak ditemukan'
              ? 'Periksa lagi link atau QR yang Anda pindai'
              : error}
          </p>
        </div>
      </div>
    )

  if (!data) return <MenuSkeleton />

  if (!data.store.is_active)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-md">
          <h1 className="text-xl font-medium">{data.store.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Toko sedang tutup, coba lagi nanti
          </p>
        </div>
      </div>
    )

  const count = items.reduce((n, i) => n + i.qty, 0)
  const totalPrice = cartTotal(items)
  const discountedTotal = Math.max(0, totalPrice - promo.discount)
  const qtyOf = (productId: string) => qtyByProduct.get(productId) ?? 0
  const table = params.get('tipe') === 'bungkus' ? null : (params.get('meja') || params.get('t'))
  // tombol +: menu tanpa varian langsung masuk pesanan; menu dengan varian membuka pilihan dulu
  const quickAdd = (p: Product) => {
    if (p.modifiers.length > 0) return setPicking(p)
    add({ key: itemKey(p.id, [], ''), product_id: p.id, qty: 1, choices: [], note: '', name: p.name, unit_price: unitPrice(p, []), image: p.image_url })
    navigator.vibrate?.(30)
    toast.success(`${p.name} ditambahkan`, { duration: 1500 })
  }
  return (
    <div className={`min-h-dvh w-full pb-28 ${glowBg ? 'bg-transparent' : 'bg-background'}`}>
      <header className={`sticky top-0 z-20 border-b ${glowBg ? 'bg-background/60 backdrop-blur-xl' : 'bg-background'}`}>
        <div className="mx-auto max-w-6xl px-4 pt-2.5">
          <div className="flex items-center gap-2.5">
            {storeLogoSrc && <img src={storeLogoSrc} alt="" className="size-9 shrink-0 rounded-lg border bg-white object-cover" />}
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-semibold leading-tight">{data.store.name}</h1>
              {data.store.tagline && <p className="truncate text-xs text-muted-foreground">{data.store.tagline}</p>}
            </div>
            <span className="shrink-0 rounded-md border bg-card px-2 py-1 text-xs text-foreground">{table ? `Meja ${table}` : 'Bawa pulang'}</span>
          </div>
          <div className="relative mt-2.5">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={search ?? ''}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari menu"
              aria-label="Cari menu"
              className="h-11 rounded-lg bg-card pl-9 pr-10 placeholder:text-muted-foreground"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Hapus pencarian" className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center text-muted-foreground">
                <X className="size-4" />
              </button>
            )}
          </div>
          <div className="-mx-4 mt-2 overflow-x-auto px-4 pb-2.5 scrollbar-none">
            <ToggleGroup
              aria-label="Kategori"
              className="w-max gap-1.5"
              value={[category ?? 'all']}
              onValueChange={(v) => {
                if (v[0] === undefined) return
                setCategory(v[0] === 'all' ? null : v[0])
                window.scrollTo({ top: 0, behavior: 'smooth' }) // daftar baru selalu mulai dari atas
              }}
            >
              {[{ id: null, name: 'Semua' }, ...data.categories].map((c) => (
                <ToggleGroupItem
                  key={c.id ?? 'all'}
                  value={c.id ?? 'all'}
                  className="relative h-9 rounded-lg border bg-card px-3 text-sm aria-pressed:border-foreground aria-pressed:bg-transparent aria-pressed:text-background"
                >
                  {category === c.id && <LiquidPill id="menu-cat" />}
                  <span className="relative">{c.name}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-4">
        <MyOrders storeId={data.store.id} currentTable={table} />
        {shown.length === 0 ? (
          <p className="rounded-lg border border-dashed py-14 text-center text-muted-foreground">Menu tidak ditemukan</p>
        ) : (
          <div className={GRID[template]}>
            <Progressive items={shown} resetKey={`${category}|${q}`}>
            {(rows) => (
            <AnimatePresence mode="popLayout" initial={false}>
            {rows.map((p, idx) => {
              const pr = data.promotions.find(
                (x) => (x.scope === 'PRODUCT' && x.target_id === p.id) || (x.scope === 'CATEGORY' && x.target_id === p.category_id),
              )
              const promoLabel = !pr
                ? ''
                : pr.type === 'BUY_X_GET_Y'
                  ? `Beli ${pr.buy_qty} gratis ${pr.get_qty}`
                  : pr.type === 'PERCENTAGE'
                    ? `Diskon ${pr.discount_percent}%`
                    : `Hemat ${rupiah(pr.discount_amount)}`
              const hero = template === 'majalah' && idx === 0 && !category && !q
              return (
                <m.div
                  key={p.id}
                  layout="position"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ ...liquid, delay: Math.min(idx, 6) * 0.04 }}
                  className={hero ? 'col-span-full' : ''}
                >
                  <MenuCard
                    p={p}
                    t={template}
                    qty={qtyOf(p.id)}
                    promo={promoLabel}
                    hero={hero}
                    priority={idx < 4}
                    index={idx}
                    onOpen={() => setPicking(p)}
                    onAdd={() => quickAdd(p)}
                  />
                </m.div>
              )
            })}
            </AnimatePresence>
            )}
            </Progressive>
          </div>
        )}
      </main>

      <AnimatePresence>
      {count > 0 && !checkout && (
        <m.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={liquid}
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-popover px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">
                {count} item{promo.bonusItem ? ` + ${promo.bonusItem.qty} gratis` : ''}
              </p>
              <p className="font-mono text-lg font-medium tabular-nums">
                <AnimatedRupiah value={discountedTotal} />
                {promo.discount > 0 && <span className="ml-2 text-sm font-normal text-muted-foreground line-through">{rupiah(totalPrice)}</span>}
              </p>
            </div>
            <Button size="lg" onClick={() => setCheckout(true)} className="h-12 px-6 text-base">
              Lihat pesanan <ArrowRight />
            </Button>
          </div>
        </m.div>
      )}
      </AnimatePresence>

      {/* notifikasi "ditambahkan" dari tombol + */}
      <Toaster position="top-center" />

      {/* Modals & Drawers */}
      {picking && (
        <ProductPicker
          product={picking}
          onAdd={add}
          onClose={() => setPicking(null)}
        />
      )}

      {checkout && (
        <CheckoutPanel
          storeId={data.store.id}
          defaultTable={table ?? ''}
          promotions={data.promotions}
          products={data.products}
          onClose={() => setCheckout(false)}
        />
      )}
    </div>
  )
}
