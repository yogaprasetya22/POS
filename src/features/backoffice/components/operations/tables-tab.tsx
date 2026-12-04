import { Check, Copy, Plus, Printer, QrCode, Trash2, Wifi } from 'lucide-react'
import { SkeletonContainer } from '@shared/components/ui/skeleton-container'
import { CardGridSkeleton } from '@shared/components/skeletons'
import { useCallback, useEffect, useState } from 'react'
import { z } from 'zod'
import { ConfirmButton } from '@shared/components/confirm-button'
import { ErrorAlert } from '@shared/components/error-alert'
import { Chip, PageHeader } from '@shared/components/page'
import { EmptyState } from '@shared/components/pagination'
import { Button } from '@shared/components/ui/button'
import { Input } from '@shared/components/ui/input'
import { Switch } from '@shared/components/ui/switch'
import { supabase } from '@shared/lib/supabase'
import type { Store } from '@shared/types/contracts'
import { printAcrylicTableSheet, type AcrylicSize, type AcrylicTheme } from './table-acrylic-print'

const APP_NAME = import.meta.env.VITE_APP_NAME || 'Rasco'
const ACRYLIC_SIZES: { key: AcrylicSize; label: string }[] = [
  { key: '10x5', label: '10 × 5 cm (6/hal)' },
  { key: 'a6', label: 'A6 9,1 × 13,2 cm (4/hal)' },
]
const ACRYLIC_THEMES: { key: AcrylicTheme; label: string; dot: string }[] = [
  { key: 'cream', label: 'Krem Rasco', dot: 'bg-[#FDFBF7] border-[#166534]' },
  { key: 'dark', label: 'Hitam Emas', dot: 'bg-[#181512] border-[#E5C17B]' },
  { key: 'clean', label: 'Putih Bersih', dot: 'bg-white border-zinc-800' },
]

const TableRowSchema = z.object({ id: z.uuid(), label: z.string(), sort: z.number(), is_active: z.boolean() })
type TableRow = z.infer<typeof TableRowSchema>

