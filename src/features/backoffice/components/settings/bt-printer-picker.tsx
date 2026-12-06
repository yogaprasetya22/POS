import { useEffect, useState } from 'react'
import { Check, ChefHat, Printer, Receipt } from 'lucide-react'
import { ErrorAlert } from '@shared/components/error-alert'
import { Button } from '@shared/components/ui/button'
import {
  choosePrinterPort, escposTestPage, getAfterPay, getBtPrinter, hasSerialPort, hasWebSerialSupport, isCapacitorNative,
  listBtPrinters, sendToPrinter, setAfterPay, setBtPrinter, type BtPrinter, type PrinterRole, type ReceiptStore,
} from '@shared/lib/print'

type Dev = BtPrinter & { printer: boolean }

const ROLES: { role: PrinterRole; title: string; hint: string; icon: typeof Receipt }[] = [
  { role: 'kasir', title: 'Printer kasir', hint: 'Untuk struk pembeli', icon: Receipt },
  { role: 'dapur', title: 'Printer dapur', hint: 'Untuk tiket pesanan ke dapur/bar. Kosong = pakai printer kasir', icon: ChefHat },
]

function RoleRow({ role, title, hint, icon: Icon, store, chars }: (typeof ROLES)[number] & { store?: ReceiptStore; chars: number }) {
  const native = isCapacitorNative()
  const [name, setName] = useState<string | null>(native ? (getBtPrinter(role, true)?.name ?? null) : null)
  const [devices, setDevices] = useState<Dev[] | null>(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!native) void hasSerialPort(role).then((ok) => setName(ok ? 'Printer terpasang' : null))
  }, [native, role])

  const choose = async () => {
    setErr(''); setMsg('')
    if (native) {
      setBusy(true)
      try { setDevices(await listBtPrinters()) } catch (e) { setErr(e instanceof Error ? e.message : 'Gagal membaca Bluetooth') }
      setBusy(false)
      return
    }
    const r = await choosePrinterPort(role)
    if (r.ok) setName('Printer terpasang')
    else setErr(r.error)
  }
  const pick = (d: Dev) => { setBtPrinter({ name: d.name, address: d.address }, role); setName(d.name); setDevices(null) }
  const test = async () => {
    setBusy(true); setErr(''); setMsg('')
    const r = await sendToPrinter(escposTestPage(chars, store), { role })
    setBusy(false)
    if (r.ok) setMsg('Terkirim. Periksa kertasnya.')
    else setErr(r.error)
  }

  return (
    <div className="space-y-2 p-3">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{name ? <>Terpilih: <strong className="text-foreground">{name}</strong></> : hint}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant={name ? 'outline' : 'default'} className="h-11" disabled={busy} onClick={choose}>{name ? 'Ganti' : 'Pilih printer'}</Button>
        <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={test}><Printer /> Tes</Button>
      </div>
      {msg && <p className="text-xs text-emerald-700">{msg}</p>}
      <ErrorAlert message={err} />
      {devices && (devices.length === 0 ? (
        <p className="rounded-lg bg-muted p-3 text-xs">Belum ada perangkat yang di-pair. Buka Pengaturan HP → Bluetooth, nyalakan printer, pair (PIN biasanya 0000 atau 1234), lalu tekan Pilih printer lagi.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-lg border">
          {devices.map((d) => (
            <li key={d.address}>
              <button type="button" onClick={() => pick(d)} className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{d.name}</span>
                  <span className="block text-xs text-muted-foreground">{d.printer ? 'Printer · ' : ''}{d.address}</span>
                </span>
                {getBtPrinter(role, true)?.address === d.address && <Check className="size-4 text-primary" />}
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}

/** Dua printer terpisah: kasir (struk) & dapur (tiket), plus cetak otomatis setelah bayar. */
export function BtPrinterPicker({ store, chars }: { store?: ReceiptStore; chars: number }) {
  const [after, setAfter] = useState(getAfterPay())
  if (!isCapacitorNative() && !hasWebSerialSupport()) return null
  const toggle = (k: 'struk' | 'dapur') => { const v = !after[k]; setAfterPay(k, v); setAfter({ ...after, [k]: v }) }
  return (
    <section className="mt-4 overflow-hidden rounded-xl border bg-card text-sm">
      <div className="border-b p-3">
        <h3 className="font-semibold">Printer</h3>
        <p className="text-xs text-muted-foreground">Kasir dan dapur boleh beda printer. Berlaku untuk perangkat ini.</p>
      </div>
      <div className="divide-y">
        {ROLES.map((r) => <RoleRow key={r.role} {...r} store={store} chars={chars} />)}
      </div>
      <div className="space-y-2 border-t bg-muted/40 p-3">
        <p className="text-xs font-medium text-muted-foreground">Setelah pembayaran berhasil, otomatis:</p>
        {([['struk', 'Cetak struk di printer kasir'], ['dapur', 'Kirim tiket ke printer dapur']] as const).map(([k, label]) => (
          <label key={k} className="flex min-h-10 items-center gap-2">
            <input type="checkbox" checked={after[k]} onChange={() => toggle(k)} className="size-4 accent-primary" />
            {label}
          </label>
        ))}
      </div>
    </section>
  )
}
