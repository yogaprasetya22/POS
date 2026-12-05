import { ClipboardCheck, Download, FileUp, MapPin, Printer, RotateCcw, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ErrorAlert } from '@shared/components/error-alert'
import { LoadMore } from '@shared/components/pagination'
import { Panel } from '@shared/components/panel'
import { Button } from '@shared/components/ui/button'
import { Input } from '@shared/components/ui/input'
import { rpc } from '@shared/lib/api'
import { rupiah } from '@shared/lib/utils'
import { downloadXlsx, todayStamp } from '@shared/lib/xlsx-export'
import { BarcodeField, UnknownBarcode } from './barcode'
import { fmtQty, locationOf, locationsOf, onlyNum, packQty, type Barcode, type Ingredient } from './data'

/** Hitungan per bahan. Bahan bersatuan beli diisi "kemasan + sisa" (mis. 2 karung + 3.500 gram). */
type Entry = { packs: string; rest: string }
type Draft = { at: string; counts: Record<string, Entry> }

const draftKey = (storeId: string) => `rasco-so-draft:${storeId}`
const readDraft = (storeId: string): Draft | null => {
  try {
    const raw = localStorage.getItem(draftKey(storeId))
    return raw ? (JSON.parse(raw) as Draft) : null
  } catch {
    return null
  }
}

/** Jumlah dalam satuan pakai; null bila belum diisi. */
const totalOf = (i: Ingredient, e: Entry | undefined) => {
  if (!e || (e.packs === '' && e.rest === '')) return null
  const p = Number(e.packs) || 0
  const r = Number(e.rest) || 0
  return Math.round((i.purchase_unit ? p * i.purchase_factor + r : r) * 1000) / 1000
}

/**
 * Tab Stock Opname ("hitung stok di rak"). Hanya bahan yang diisi yang dihitung.
 * Angka catatan sengaja tidak ditampilkan saat menghitung (mencegah menyalin angka); baru muncul di pratinjau.
 * Untuk ratusan/ribuan bahan: saring per lokasi, tampil bertahap, draf tersimpan otomatis di perangkat,
 * dan bisa lewat kertas: cetak lembar hitung atau unduh/unggah lembar Excel.
 */
