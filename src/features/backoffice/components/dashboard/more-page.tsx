import { Disclosure, SwapText } from '@shared/components/motion'
import { ChevronRight, ExternalLink, LogOut } from 'lucide-react'
import { Link } from 'react-router'
import { ADVANCED_NAV, MORE_NAV, type NavItem } from '@shared/components/layout/nav'
import { useStaff } from '@shared/lib/auth'
import { useLowStockCount } from '@shared/lib/low-stock-alerts'
import { useStoreConfig } from '@shared/lib/store-config'
import { supabase } from '@shared/lib/supabase'

function Row({ item }: { item: NavItem }) {
  const Icon = item.icon
  const low = useLowStockCount()
  const badge = item.to === '/admin/stok' ? low : 0
  return (
    <Link to={item.to} className="flex min-h-20 items-center gap-4 px-4 py-3 transition-colors hover:bg-muted">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-7" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-lg font-medium">{item.label}</span>
        {item.hint && <span className="text-base text-muted-foreground">{item.hint}</span>}
        {badge > 0 && <span className="mt-1 w-fit rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">{badge} bahan hampir habis</span>}
      </span>
      <ChevronRight className="size-6 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}

/** Kartu besar untuk layar tablet/desktop: ikon, judul, keterangan, dan tanda angka bila ada yang perlu dicek. */
function Tile({ item }: { item: NavItem }) {
  const Icon = item.icon
  const low = useLowStockCount()
  const badge = item.to === '/admin/stok' ? low : 0
  return (
    <Link to={item.to} className="group relative flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-muted sm:min-h-36 sm:flex-col sm:items-start sm:p-5">
      <span className="flex items-start justify-between gap-2">
        <span className="grid size-10 place-items-center rounded-lg bg-muted text-foreground sm:size-12">
          <Icon className="size-5 sm:size-6" strokeWidth={1.75} aria-hidden />
        </span>
        {badge > 0 && <span className="absolute right-3 top-3 rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">{badge} hampir habis</span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-base font-medium sm:text-lg">
          {item.label} <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
        {item.hint && <span className="mt-0.5 block text-sm text-muted-foreground">{item.hint}</span>}
      </span>
    </Link>
  )
}

/** Pengelompokan menu Lainnya supaya mudah dicari: 3 kelompok, masing-masing 1–2 pilihan. */
const GROUPS: { title: string; hint: string; paths: string[] }[] = [
  { title: 'Stok & belanja', hint: 'Bahan, resep, dan belanja ke pemasok', paths: ['/admin/stok', '/admin/pembelian'] },
  { title: 'Pembeli', hint: 'Promo dan pelanggan langganan', paths: ['/admin/promo', '/admin/member'] },
  { title: 'Toko & karyawan', hint: 'Siapa yang bekerja dan pengaturan toko', paths: ['/admin/tim', '/admin/toko'] },
]

/** Halaman "Lainnya": fitur yang jarang dipakai, dikelompokkan. HP: daftar; tablet & desktop: kartu besar. Sisanya di "Fitur lanjutan". */
export function MorePageView() {
  const staff = useStaff()
  const { config } = useStoreConfig(staff.storeId)
  const main = MORE_NAV.filter((i) => i.show(staff))
  const advanced = ADVANCED_NAV.filter((i) => i.show(staff) && !(config?.use_kitchen_screen === false && i.to === '/kitchen'))
  const groups = GROUPS.map((g) => ({ ...g, items: g.paths.map((p) => main.find((i) => i.to === p)).filter((i): i is NavItem => !!i) })).filter((g) => g.items.length)
  // menu baru yang belum dikelompokkan tetap tampil
  const loose = main.filter((i) => !GROUPS.some((g) => g.paths.includes(i.to)))

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Lainnya</h1>
        <p className="mt-1 text-lg text-muted-foreground">Fitur tambahan. Tidak perlu dipakai setiap hari. Pilih yang ingin dibuka.</p>
      </div>

      {[...groups, ...(loose.length ? [{ title: 'Lainnya', hint: '', paths: [], items: loose }] : [])].map((g) => (
        <section key={g.title} className="space-y-2.5">
          <div>
            <h2 className="text-xl font-medium">{g.title}</h2>
            {g.hint && <p className="text-base text-muted-foreground">{g.hint}</p>}
          </div>
          {/* HP: daftar baris */}
          <div className="divide-y overflow-hidden rounded-xl border bg-card md:hidden">
            {g.items.map((item) => <Row key={item.to} item={item} />)}
          </div>
          {/* Tablet & desktop: kartu besar berdampingan */}
          <div className="hidden gap-4 md:grid md:grid-cols-2">
            {g.items.map((item) => <Tile key={item.to} item={item} />)}
          </div>
        </section>
      ))}

      {advanced.length > 0 && (
        <Disclosure
          className="overflow-hidden rounded-xl border bg-card"
          summaryClassName="min-h-16 gap-3 px-4 text-lg font-medium"
          summary={(open) => (
            <>
              <span className="flex-1">Fitur lanjutan</span>
              <SwapText value={open ? 'Sembunyikan' : 'Tampilkan'} className="text-base font-semibold text-muted-foreground" />
            </>
          )}
        >
          <div className="divide-y border-t md:grid md:grid-cols-2 md:divide-y-0 md:gap-px md:bg-border">
            {advanced.map((item) => (
              <div key={item.to} className="bg-card"><Row item={item} /></div>
            ))}
          </div>
        </Disclosure>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {config?.slug && (
          <a
            href={`/s/${config.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 sm:min-h-14 items-center justify-center gap-2 rounded-xl border bg-card px-4 text-base font-medium hover:bg-muted"
          >
            <ExternalLink className="size-5" aria-hidden /> Lihat halaman pembeli
          </a>
        )}
        <button
          type="button"
          onClick={() => supabase.auth.signOut()}
          className="inline-flex min-h-12 sm:min-h-14 items-center justify-center gap-2 rounded-xl border bg-card px-4 text-base font-medium hover:bg-muted"
        >
          <LogOut className="size-5" aria-hidden /> Keluar dari akun
        </button>
      </div>
    </div>
  )
}
