import { Archive, ArchiveRestore, Barcode as BarcodeIcon, CheckSquare, Download, MapPin, PackageMinus, PackagePlus, Pencil, Plus, Search, Square, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { EmptyState, LoadMore } from '@shared/components/pagination'
import { RowsSkeleton } from '@shared/components/skeletons'
import { Button } from '@shared/components/ui/button'
import { Input } from '@shared/components/ui/input'
import { supabase } from '@shared/lib/supabase'
import { rupiah } from '@shared/lib/utils'
import { downloadXlsx, todayStamp } from '@shared/lib/xlsx-export'
import { LEVEL, NO_LOCATION, fmtQty, levelOf, locationOf, locationsOf, type Barcode, type Ingredient, type Level } from './data'

type Filter = 'all' | Level | 'archived'
type Sort = 'attention' | 'name' | 'lowest' | 'value'

const SORTS: { value: Sort; label: string }[] = [
  { value: 'attention', label: 'Perlu perhatian dulu' },
  { value: 'name', label: 'Nama A–Z' },
  { value: 'lowest', label: 'Paling menipis' },
  { value: 'value', label: 'Nilai stok terbesar' },
]

/** Tab Stok bahan: ringkasan, cari, saring status & lokasi, urutkan, pilih banyak, dan aksi per bahan. Nyaman untuk ribuan bahan. */
export function StockList({
  items,
  barcodes,
  loaded,
  storeName = 'Toko',
  onBuy,
  onWaste,
  onEdit,
  onNew,
  onChanged,
}: {
  items: Ingredient[]
  barcodes: Barcode[]
  loaded: boolean
  storeName?: string
  onBuy: (id?: string) => void
  onWaste: (i: Ingredient) => void
  onEdit: (i: Ingredient) => void
  onNew: () => void
  onChanged?: () => void
}) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [loc, setLoc] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>('attention')
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [moveTo, setMoveTo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const active = useMemo(() => items.filter((i) => i.is_active), [items])
  const archived = useMemo(() => items.filter((i) => !i.is_active), [items])
  const pool = filter === 'archived' ? archived : active
  const locations = useMemo(() => locationsOf(pool), [pool])
  const count = (l: Level) => active.filter((i) => levelOf(i) === l).length
  const value = active.reduce((n, i) => n + Math.max(i.stock, 0) * i.cost, 0)
  const term = q.trim().toLowerCase()
  const codeCount = useMemo(() => {
    const m = new Map<string, number>()
    for (const b of barcodes) m.set(b.ingredient_id, (m.get(b.ingredient_id) ?? 0) + 1)
    return m
  }, [barcodes])
  const order = ['out', 'low', 'ok']
  const shown = useMemo(
    () =>
      pool
        .filter((i) => (filter === 'all' || filter === 'archived' || levelOf(i) === filter) && (!loc || locationOf(i) === loc) && (!term || i.name.toLowerCase().includes(term) || i.location.toLowerCase().includes(term)))
        .sort((a, b) => {
          if (sort === 'name') return a.name.localeCompare(b.name, 'id')
          if (sort === 'lowest') return a.stock / Math.max(a.min_stock, 1) - b.stock / Math.max(b.min_stock, 1)
          if (sort === 'value') return b.stock * b.cost - a.stock * a.cost
          return order.indexOf(levelOf(a)) - order.indexOf(levelOf(b)) || a.name.localeCompare(b.name, 'id')
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pool, filter, loc, term, sort],
  )
  // "Tampilkan lebih banyak": lebih mudah dari nomor halaman, dan daftar tetap terbuka setelah mengubah bahan
  const STEP = 30
  const [limit, setLimit] = useState(STEP)
  useEffect(() => setLimit(STEP), [filter, term, loc, sort])
  useEffect(() => setLoc(null), [filter])
  const rows = shown.slice(0, limit)

  const tiles: { key: Filter; label: string; value: string; tone: string }[] = [
    { key: 'all', label: 'Semua bahan', value: active.length.toLocaleString('id-ID'), tone: '' },
    { key: 'low', label: 'Hampir habis', value: count('low').toLocaleString('id-ID'), tone: 'text-amber-700 dark:text-amber-400' },
    { key: 'out', label: 'Habis', value: count('out').toLocaleString('id-ID'), tone: 'text-red-700 dark:text-red-400' },
  ]

  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const exitSelect = () => {
    setSelecting(false)
    setPicked(new Set())
    setMoveTo(null)
  }

  const bulkUpdate = async (patch: { is_active?: boolean; location?: string }, done: string) => {
    const ids = [...picked]
    if (!ids.length) return
    setBusy(true)
    // per 200 id supaya URL permintaan tidak terlalu panjang
    for (let k = 0; k < ids.length; k += 200) {
      const { error } = await supabase.from('ingredients').update(patch).in('id', ids.slice(k, k + 200))
      if (error) {
        setBusy(false)
        return toast.error('Gagal menyimpan', { description: error.message })
      }
    }
    setBusy(false)
    toast.success(done)
    exitSelect()
    onChanged?.()
  }

  const exportExcel = async () => {
    const list = shown
    await downloadXlsx(`stok-bahan-${todayStamp()}`, [{
      name: 'Stok bahan',
      title: `Stok bahan · ${storeName}`,
      subtitle: `Diunduh ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} · ${list.length} bahan${filter !== 'all' || loc || term ? ' (sesuai saringan)' : ''}`,
      columns: [{ header: 'Nama bahan' }, { header: 'Lokasi' }, { header: 'Stok', kind: 'qty' }, { header: 'Satuan' }, { header: 'Minimum', kind: 'qty' }, { header: 'Status' }, { header: 'Harga per satuan', kind: 'rupiah' }, { header: 'Nilai stok', kind: 'rupiah' }, { header: 'Satuan beli' }, { header: 'Barcode', kind: 'number' }],
      rows: list.map((i) => [i.name, i.location, i.stock, i.unit, i.min_stock, i.is_active ? LEVEL[levelOf(i)].label : 'Arsip', i.cost, Math.round(Math.max(i.stock, 0) * i.cost), i.purchase_unit ? `1 ${i.purchase_unit} = ${fmtQty(i.purchase_factor)} ${i.unit}` : '', codeCount.get(i.id) ?? 0]),
    }])
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={filter === t.key}
            onClick={() => setFilter(filter === t.key && t.key !== 'all' ? 'all' : t.key)}
            className={`rounded-xl border bg-card px-3 py-2.5 text-left transition-colors sm:px-4 sm:py-3 ${filter === t.key ? 'border-foreground' : 'hover:bg-muted'}`}
          >
            <span className="block text-xs text-muted-foreground sm:text-sm">{t.label}</span>
            <span className={`mt-0.5 block font-mono text-xl font-medium tabular-nums sm:text-2xl ${t.tone}`}>{t.value}</span>
          </button>
        ))}
        <div className="rounded-xl border bg-card px-3 py-2.5 sm:px-4 sm:py-3">
          <span className="block text-xs text-muted-foreground sm:text-sm">Nilai stok</span>
          <span className="mt-0.5 block font-mono text-base font-medium tabular-nums sm:text-2xl">{rupiah(Math.round(value))}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau lokasi bahan" aria-label="Cari bahan" className="h-11 pl-9 text-base" />
        </div>
        <select aria-label="Urutkan" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-11 rounded-lg border border-input bg-card px-3 text-sm">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <Button variant="outline" className="h-11 shrink-0 px-3" onClick={onNew}>
          <Plus /> Bahan baru
        </Button>
      </div>

      {/* Lokasi/rak: dengan ratusan bahan, saring per rak jauh lebih cepat dari menggulir */}
      {locations.length > 1 && (
        <div className="-mx-3 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:px-0">
          <div className="flex w-max gap-1.5" role="group" aria-label="Saring lokasi">
            {[null, ...locations].map((l) => {
              const n = l ? pool.filter((i) => locationOf(i) === l).length : pool.length
              return (
                <button key={l ?? 'all'} type="button" aria-pressed={loc === l} onClick={() => setLoc(l)} className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors ${loc === l ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-muted'}`}>
                  {l && <MapPin className="size-3.5" aria-hidden />}
                  {l ?? 'Semua lokasi'} <span className="font-mono text-xs opacity-70">{n.toLocaleString('id-ID')}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground">
          {filter === 'archived' ? 'Arsip: ' : ''}
          <span className="font-mono tabular-nums text-foreground">{shown.length.toLocaleString('id-ID')}</span> bahan
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="ghost" className="h-9 px-2.5 text-sm" aria-pressed={filter === 'archived'} onClick={() => setFilter(filter === 'archived' ? 'all' : 'archived')}>
            <Archive className="size-4" aria-hidden /> {filter === 'archived' ? 'Kembali ke stok' : `Arsip (${archived.length})`}
          </Button>
          <Button variant="ghost" className="h-9 px-2.5 text-sm" onClick={() => (selecting ? exitSelect() : setSelecting(true))}>
            {selecting ? <X className="size-4" aria-hidden /> : <CheckSquare className="size-4" aria-hidden />} {selecting ? 'Batal pilih' : 'Pilih banyak'}
          </Button>
          <Button variant="ghost" className="h-9 px-2.5 text-sm" disabled={!shown.length} onClick={() => void exportExcel()}>
            <Download className="size-4" aria-hidden /> Unduh Excel
          </Button>
        </div>
      </div>

      <ul className="divide-y overflow-hidden rounded-xl border bg-card lg:grid lg:grid-cols-2 lg:gap-3 lg:divide-y-0 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent">
        {rows.map((i) => {
          const lv = LEVEL[levelOf(i)]
          const n = codeCount.get(i.id) ?? 0
          const on = picked.has(i.id)
          return (
            <li key={i.id} className={`space-y-2.5 px-3 py-3 lg:space-y-3 lg:rounded-xl lg:border lg:bg-card lg:p-4 ${on ? 'bg-primary/5 lg:border-primary' : ''}`}>
              <div className="flex items-start gap-3">
                {selecting && (
                  <button type="button" aria-label={`${on ? 'Batal pilih' : 'Pilih'} ${i.name}`} aria-pressed={on} onClick={() => toggle(i.id)} className="-m-1 grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted">
                    {on ? <CheckSquare className="size-5 text-primary" /> : <Square className="size-5" />}
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium sm:text-base">
                    <span className="truncate">{i.name}</span>
                    {i.is_active ? <span className={`rounded-md px-1.5 py-0.5 text-xs font-normal ${lv.pill}`}>{lv.label}</span> : <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-normal text-muted-foreground">Arsip</span>}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                    {i.location && <><MapPin className="mr-0.5 inline size-3" aria-hidden />{i.location} · </>}
                    Minimum {fmtQty(i.min_stock)} {i.unit} · {rupiah(i.cost)}/{i.unit}
                    {n > 0 && (
                      <span className="ml-1 inline-flex items-center gap-1">
                        · <BarcodeIcon className="size-3.5" aria-hidden /> {n} barcode
                      </span>
                    )}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block font-mono text-lg font-medium leading-tight tabular-nums sm:text-2xl">{fmtQty(i.stock)}</span>
                  <span className="block text-xs text-muted-foreground sm:text-sm">{i.unit}</span>
                </p>
              </div>
              {!selecting && (
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {i.is_active ? (
                    <>
                      <Button variant="outline" className="h-9 gap-1 px-2 text-xs sm:h-11 sm:text-sm [&_svg]:size-3.5 sm:[&_svg]:size-4" aria-label={`Barang masuk ${i.name}`} onClick={() => onBuy(i.id)}><PackagePlus /> Masuk</Button>
                      <Button variant="outline" className="h-9 gap-1 px-2 text-xs sm:h-11 sm:text-sm [&_svg]:size-3.5 sm:[&_svg]:size-4" aria-label={`Catat terbuang ${i.name}`} disabled={i.stock <= 0} onClick={() => onWaste(i)}><PackageMinus /> Terbuang</Button>
                    </>
                  ) : (
                    <span className="col-span-2 self-center text-xs text-muted-foreground">Tidak muncul di stok dan hitung stok</span>
                  )}
                  <Button variant="outline" className="h-9 gap-1 px-2 text-xs sm:h-11 sm:text-sm [&_svg]:size-3.5 sm:[&_svg]:size-4" aria-label={`Ubah ${i.name}`} onClick={() => onEdit(i)}><Pencil /> Ubah</Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!loaded && <RowsSkeleton rows={6} />}
      {loaded && shown.length === 0 && (
        <EmptyState
          title={filter === 'archived' ? 'Arsip kosong' : active.length === 0 ? 'Belum ada bahan' : 'Tidak ada bahan yang cocok'}
          hint={filter === 'archived' ? 'Bahan yang diarsipkan dari menu Ubah muncul di sini dan bisa dipulihkan.' : active.length === 0 ? 'Tambahkan bahan satu per satu lewat “Bahan baru”, atau sekaligus lewat “Import Excel”.' : 'Coba kata lain, pilih lokasi lain, atau “Semua bahan”.'}
        />
      )}
      <LoadMore shown={rows.length} total={shown.length} pageSize={STEP} onMore={() => setLimit((n) => n + STEP)} noun="bahan" />

      {/* Aksi untuk bahan terpilih: menempel di bawah layar */}
      {selecting && (
        <div className="sticky bottom-(--bottom-nav) z-10 -mx-1 space-y-2 rounded-xl border bg-background p-3 shadow-sm md:bottom-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              <span className="font-mono tabular-nums">{picked.size}</span> dipilih
              <button type="button" className="ml-2 text-primary hover:underline" onClick={() => setPicked(new Set(shown.map((i) => i.id)))}>Pilih semua yang tampil ({shown.length.toLocaleString('id-ID')})</button>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="h-10" disabled={!picked.size || busy} onClick={() => setMoveTo(moveTo === null ? '' : null)}>
                <MapPin className="size-4" aria-hidden /> Pindah lokasi
              </Button>
              {filter === 'archived' ? (
                <Button className="h-10" disabled={!picked.size || busy} onClick={() => void bulkUpdate({ is_active: true }, `${picked.size} bahan dipulihkan`)}>
                  <ArchiveRestore className="size-4" aria-hidden /> Pulihkan
                </Button>
              ) : (
                <Button variant="destructive" className="h-10" disabled={!picked.size || busy} onClick={() => void bulkUpdate({ is_active: false }, `${picked.size} bahan diarsipkan`)}>
                  <Archive className="size-4" aria-hidden /> Arsipkan
                </Button>
              )}
            </div>
          </div>
          {moveTo !== null && (
            <div className="flex gap-2">
              <Input list="bulk-loc-list" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} placeholder="Nama lokasi, mis. Gudang" maxLength={40} className="h-10 flex-1 text-base" autoFocus />
              <datalist id="bulk-loc-list">{locationsOf(items).filter((l) => l !== NO_LOCATION).map((l) => <option key={l} value={l} />)}</datalist>
              <Button className="h-10" disabled={busy} onClick={() => void bulkUpdate({ location: moveTo.trim().slice(0, 40) }, moveTo.trim() ? `${picked.size} bahan dipindah ke ${moveTo.trim()}` : `Lokasi ${picked.size} bahan dikosongkan`)}>
                Simpan
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
