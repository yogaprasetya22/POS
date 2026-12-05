import { Archive, ArchiveRestore, ChevronDown, Minus, Plus, Trash2, X } from 'lucide-react'
import { IngredientPicker } from './ingredient-picker'
import { useState } from 'react'
import { toast } from 'sonner'
import { CurrencyInput } from '@shared/components/currency-input'
import { ErrorAlert } from '@shared/components/error-alert'
import { Panel } from '@shared/components/panel'
import { Button } from '@shared/components/ui/button'
import { Input } from '@shared/components/ui/input'
import { rpc } from '@shared/lib/api'
import { supabase } from '@shared/lib/supabase'
import { rupiah } from '@shared/lib/utils'
import { BarcodeField, UnknownBarcode } from './barcode'
import { LEVEL, buyUnit, costInputDecimals, fmtQty, levelOf, onlyNum, quickStockSteps, stepStock, type Barcode, type Ingredient } from './data'

type Line = { key: number; ingredient: string; qty: string; price: string }
let seq = 0
const newLine = (ingredient = '', qty = ''): Line => ({ key: ++seq, ingredient, qty, price: '' })

/**
 * Barang masuk: satu kali belanja bisa berisi beberapa bahan. Scan barcode = tambah 1 satuan beli.
 * Stok bertambah, harga beli dirata-rata, dan bila dibayar dari laci kasir dicatat sebagai kas keluar.
 */