/** Meja & QR: pelanggan hanya bisa memesan di meja yang terdaftar (anti pesanan palsu). */
export function TablesTab({ store }: { store: Store }) {
  const [tables, setTables] = useState<TableRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const [qr, setQr] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState('')
  const [theme, setTheme] = useState<AcrylicTheme>('cream')
  const [size, setSize] = useState<AcrylicSize>('10x5')
  const [showNfc, setShowNfc] = useState(true)
  const [printing, setPrinting] = useState(false)

  const linkOf = useCallback((l: string) => `${window.location.origin}/s/${store.slug}?meja=${encodeURIComponent(l)}`, [store.slug])

  const load = useCallback(async () => {
    const { data } = await supabase.from('store_tables').select('*').order('sort').order('label')
    const parsed = z.array(TableRowSchema).safeParse(data ?? [])
    if (parsed.success) setTables(parsed.data)
    setLoaded(true)
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  // Pratinjau QR tiap meja (library QR dimuat lazy, hanya di halaman ini)
  useEffect(() => {
    let alive = true
    void (async () => {
      const { default: QRCode } = await import('qrcode')
      const entries = await Promise.all(tables.map(async (t) => [t.label, await QRCode.toDataURL(linkOf(t.label), { margin: 1, width: 240 })] as const))
      if (alive) setQr(Object.fromEntries(entries))
    })()
    return () => {
      alive = false
    }
  }, [tables, linkOf])

  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error: err } = await p
    setError(err?.message ?? '')
    if (!err) void load()
    return !err
  }

  const addOne = async () => {
    const l = label.trim().toUpperCase()
    if (!l) return
    if (tables.some((t) => t.label.toLowerCase() === l.toLowerCase())) return setError(`Meja ${l} sudah ada.`)
    if (await run(supabase.from('store_tables').insert({ store_id: store.id, label: l, sort: tables.length + 1 }))) setLabel('')
  }

  const addMany = async (n: number) => {
    const have = new Set(tables.map((t) => t.label.toLowerCase()))
    const rows = Array.from({ length: n }, (_, i) => `T${i + 1}`)
      .filter((l) => !have.has(l.toLowerCase()))
      .map((l, i) => ({ store_id: store.id, label: l, sort: tables.length + i + 1 }))
    if (rows.length === 0) return setError(`Meja T1–T${n} sudah ada semua.`)
    await run(supabase.from('store_tables').insert(rows))
  }

  const copy = async (l: string) => {
    await navigator.clipboard.writeText(linkOf(l))
    setCopied(l)
    setTimeout(() => setCopied(''), 1500)
  }

  const print = async (list: TableRow[]) => {
    if (list.length === 0 || printing) return
    setPrinting(true)
    setError('')
    try {
      await printAcrylicTableSheet(
        list.map((t) => t.label),
        linkOf,
        {
          storeName: store.name,
          storeSlug: store.slug,
          theme,
          size,
          showNfc,
          appName: APP_NAME,
        },
      )
    } catch {
      setError('Gagal menyiapkan lembar cetak akrilik QR meja.')
    } finally {
      setPrinting(false)
    }
  }

  const active = tables.filter((t) => t.is_active)

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Meja & QR"
        description="Tempel QR di meja; pelanggan scan lalu memesan tanpa mengetik nomor meja. Kalau ada meja terdaftar, pesanan hanya diterima dari meja itu."
        actions={
          <Button variant="outline" className="h-11" disabled={active.length === 0 || printing} onClick={() => void print(active)}>
            <Printer /> {printing ? 'Menyiapkan PDF…' : 'Cetak akrilik QR (A4)'}
          </Button>
        }
      />
      <ErrorAlert message={error} />

      <form
        className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3"
        onSubmit={(e) => {
          e.preventDefault()
          void addOne()
        }}
      >
        <Input value={label} onChange={(e) => setLabel(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10))} placeholder="Contoh: T9 atau VIP1" aria-label="Nomor meja" className="h-11 w-60 font-mono placeholder:font-sans" />
        <Button type="submit" className="h-11" disabled={!label.trim()}>
          <Plus /> Tambah meja
        </Button>
        {tables.length > 0 && <span className="ml-auto text-sm text-muted-foreground">{tables.length} meja · {active.length} aktif</span>}
      </form>

      {tables.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-2.5 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-muted-foreground">Desain cetak akrilik:</span>
            {ACRYLIC_SIZES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSize(s.key)}
                className={`inline-flex h-8 items-center rounded-full border px-3 text-xs font-semibold transition-colors ${
                  size === s.key ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {s.label}
              </button>
            ))}
            <span className="mx-1 text-border">|</span>
            {ACRYLIC_THEMES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTheme(t.key)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                  theme === t.key ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                <span className={`size-3 rounded-full border ${t.dot}`} aria-hidden />
                {t.label}
              </button>
            ))}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
            <Switch checked={showNfc} onCheckedChange={setShowNfc} aria-label="Tampilkan badge Tap NFC di akrilik" />
            <Wifi className="size-3.5 rotate-90 text-muted-foreground" aria-hidden />
            <span>Badge Tap NFC</span>
          </label>
        </div>
      )}

      {!loaded ? (
        <CardGridSkeleton count={8} tall />
      ) : tables.length === 0 ? (
        <EmptyState title="Belum ada meja terdaftar" hint="Pelanggan masih bisa mengetik nomor meja sembarang. Buat meja supaya pesanan hanya masuk dari meja yang ada.">
          <div className="flex flex-wrap justify-center gap-2">
            {[5, 10, 20].map((n) => (
              <Button key={n} variant="outline" className="h-11" onClick={() => addMany(n)}>
                <QrCode /> Buat {n} meja (T1–T{n})
              </Button>
            ))}
          </div>
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] sm:gap-3">
          {tables.map((t) => (
            <li key={t.id} className={`flex flex-col items-center gap-3 rounded-xl border bg-card p-4 ${t.is_active ? '' : 'opacity-60'}`}>
              <div className="grid size-32 place-items-center rounded-lg border bg-white p-1.5">
                {qr[t.label] ? <img src={qr[t.label]} alt={`QR meja ${t.label}`} className="size-full" /> : <SkeletonContainer isLoading className="size-full"><span className="block size-full">QR</span></SkeletonContainer>}
              </div>
              <div className="text-center">
                <p className="font-mono text-xl font-semibold leading-none">{t.label}</p>
                <div className="mt-2 flex items-center justify-center gap-2">
                  <Switch checked={t.is_active} aria-label={`Meja ${t.label} aktif`} onCheckedChange={(v) => run(supabase.from('store_tables').update({ is_active: v }).eq('id', t.id))} />
                  <Chip tone={t.is_active ? 'good' : 'neutral'}>{t.is_active ? 'Aktif' : 'Nonaktif'}</Chip>
                </div>
              </div>
              <div className="flex w-full items-center justify-center gap-1 border-t pt-3">
                <Button variant="ghost" size="icon" className="size-11" aria-label={`Salin link meja ${t.label}`} title="Salin link" onClick={() => copy(t.label)}>
                  {copied === t.label ? <Check className="text-emerald-600" /> : <Copy />}
                </Button>
                <Button variant="ghost" size="icon" className="size-11" aria-label={`Cetak akrilik QR meja ${t.label}`} title="Cetak akrilik QR" disabled={printing} onClick={() => void print([t])}>
                  <Printer />
                </Button>
                <ConfirmButton
                  variant="ghost"
                  size="icon"
                  className="size-11 text-destructive hover:text-destructive"
                  aria-label={`Hapus meja ${t.label}`}
                  title={`Hapus meja ${t.label}?`}
                  description="QR meja ini berhenti bisa dipakai untuk memesan."
                  confirmLabel="Hapus meja"
                  onConfirm={() => run(supabase.from('store_tables').delete().eq('id', t.id))}
                >
                  <Trash2 />
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