export function StockOpname({ items, barcodes, storeId, storeName = 'Toko', onDone, onNeedNewIngredient }: { items: Ingredient[]; barcodes: Barcode[]; storeId: string; storeName?: string; onDone: () => void; onNeedNewIngredient: (code: string) => void }) {
  const active = useMemo(() => items.filter((i) => i.is_active), [items])
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const locations = useMemo(() => locationsOf(active), [active])
  const initialDraft = useRef(readDraft(storeId))
  const [counts, setCounts] = useState<Record<string, Entry>>(() => initialDraft.current?.counts ?? {})
  const [restored, setRestored] = useState(() => Boolean(initialDraft.current && Object.keys(initialDraft.current.counts).length))
  const [q, setQ] = useState('')
  const [loc, setLoc] = useState<string | null>(null)
  const [onlyUncounted, setOnlyUncounted] = useState(false)
  const [preview, setPreview] = useState(false)
  const [unknown, setUnknown] = useState<string | null>(null)
  const [codes, setCodes] = useState(barcodes)
  const [flash, setFlash] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // Draf otomatis: SO ratusan bahan aman walau HP terkunci, aplikasi ditutup, atau halaman ter-refresh
  useEffect(() => {
    try {
      if (Object.keys(counts).length) localStorage.setItem(draftKey(storeId), JSON.stringify({ at: new Date().toISOString(), counts } satisfies Draft))
      else localStorage.removeItem(draftKey(storeId))
    } catch {
      /* penyimpanan perangkat penuh/tidak tersedia */
    }
  }, [counts, storeId])

  const term = q.trim().toLowerCase()
  const filledIds = useMemo(() => Object.keys(counts).filter((id) => byId.has(id) && totalOf(byId.get(id)!, counts[id]) !== null), [counts, byId])
  const filledSet = useMemo(() => new Set(filledIds), [filledIds])
  const inLoc = useMemo(() => active.filter((i) => !loc || locationOf(i) === loc), [active, loc])
  const shown = useMemo(
    () => inLoc.filter((i) => (!term || i.name.toLowerCase().includes(term)) && (!onlyUncounted || !filledSet.has(i.id))).sort((a, b) => locationOf(a).localeCompare(locationOf(b), 'id') || a.name.localeCompare(b.name, 'id')),
    [inLoc, term, onlyUncounted, filledSet],
  )
  const STEP = 40
  const [limit, setLimit] = useState(STEP)
  useEffect(() => setLimit(STEP), [term, loc, onlyUncounted])
  const rows = shown.slice(0, limit)
  const doneInLoc = inLoc.filter((i) => filledSet.has(i.id)).length

  const setEntry = (id: string, patch: Partial<Entry>) => setCounts((c) => ({ ...c, [id]: { ...(c[id] ?? { packs: '', rest: '' }), ...patch } }))
  const bump = (id: string) => {
    const i = byId.get(id)
    if (!i) return
    setCounts((c) => {
      const e = c[id] ?? { packs: '', rest: '' }
      return i.purchase_unit ? { ...c, [id]: { ...e, packs: String((Number(e.packs) || 0) + 1) } } : { ...c, [id]: { ...e, rest: String((Number(e.rest) || 0) + packQty(i)) } }
    })
    setFlash(id)
    setTimeout(() => setFlash(''), 900)
    navigator.vibrate?.(40)
    document.getElementById(`op-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  const onScan = (code: string) => {
    const hit = codes.find((b) => b.code === code)
    if (hit) {
      const i = byId.get(hit.ingredient_id)
      // bahan yang di-scan harus terlihat: buka lokasinya
      if (i && loc && locationOf(i) !== loc) setLoc(locationOf(i))
      bump(hit.ingredient_id)
    } else setUnknown(code)
  }

  /** Bahan yang akan masuk lembar hitung: mengikuti saringan lokasi yang sedang dipilih. */
  const sheetItems = () => inLoc.slice().sort((a, b) => locationOf(a).localeCompare(locationOf(b), 'id') || a.name.localeCompare(b.name, 'id'))

  const printSheet = () => {
    const list = sheetItems()
    const w = window.open('', '_blank')
    if (!w) return toast.error('Jendela cetak diblokir browser', { description: 'Izinkan pop-up untuk halaman ini, lalu coba lagi.' })
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
    let lastLoc = ''
    const body = list
      .map((i, k) => {
        const head = locationOf(i) !== lastLoc ? `<tr class="loc"><td colspan="5">${esc(locationOf(i))}</td></tr>` : ''
        lastLoc = locationOf(i)
        const unit = i.purchase_unit ? `${esc(i.purchase_unit)} + ${esc(i.unit)}<div class="hint">1 ${esc(i.purchase_unit)} = ${fmtQty(i.purchase_factor)} ${esc(i.unit)}</div>` : esc(i.unit)
        return `${head}<tr><td class="n">${k + 1}</td><td>${esc(i.name)}</td><td>${unit}</td><td class="box"></td><td class="box small"></td></tr>`
      })
      .join('')
    w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Lembar hitung stok · ${esc(storeName)}</title><style>
      @page{size:A4;margin:12mm} body{font:11px/1.4 system-ui,sans-serif;color:#1c1a17}
      h1{font-size:16px;margin:0} .meta{display:flex;gap:24px;margin:6px 0 10px;color:#555}
      .meta span{border-bottom:1px solid #999;min-width:140px;display:inline-block}
      table{width:100%;border-collapse:collapse} th,td{border:1px solid #bbb;padding:5px 6px;text-align:left;vertical-align:top}
      th{background:#f2f0ec;font-weight:600} td.n{width:28px;color:#777;text-align:right} td.box{width:110px} td.box.small{width:70px}
      tr.loc td{background:#faf9f7;font-weight:600;border-top:2px solid #888} .hint{color:#777;font-size:10px}
      thead{display:table-header-group} tr{break-inside:avoid} .foot{margin-top:14px;display:flex;justify-content:space-between;color:#555}
    </style></head><body>
      <h1>Lembar hitung stok · ${esc(storeName)}</h1>
      <div class="meta">Lokasi: <b>${esc(loc ?? 'Semua lokasi')}</b> · ${list.length} bahan &nbsp; Tanggal: <span></span> Penghitung: <span></span></div>
      <table><thead><tr><th>#</th><th>Bahan</th><th>Satuan</th><th>Jumlah di rak</th><th>Paraf</th></tr></thead><tbody>${body}</tbody></table>
      <div class="foot"><div>Hitung semua yang benar-benar ada. Kosongkan bila tidak dihitung.</div><div>Diperiksa: ____________</div></div>
      <script>window.onload=()=>{window.print()}</script></body></html>`)
    w.document.close()
  }

  const downloadSheet = async () => {
    const list = sheetItems()
    await downloadXlsx(`lembar-hitung-${todayStamp()}${loc ? '-' + loc.toLowerCase().replace(/\s+/g, '-') : ''}`, [{
      name: 'Hitung stok',
      title: `Lembar hitung stok · ${storeName}`,
      subtitle: `Lokasi: ${loc ?? 'Semua lokasi'} · Isi kolom "Kemasan" dan/atau "Jumlah". Jangan ubah kolom Kode. Unggah kembali lewat "Unggah hasil hitung".`,
      columns: [{ header: 'Kode', width: 12 }, { header: 'Bahan' }, { header: 'Lokasi' }, { header: 'Satuan beli' }, { header: 'Kemasan', kind: 'qty', width: 12 }, { header: 'Satuan' }, { header: 'Jumlah', kind: 'qty', width: 12 }],
      rows: list.map((i) => [i.id, i.name, i.location, i.purchase_unit ? `${i.purchase_unit} (1 = ${fmtQty(i.purchase_factor)} ${i.unit})` : '', '', i.unit, '']),
    }])
  }

  /** Hasil hitung dari Excel/kertas yang sudah diketik → diisikan ke daftar, lalu dicek di pratinjau seperti biasa. */
  const uploadSheet = async (file: File) => {
    try {
      const ExcelJS = (await import('exceljs')).default
      const wb = new ExcelJS.Workbook()
      await wb.xlsx.load(await file.arrayBuffer())
      const ws = wb.worksheets[0]
      let header = 0
      ws.eachRow((row, r) => {
        if (!header && String(row.getCell(1).value ?? '').trim() === 'Kode') header = r
      })
      if (!header) throw new Error('Kolom "Kode" tidak ditemukan. Pakai lembar dari tombol "Unduh lembar Excel".')
      const byName = new Map(active.map((i) => [i.name.trim().toLowerCase(), i]))
      const next: Record<string, Entry> = {}
      let unknownRows = 0
      ws.eachRow((row, r) => {
        if (r <= header) return
        const cell = (c: number) => {
          const v = row.getCell(c).value
          return v === null || v === undefined ? '' : String(typeof v === 'object' && 'result' in v ? v.result : v).trim()
        }
        const packs = onlyNum(cell(5))
        const rest = onlyNum(cell(7))
        if (packs === '' && rest === '') return
        const i = byId.get(cell(1)) ?? byName.get(cell(2).toLowerCase())
        if (!i || !i.is_active) return void unknownRows++
        next[i.id] = { packs: i.purchase_unit ? packs : '', rest: i.purchase_unit ? rest : String((Number(packs) || 0) * packQty(i) + (Number(rest) || 0)) }
      })
      const n = Object.keys(next).length
      if (!n) return toast.error('Tidak ada angka hitungan di file ini', { description: 'Isi kolom Kemasan atau Jumlah, lalu unggah lagi.' })
      setCounts((c) => ({ ...c, ...next }))
      toast.success(`${n} bahan terisi dari file`, { description: unknownRows ? `${unknownRows} baris tidak dikenali (bahan dihapus/diarsip atau nama berubah).` : 'Periksa lalu tekan "Lihat hasil".' })
    } catch (e) {
      toast.error('File tidak bisa dibaca', { description: e instanceof Error ? e.message : 'Pastikan file .xlsx dari tombol "Unduh lembar Excel".' })
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4">
        <p className="text-base font-medium sm:text-lg">Hitung stok di rak</p>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Isi jumlah yang benar-benar ada. Bahan yang dikosongkan tidak diubah. Scan barcode kemasan = tambah 1 kemasan. Hitungan tersimpan otomatis di perangkat ini.
        </p>
        <div className="mt-3">
          <BarcodeField onCode={onScan} />
        </div>
        {/* Cara kertas: cetak, hitung keliling rak, lalu ketik atau unggah */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <Button variant="outline" className="h-10 justify-start" onClick={printSheet}>
            <Printer className="size-4" aria-hidden /> Cetak lembar hitung{loc ? ` · ${loc}` : ''}
          </Button>
          <Button variant="outline" className="h-10 justify-start" onClick={() => void downloadSheet()}>
            <Download className="size-4" aria-hidden /> Unduh lembar Excel
          </Button>
          <Button variant="outline" className="h-10 justify-start" onClick={() => fileRef.current?.click()}>
            <FileUp className="size-4" aria-hidden /> Unggah hasil hitung
          </Button>
          <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadSheet(f); e.target.value = '' }} />
        </div>
      </div>

      {restored && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-2 text-sm">
          <span>Melanjutkan hitungan tersimpan ({filledIds.length} bahan{initialDraft.current?.at ? `, ${new Date(initialDraft.current.at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}).</span>
          <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => { setCounts({}); setRestored(false) }}>Mulai dari awal</button>
        </div>
      )}

      {locations.length > 1 && (
        <div className="-mx-3 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:px-0">
          <div className="flex w-max gap-1.5" role="group" aria-label="Hitung per lokasi">
            {[null, ...locations].map((l) => {
              const list = l ? active.filter((i) => locationOf(i) === l) : active
              const done = list.filter((i) => filledSet.has(i.id)).length
              return (
                <button key={l ?? 'all'} type="button" aria-pressed={loc === l} onClick={() => setLoc(l)} className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors ${loc === l ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-muted'}`}>
                  {l && <MapPin className="size-3.5" aria-hidden />}
                  {l ?? 'Semua lokasi'} <span className="font-mono text-xs opacity-70">{done}/{list.length}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari bahan" aria-label="Cari bahan untuk dihitung" className="h-11 pl-9 text-base" />
        </div>
        <Button variant="outline" className="h-11 px-3" aria-pressed={onlyUncounted} onClick={() => setOnlyUncounted((v) => !v)}>
          {onlyUncounted ? 'Tampilkan semua' : 'Belum dihitung saja'}
        </Button>
        {filledIds.length > 0 && (
          <Button variant="ghost" className="h-11 px-3 text-muted-foreground" onClick={() => { setCounts({}); setRestored(false) }}>
            <RotateCcw className="size-4" /> Kosongkan
          </Button>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        {loc ?? 'Semua lokasi'}: <span className="font-mono tabular-nums text-foreground">{doneInLoc}</span> dari {inLoc.length.toLocaleString('id-ID')} bahan sudah dihitung
      </p>

      <ul className="grid gap-2 md:grid-cols-2">
        {rows.map((i) => {
          const e = counts[i.id]
          const total = totalOf(i, e)
          return (
            <li key={i.id} id={`op-${i.id}`} className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-card px-3 py-2 transition-colors ${flash === i.id ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10' : total !== null ? 'border-primary/50' : ''}`}>
              <div className="min-w-0 flex-1 basis-32">
                <label htmlFor={`opi-${i.id}`} className="block truncate text-sm font-medium sm:text-base">{i.name}</label>
                {!loc && i.location && <p className="truncate text-xs text-muted-foreground">{i.location}</p>}
              </div>
              {i.purchase_unit ? (
                <div className="flex items-center gap-1.5">
                  <Input aria-label={`${i.name}: jumlah ${i.purchase_unit}`} inputMode="decimal" value={e?.packs ?? ''} onChange={(ev) => setEntry(i.id, { packs: onlyNum(ev.target.value) })} placeholder="–" className="h-11 w-16 text-right text-base tabular-nums" />
                  <span className="w-12 truncate text-xs text-muted-foreground">{i.purchase_unit}</span>
                  <span className="text-xs text-muted-foreground">+</span>
                  <Input id={`opi-${i.id}`} aria-label={`${i.name}: sisa ${i.unit}`} inputMode="decimal" value={e?.rest ?? ''} onChange={(ev) => setEntry(i.id, { rest: onlyNum(ev.target.value) })} placeholder="sisa" className="h-11 w-20 text-right text-base tabular-nums" />
                  <span className="w-10 text-xs text-muted-foreground">{i.unit}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Input id={`opi-${i.id}`} inputMode="decimal" value={e?.rest ?? ''} onChange={(ev) => setEntry(i.id, { rest: onlyNum(ev.target.value) })} placeholder="jumlah di rak" className="h-11 w-32 text-right text-base tabular-nums" />
                  <span className="w-12 text-xs text-muted-foreground">{i.unit}</span>
                </div>
              )}
              {i.purchase_unit && total !== null && <p className="w-full text-right text-xs text-muted-foreground">= {fmtQty(total)} {i.unit}</p>}
            </li>
          )
        })}
      </ul>
      <LoadMore shown={rows.length} total={shown.length} pageSize={STEP} onMore={() => setLimit((n) => n + STEP)} noun="bahan" />

      <div className="sticky bottom-(--bottom-nav) z-10 -mx-1 flex items-center justify-between gap-3 rounded-xl border bg-background p-3 md:bottom-3">
        <p className="text-sm sm:text-base">
          <span className="font-mono tabular-nums">{filledIds.length}</span> bahan dihitung
        </p>
        <Button className="h-11 px-4 sm:px-6" disabled={filledIds.length === 0} onClick={() => setPreview(true)}>
          <ClipboardCheck /> Lihat hasil
        </Button>
      </div>

      {preview && (
        <OpnamePreview
          storeName={storeName}
          rows={filledIds.map((id) => ({ item: byId.get(id)!, counted: totalOf(byId.get(id)!, counts[id]) ?? 0 }))}
          onClose={() => setPreview(false)}
          onSaved={() => {
            setPreview(false)
            setCounts({})
            setRestored(false)
            onDone()
          }}
        />
      )}
      {unknown && (
        <UnknownBarcode
          code={unknown}
          items={items}
          storeId={storeId}
          onClose={() => setUnknown(null)}
          onLinked={(id) => {
            setCodes((c) => [...c, { code: unknown, ingredient_id: id }])
            setUnknown(null)
            bump(id)
          }}
          onCreateNew={() => {
            const c = unknown
            setUnknown(null)
            onNeedNewIngredient(c)
          }}
        />
      )}
    </div>
  )
}

/** Pratinjau: baru di sini angka catatan, selisih, dan nilai rupiahnya terlihat. Hasil bisa diunduh untuk arsip. */
function OpnamePreview({ rows, storeName, onClose, onSaved }: { rows: { item: Ingredient; counted: number }[]; storeName: string; onClose: () => void; onSaved: () => void }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [onlyDiff, setOnlyDiff] = useState(rows.length > 30)
  const lines = rows.map((r) => ({ ...r, delta: r.counted - r.item.stock, value: (r.counted - r.item.stock) * r.item.cost }))
  const changed = lines.filter((l) => l.delta !== 0)
  const total = changed.reduce((n, l) => n + l.value, 0)
  const list = (onlyDiff ? changed : lines).slice().sort((a, b) => Math.abs(b.value) - Math.abs(a.value))

  const save = async () => {
    setBusy(true)
    setError('')
    const { error: err } = await rpc('stock_count', { p_items: rows.map((r) => ({ ingredient_id: r.item.id, counted: r.counted })), p_note: note.trim() })
    setBusy(false)
    if (err) return setError(err.message)
    toast.success(changed.length === 0 ? `Stock opname tersimpan · ${rows.length} bahan, semuanya cocok` : `Stock opname tersimpan · ${changed.length} bahan disesuaikan`)
    onSaved()
  }

  const download = () =>
    void downloadXlsx(`hasil-stock-opname-${todayStamp()}`, [{
      name: 'Hasil SO',
      title: `Hasil stock opname · ${storeName}`,
      subtitle: `${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} · ${rows.length} bahan dihitung, ${changed.length} berbeda · total selisih ${total < 0 ? '-' : ''}${rupiah(Math.abs(Math.round(total)))}${note.trim() ? ` · ${note.trim()}` : ''}`,
      columns: [{ header: 'Bahan' }, { header: 'Lokasi' }, { header: 'Satuan' }, { header: 'Catatan sistem', kind: 'qty' }, { header: 'Dihitung', kind: 'qty' }, { header: 'Selisih', kind: 'qty' }, { header: 'Harga per satuan', kind: 'rupiah' }, { header: 'Nilai selisih', kind: 'rupiah' }],
      rows: lines.map((l) => [l.item.name, l.item.location, l.item.unit, l.item.stock, l.counted, l.delta, l.item.cost, Math.round(l.value)]),
    }])

  return (
    <Panel
      onClose={onClose}
      title="Hasil stock opname"
      description={changed.length === 0 ? `${rows.length} bahan dihitung, semuanya cocok dengan catatan.` : `${rows.length} bahan dihitung, ${changed.length} berbeda dari catatan.`}
      maxWidth="sm:max-w-2xl"
      footer={
        <div className="flex w-full flex-col gap-2">
          <ErrorAlert message={error} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-11" onClick={onClose}>Hitung lagi</Button>
            <Button className="h-11" disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan hasil'}</Button>
          </div>
        </div>
      }
    >
      {changed.length > 0 && (
        <p className={`rounded-lg px-4 py-3 text-base font-medium ${total < 0 ? 'bg-red-50 text-red-900 dark:bg-red-500/10 dark:text-red-200' : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200'}`}>
          Total selisih: {total < 0 ? 'kurang' : 'lebih'} {rupiah(Math.abs(Math.round(total)))}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="text-sm text-primary hover:underline" onClick={() => setOnlyDiff((v) => !v)}>
          {onlyDiff ? `Tampilkan semua ${rows.length} bahan` : `Hanya yang berbeda (${changed.length})`}
        </button>
        <Button variant="ghost" className="h-9 px-2.5 text-sm" onClick={download}>
          <Download className="size-4" aria-hidden /> Unduh hasil Excel
        </Button>
      </div>
      <ul className="divide-y rounded-xl border">
        {list.map((l) => (
          <li key={l.item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-3 py-2.5">
            <span className="truncate text-sm font-medium sm:text-base">{l.item.name}</span>
            <span className={`text-right font-mono text-sm tabular-nums sm:text-base ${l.delta < 0 ? 'text-red-700 dark:text-red-400' : l.delta > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'}`}>
              {l.delta === 0 ? 'Cocok' : `${l.delta > 0 ? '+' : '−'}${fmtQty(Math.abs(l.delta))} ${l.item.unit}`}
            </span>
            <span className="text-xs text-muted-foreground sm:text-sm">
              Catatan {fmtQty(l.item.stock)} → dihitung {fmtQty(l.counted)} {l.item.unit}
            </span>
            <span className="text-right font-mono text-xs text-muted-foreground tabular-nums sm:text-sm">{l.delta !== 0 && rupiah(Math.round(l.value))}</span>
          </li>
        ))}
      </ul>
      <label className="block space-y-1">
        <span className="block text-sm font-medium">Catatan <span className="font-normal text-muted-foreground">(boleh dikosongkan)</span></span>
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="contoh: opname akhir bulan, rak dapur" maxLength={100} className="h-11 text-base" />
      </label>
    </Panel>
  )
}