export function PurchasePanel({
  items,
  barcodes,
  storeId,
  initial,
  onClose,
  onDone,
  onNeedNewIngredient,
}: {
  items: Ingredient[]
  barcodes: Barcode[]
  storeId: string
  initial?: string
  onClose: () => void
  onDone: () => void
  onNeedNewIngredient: (barcode: string) => void
}) {
  const active = items.filter((i) => i.is_active)
  const byId = new Map(items.map((i) => [i.id, i]))
  const [supplier, setSupplier] = useState('')
  const [lines, setLines] = useState<Line[]>([newLine(initial)])
  const [from, setFrom] = useState<'CASH_DRAWER' | 'OTHER'>('OTHER')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [unknown, setUnknown] = useState<string | null>(null)
  const [codes, setCodes] = useState(barcodes)

  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const addOne = (ingredientId: string) =>
    setLines((ls) => {
      const hit = ls.find((l) => l.ingredient === ingredientId)
      if (hit) return ls.map((l) => (l === hit ? { ...l, qty: String((Number(l.qty) || 0) + 1) } : l))
      const empty = ls.find((l) => !l.ingredient)
      if (empty) return ls.map((l) => (l === empty ? { ...l, ingredient: ingredientId, qty: '1' } : l))
      return [...ls, newLine(ingredientId, '1')]
    })
  const onScan = (code: string) => {
    const hit = codes.find((b) => b.code === code)
    if (!hit) return setUnknown(code)
    navigator.vibrate?.(40)
    addOne(hit.ingredient_id)
    toast(`+1 ${byId.get(hit.ingredient_id)?.name ?? ''}`, { duration: 1500 })
  }

  const filled = lines.filter((l) => l.ingredient && Number(l.qty) > 0)
  const total = filled.reduce((n, l) => n + Math.round(Number(l.qty) * (Number(l.price) || 0)), 0)

  const save = async () => {
    if (filled.length === 0) return setError('Pilih bahan dan isi jumlahnya dulu. Contoh: Gula pasir, 2 kg.')
    setBusy(true)
    setError('')
    const { data, error: err } = await rpc('receive_purchase', {
      p_supplier: supplier.trim(),
      p_items: filled.map((l) => ({ ingredient_id: l.ingredient, qty: Number(l.qty), unit_price: Math.round(Number(l.price) || 0) })),
      p_paid_from: from,
      p_note: '',
    })
    setBusy(false)
    if (err) return setError(err.message)
    const r = data as { total?: number; from_drawer?: boolean } | null
    toast.success(`Barang masuk tersimpan · ${filled.length} bahan · ${rupiah(r?.total ?? total)}${r?.from_drawer ? ' (dicatat sebagai kas keluar laci)' : ''}`)
    onDone()
  }

  const barcodeBox = <BarcodeField onCode={onScan} placeholder="Scan barcode kemasan (opsional)" />
  const itemsSection = (
    <div className="space-y-3">
      <p className="text-sm font-medium">Bahan yang dibeli</p>
      {lines.map((l) => {
        const ing = byId.get(l.ingredient)
        const unit = ing ? buyUnit(ing) : 'satuan'
        const q = Number(l.qty)
        return (
          <div key={l.key} className="space-y-2.5 rounded-xl border p-3">
            <div className="flex gap-2">
              <div className="min-w-0 flex-1"><IngredientPicker items={active} value={l.ingredient} onChange={(id) => set(l.key, { ingredient: id })} className="h-11" /></div>
              {lines.length > 1 && (
                <Button variant="ghost" className="h-11 px-3 text-destructive" aria-label="Hapus baris ini" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                  <Trash2 /> Hapus
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="block truncate text-sm font-medium">Jumlah ({unit})</span>
                <Input inputMode="decimal" value={l.qty} onChange={(e) => set(l.key, { qty: onlyNum(e.target.value) })} placeholder="contoh: 2" className="h-11 text-base" />
              </label>
              <label className="space-y-1">
                <span className="block truncate text-sm font-medium">Harga per {unit}</span>
                <CurrencyInput value={l.price} onValueChange={(raw) => set(l.key, { price: raw })} placeholder="contoh: 15.000" className="h-11 text-base" />
              </label>
            </div>
            {ing && q > 0 && (
              <p className="text-xs text-muted-foreground">
                Stok bertambah {fmtQty(q)} {unit}
                {ing.purchase_unit && ` = ${fmtQty(q * ing.purchase_factor)} ${ing.unit}`}
                {Number(l.price) > 0 && ` · subtotal ${rupiah(Math.round(q * Number(l.price)))}`}
              </p>
            )}
          </div>
        )
      })}
      <Button variant="outline" className="h-11 w-full border text-sm font-medium" onClick={() => setLines((ls) => [...ls, newLine()])}>
        <Plus /> Tambah bahan lain
      </Button>
    </div>
  )

  return (
    <Panel
      onClose={onClose}
      title="Barang masuk"
      description="Catat bahan yang baru dibeli. Stok langsung bertambah."
      maxWidth="sm:max-w-2xl"
      footer={
        <div className="flex w-full flex-col gap-2">
          <ErrorAlert message={error} />
          <Button size="lg" className="h-12 w-full text-base font-medium" disabled={busy || filled.length === 0} onClick={save}>
            {busy ? 'Menyimpan…' : `Simpan barang masuk${total > 0 ? ` · ${rupiah(total)}` : ''}`}
          </Button>
        </div>
      }
    >
      {/* Bila dibuka dari kartu bahan, langsung tampilkan input jumlah & harga di atas agar tidak perlu scroll */}
      {initial ? itemsSection : barcodeBox}

      {initial ? barcodeBox : itemsSection}

      <div className="space-y-1.5">
        <label htmlFor="pb-supplier" className="block text-sm font-medium">Beli dari <span className="font-normal text-muted-foreground">(opsional)</span></label>
        <Input id="pb-supplier" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="contoh: Pasar, Toko Makmur" maxLength={60} className="h-11 text-base" />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Dibayar pakai</legend>
        <div className="grid grid-cols-2 gap-2">
          {([['OTHER', 'Bukan dari laci', 'Uang pribadi / transfer'], ['CASH_DRAWER', 'Uang laci kasir', 'Dicatat sebagai kas keluar']] as const).map(([v, label, hint]) => (
            <button key={v} type="button" aria-pressed={from === v} onClick={() => setFrom(v)} className={`rounded-xl border p-3 text-left ${from === v ? 'border-primary bg-primary/5' : 'hover:bg-muted'}`}>
              <span className="block text-sm font-medium">{label}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {unknown && (
        <UnknownBarcode
          code={unknown}
          items={items}
          storeId={storeId}
          onClose={() => setUnknown(null)}
          onLinked={(id) => {
            setCodes((c) => [...c, { code: unknown, ingredient_id: id }])
            addOne(id)
            setUnknown(null)
          }}
          onCreateNew={() => {
            const code = unknown
            setUnknown(null)
            onNeedNewIngredient(code)
          }}
        />
      )}
    </Panel>
  )
}

/** Bahan terbuang (basi, tumpah, rusak): stok berkurang dan tercatat alasannya. */
export function WastePanel({ item, onClose, onDone }: { item: Ingredient; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const n = Number(qty)
  const tooMuch = n > Math.max(item.stock, 0)

  const save = async () => {
    setBusy(true)
    setError('')
    const { error: err } = await rpc('record_waste', { p_ingredient: item.id, p_qty: n, p_note: note.trim() })
    setBusy(false)
    if (err) return setError(err.message)
    toast.success(`${fmtQty(n)} ${item.unit} ${item.name} dicatat terbuang`)
    onDone()
  }

  return (
    <Panel
      onClose={onClose}
      title={`Catat terbuang · ${item.name}`}
      description={`Stok sekarang ${fmtQty(item.stock)} ${item.unit}`}
      footer={
        <div className="flex w-full flex-col gap-2">
          <ErrorAlert message={error} />
          <Button size="lg" variant="destructive" className="h-12 w-full text-base font-medium" disabled={busy || !(n > 0) || tooMuch} onClick={save}>
            {busy ? 'Menyimpan…' : 'Simpan bahan terbuang'}
          </Button>
        </div>
      }
    >
      <label className="block space-y-1">
        <span className="block text-base font-semibold">Jumlah terbuang ({item.unit})</span>
        <Input inputMode="decimal" value={qty} onChange={(e) => setQty(onlyNum(e.target.value))} placeholder="contoh: 200" className="h-12 text-base" aria-invalid={tooMuch} />
      </label>
      {tooMuch && <p className="text-base font-semibold text-destructive">Lebih banyak dari stok ({fmtQty(item.stock)} {item.unit}). Periksa lagi jumlahnya.</p>}
      <label className="block space-y-1">
        <span className="block text-base font-semibold">Kenapa? <span className="font-normal text-muted-foreground">(boleh dikosongkan)</span></span>
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="contoh: basi, tumpah, rusak" maxLength={100} className="h-12 text-base" />
      </label>
    </Panel>
  )
}

const UNITS = ['pcs', 'gram', 'ml'] as const

/**
 * Bahan baru / ubah bahan: nama, stok, harga beli, batas minimum, plus opsi grosir & barcode dalam accordion rapi.
 * Perubahan stok dicatat via RPC `stock_count` agar riwayat stok dan porsi menu tetap sinkron.
 */
export function IngredientPanel({
  item,
  storeId,
  barcodes,
  initialBarcode,
  locations = [],
  usedIn = 0,
  onClose,
  onDone,
}: {
  item: Ingredient | null
  storeId: string
  barcodes: Barcode[]
  initialBarcode?: string
  /** Lokasi yang sudah dipakai bahan lain (saran isian). */
  locations?: string[]
  /** Jumlah menu yang memakai bahan ini di resep. */
  usedIn?: number
  onClose: () => void
  onDone: () => void
}) {
  const [savedId, setSavedId] = useState<string | null>(item?.id ?? null)
  const [name, setName] = useState(item?.name ?? '')
  const [unit, setUnit] = useState(item?.unit ?? 'pcs')
  const [stock, setStock] = useState(item ? String(item.stock) : '')
  const [min, setMin] = useState(item ? String(item.min_stock) : '')
  const [cost, setCost] = useState(item ? String(item.cost) : '')
  const [pu, setPu] = useState(item?.purchase_unit ?? '')
  const [loc, setLoc] = useState(item?.location ?? '')
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [pf, setPf] = useState(item?.purchase_factor ? String(item.purchase_factor) : '1')
  const [codes, setCodes] = useState<string[]>(() => [...(item ? barcodes.filter((b) => b.ingredient_id === item.id).map((b) => b.code) : []), ...(initialBarcode ? [initialBarcode] : [])])
  const [showAdvanced, setShowAdvanced] = useState(Boolean(initialBarcode))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const activeUnit = item?.unit ?? unit
  const custom = !UNITS.includes(unit as (typeof UNITS)[number])
  const stockNum = Math.max(Number(stock) || 0, 0)
  const minNum = Math.max(Number(min) || 0, 0)
  const prevStock = item?.stock ?? 0
  const stockChanged = Math.abs(stockNum - prevStock) > 1e-6
  const liveLevel = LEVEL[levelOf({ id: '', name, unit: activeUnit, stock: stockNum, min_stock: minNum, cost: 0, is_active: true, location: '', purchase_unit: '', purchase_factor: 1 })]
  const advancedSummary = [pu.trim() ? `1 ${pu.trim()} = ${Number(pf) > 0 ? pf : 1} ${activeUnit}` : null, codes.length > 0 ? `${codes.length} barcode` : null].filter(Boolean).join(' · ')

  const save = async () => {
    if (!name.trim()) return setError('Nama bahan belum diisi. Contoh: Gula pasir.')
    if (!activeUnit.trim()) return setError('Satuan belum diisi. Pilih pcs, gram, atau ml.')
    setBusy(true)
    setError('')

    const purchaseUnit = pu.trim()
    const row = {
      name: name.trim(),
      unit: activeUnit.trim(),
      min_stock: minNum,
      cost: Math.max(Number(cost) || 0, 0),
      purchase_unit: purchaseUnit,
      purchase_factor: purchaseUnit && Number(pf) > 0 ? Number(pf) : 1,
      location: loc.trim().slice(0, 40),
    }

    const res = savedId
      ? await supabase.from('ingredients').update(row).eq('id', savedId).select('id').single()
      : await supabase.from('ingredients').insert({ ...row, store_id: storeId }).select('id').single()
    if (res.error || !res.data) {
      setBusy(false)
      return setError(res.error?.message ?? 'Bahan gagal disimpan')
    }

    const id = res.data.id as string
    setSavedId(id)

    const before = item ? barcodes.filter((b) => b.ingredient_id === item.id).map((b) => b.code) : []
    const removed = before.filter((c) => !codes.includes(c))
    const added = codes.filter((c) => !before.includes(c))
    if (removed.length) await supabase.from('ingredient_barcodes').delete().eq('store_id', storeId).in('code', removed)
    if (added.length) {
      const { error: e } = await supabase.from('ingredient_barcodes').insert(added.map((code) => ({ store_id: storeId, code, ingredient_id: id })))
      if (e) {
        setBusy(false)
        return setError(e.message.includes('duplicate') ? 'Salah satu barcode sudah dipakai bahan lain. Hapus barcode itu lalu simpan lagi.' : e.message)
      }
    }

    if (stockChanged) {
      const { error: stockErr } = await rpc('stock_count', {
        p_items: [{ ingredient_id: id, counted: stockNum }],
        p_note: item ? 'Penyesuaian di menu Ubah' : 'Stok awal',
      })
      if (stockErr) {
        setBusy(false)
        return setError(`Data bahan tersimpan, tetapi stok gagal diperbarui: ${stockErr.message}`)
      }
    }

    setBusy(false)
    toast.success(
      stockChanged
        ? `${row.name} tersimpan · stok ${fmtQty(stockNum)} ${row.unit}`
        : `${row.name} tersimpan`,
    )
    onDone()
  }

  // Arsip, bukan hapus: riwayat stok & laporan lama tetap utuh, dan bisa dipulihkan kapan saja
  const setArchived = async (archived: boolean) => {
    if (!item) return
    setBusy(true)
    setError('')
    const { error: e } = await supabase.from('ingredients').update({ is_active: !archived }).eq('id', item.id)
    setBusy(false)
    if (e) return setError(e.message)
    toast.success(archived ? `${item.name} diarsipkan` : `${item.name} dipulihkan`)
    onDone()
  }

  return (
    <Panel
      onClose={onClose}
      title={item ? `Ubah · ${item.name}` : 'Bahan baru'}
      description={item ? 'Atur stok, harga modal, dan detail bahan.' : 'Isi nama, stok awal, dan harga bahan.'}
      footer={
        <div className="flex w-full flex-col gap-2">
          <ErrorAlert message={error} />
          <Button size="lg" className="h-12 w-full text-base font-medium" disabled={busy} onClick={save}>
            {busy ? 'Menyimpan…' : 'Simpan bahan'}
          </Button>
          {item && item.is_active && !confirmArchive && (
            <Button variant="ghost" className="h-10 w-full text-sm text-muted-foreground" disabled={busy} onClick={() => setConfirmArchive(true)}>
              <Archive className="size-4" aria-hidden /> Arsipkan bahan ini
            </Button>
          )}
          {item && item.is_active && confirmArchive && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
              <p className="font-medium">Arsipkan {item.name}?</p>
              <p className="mt-1 text-muted-foreground">
                Bahan hilang dari daftar stok dan hitung stok, tapi riwayatnya tetap tersimpan dan bisa dipulihkan dari filter "Arsip".
                {usedIn > 0 && <> <strong className="text-foreground">Masih dipakai di resep {usedIn} menu</strong>: stoknya tidak lagi dipantau sampai dipulihkan.</>}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-10" onClick={() => setConfirmArchive(false)}>Batal</Button>
                <Button variant="destructive" className="h-10" disabled={busy} onClick={() => void setArchived(true)}>Ya, arsipkan</Button>
              </div>
            </div>
          )}
          {item && !item.is_active && (
            <Button variant="outline" className="h-11 w-full" disabled={busy} onClick={() => void setArchived(false)}>
              <ArchiveRestore className="size-4" aria-hidden /> Pulihkan dari arsip
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="ing-name" className="text-sm font-medium">Nama bahan</label>
          {item && (
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              Satuan: {item.unit}
            </span>
          )}
        </div>
        <Input id="ing-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="contoh: Rokok Aroma Bold / Gula pasir" maxLength={60} className="h-11 text-base" />
      </div>

      <div className="space-y-2">
        <label htmlFor="ing-loc" className="text-sm font-medium">
          Lokasi / rak <span className="font-normal text-muted-foreground">(boleh kosong)</span>
        </label>
        <Input id="ing-loc" list="ing-loc-list" value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="contoh: Gudang, Kulkas, Bar" maxLength={40} className="h-11 text-base" />
        <datalist id="ing-loc-list">{locations.map((l) => <option key={l} value={l} />)}</datalist>
        {locations.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {locations.slice(0, 8).map((l) => (
              <button key={l} type="button" onClick={() => setLoc(l)} className={`h-8 rounded-md border px-2.5 text-xs transition-colors ${loc === l ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}>{l}</button>
            ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground">Dipakai untuk mengelompokkan daftar stok dan lembar hitung stok per rak.</p>
      </div>

      {!item && (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Satuan pakai</legend>
          <div className="flex flex-wrap gap-2">
            {UNITS.map((u) => (
              <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)} className={`h-10 rounded-full border px-4 text-sm font-medium ${unit === u ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}>{u}</button>
            ))}
            <Input aria-label="Satuan lain" placeholder="lainnya…" value={custom ? unit : ''} onChange={(e) => setUnit(e.target.value)} maxLength={12} className="h-10 w-28 text-sm" />
          </div>
        </fieldset>
      )}

      <section className="space-y-2.5 rounded-xl border bg-muted/30 p-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="ing-stock" className="text-sm font-medium">
            {item ? 'Stok sekarang' : 'Stok awal'}
          </label>
          <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${liveLevel.pill}`}>{liveLevel.label}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0 bg-background"
            aria-label="Kurangi 1 stok"
            disabled={stockNum <= 0}
            onClick={() => setStock(stepStock(stock, -1))}
          >
            <Minus className="size-4" />
          </Button>
          <div className="relative flex-1">
            <Input
              id="ing-stock"
              aria-label={item ? 'Stok sekarang' : 'Stok awal'}
              inputMode="decimal"
              value={stock}
              onChange={(e) => setStock(onlyNum(e.target.value))}
              placeholder="0"
              className="h-11 bg-background pr-14 text-center font-mono text-lg font-semibold tabular-nums"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              {activeUnit || 'satuan'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0 bg-background"
            aria-label="Tambah 1 stok"
            onClick={() => setStock(stepStock(stock, 1))}
          >
            <Plus className="size-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {quickStockSteps(activeUnit).map((step) => (
              <Button
                key={step}
                type="button"
                variant="outline"
                size="sm"
                className="h-8 bg-background px-2.5 text-xs font-medium tabular-nums"
                onClick={() => setStock(stepStock(stock, step))}
              >
                +{step}
              </Button>
            ))}
          </div>
          {item && stockChanged && (
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {fmtQty(item.stock)} → {fmtQty(stockNum)} {item.unit}
            </span>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1.5">
          <span className="block truncate text-sm font-medium">Harga per {activeUnit || 'satuan'}</span>
          <CurrencyInput
            decimals={costInputDecimals(activeUnit, item?.cost)}
            value={cost}
            onValueChange={setCost}
            placeholder="contoh: 25.000"
            className="h-11 text-base"
          />
          <span className="block text-xs text-muted-foreground">Modal per {activeUnit || 'satuan'}</span>
        </label>
        <label className="space-y-1.5">
          <span className="block truncate text-sm font-medium">Batas minimum</span>
          <Input
            inputMode="decimal"
            value={min}
            onChange={(e) => setMin(onlyNum(e.target.value))}
            placeholder="contoh: 5"
            className="h-11 text-base"
          />
          <span className="block text-xs text-muted-foreground">Peringatan jika ≤ ini</span>
        </label>
      </div>

      <section className="overflow-hidden rounded-xl border">
        <button
          type="button"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-muted/50"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">Satuan beli & barcode</p>
            <p className="truncate text-xs text-muted-foreground">{advancedSummary || 'Opsional'}</p>
          </div>
          <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${showAdvanced ? 'rotate-180' : ''}`} aria-hidden />
        </button>

        {showAdvanced && (
          <div className="space-y-4 border-t p-3">
            <div className="space-y-2">
              <p className="text-sm font-medium">Satuan beli grosir <span className="font-normal text-muted-foreground">(opsional)</span></p>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="block text-xs text-muted-foreground">Nama kemasan beli</span>
                  <Input aria-label="Satuan beli" placeholder="mis. pack / kg" value={pu} onChange={(e) => setPu(e.target.value)} maxLength={12} className="h-10 text-sm" />
                </label>
                <label className="space-y-1">
                  <span className="block text-xs text-muted-foreground">Isi 1 kemasan ({activeUnit || 'satuan'})</span>
                  <Input aria-label={`Isi per satuan beli (${activeUnit})`} inputMode="decimal" placeholder="mis. 10" value={pf} onChange={(e) => setPf(onlyNum(e.target.value))} className="h-10 text-sm" />
                </label>
              </div>
              <p className="text-xs text-muted-foreground">Kosongkan bila dibeli langsung per {activeUnit || 'satuan'}.</p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Barcode kemasan <span className="font-normal text-muted-foreground">(opsional)</span></p>
              <BarcodeField onCode={(c) => setCodes((cs) => (cs.includes(c) ? cs : [...cs, c]))} placeholder="Scan atau ketik kode lalu Enter" />
              {codes.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {codes.map((c) => (
                    <li key={c} className="inline-flex items-center gap-1 rounded-full border bg-muted/40 py-1 pr-1 pl-3 font-mono text-xs">
                      {c}
                      <Button type="button" variant="ghost" size="icon-xs" aria-label={`Hapus barcode ${c}`} onClick={() => setCodes((cs) => cs.filter((x) => x !== c))}>
                        <X className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </Panel>
  )
}
