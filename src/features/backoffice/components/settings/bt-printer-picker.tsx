import { useState } from 'react'
import { Bluetooth, Check } from 'lucide-react'
import { ErrorAlert } from '@shared/components/error-alert'
import { Button } from '@shared/components/ui/button'
import { getBtPrinter, listBtPrinters, setBtPrinter, type BtPrinter } from '@shared/lib/print'

type Dev = BtPrinter & { printer: boolean }

/** APK Android: pilih printer thermal Bluetooth dari perangkat yang sudah di-pair di HP. */
export function BtPrinterPicker() {
  const [current, setCurrent] = useState(getBtPrinter())
  const [devices, setDevices] = useState<Dev[] | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setBusy(true); setErr('')
    try { setDevices(await listBtPrinters()) } catch (e) { setErr(e instanceof Error ? e.message : 'Gagal membaca Bluetooth') }
    setBusy(false)
  }
  const choose = (d: Dev) => {
    const p = { name: d.name, address: d.address }
    setBtPrinter(p); setCurrent(p); setDevices(null)
  }

  return (
    <section className="mt-4 space-y-3 rounded-xl border bg-card p-4 text-sm">
      <div className="flex items-start gap-3">
        <Bluetooth className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">Printer Bluetooth</h3>
          <p className="text-xs text-muted-foreground">
            {current ? <>Terpilih: <strong className="text-foreground">{current.name}</strong></> : 'Belum ada printer. Pair printer dulu di Pengaturan Bluetooth HP, lalu pilih di sini.'}
          </p>
        </div>
      </div>
      <Button type="button" variant={current ? 'outline' : 'default'} className="h-11 w-full" disabled={busy} onClick={load}>
        {busy ? 'Membaca Bluetooth…' : current ? 'Ganti printer' : 'Pilih printer'}
      </Button>
      <ErrorAlert message={err} />
      {devices && (
        devices.length === 0 ? (
          <p className="rounded-lg bg-muted p-3 text-xs">Belum ada perangkat yang di-pair. Buka Pengaturan HP → Bluetooth, nyalakan printer, pair (PIN biasanya 0000 atau 1234), lalu tekan Pilih printer lagi.</p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border">
            {devices.map((d) => (
              <li key={d.address}>
                <button type="button" onClick={() => choose(d)} className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{d.name}</span>
                    <span className="block text-xs text-muted-foreground">{d.printer ? 'Printer · ' : ''}{d.address}</span>
                  </span>
                  {current?.address === d.address && <Check className="size-4 text-primary" />}
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  )
}
