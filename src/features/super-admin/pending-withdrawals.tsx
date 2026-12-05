import { Banknote, Check, Copy, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@shared/components/ui/button'
import { Card } from '@shared/components/ui/card'
import { Input } from '@shared/components/ui/input'
import { rpc } from '@shared/lib/api'
import { rupiah } from '@shared/lib/utils'

type Pending = { id: string; store: string; amount: number; fee: number; net_amount: number; bank_name: string; account_number: string; account_holder: string; reference_no: string; note: string; created_at: string }

/**
 * Penarikan dana toko yang menunggu transfer. Sampai pencairan otomatis (Midtrans Iris) aktif,
 * admin mentransfer manual dari rekening Jagres lalu menandai di sini; saldo toko baru dianggap keluar setelahnya.
 */
export function PendingWithdrawalsCard() {
  const [rows, setRows] = useState<Pending[] | null>(null)
  const [open, setOpen] = useState<{ id: string; mode: 'ok' | 'no' } | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await rpc('list_pending_withdrawals')
    if (error) return toast.error('Daftar penarikan gagal dimuat', { description: error.message })
    setRows((data as Pending[]) ?? [])
  }, [])
  useEffect(() => void load(), [load])

  const act = async () => {
    if (!open) return
    setBusy(true)
    const { error } = open.mode === 'ok' ? await rpc('confirm_withdrawal', { p_id: open.id, p_note: text.trim() }) : await rpc('reject_withdrawal', { p_id: open.id, p_reason: text.trim() })
    setBusy(false)
    if (error) return toast.error('Belum tersimpan', { description: error.message })
    toast.success(open.mode === 'ok' ? 'Ditandai sudah ditransfer' : 'Penarikan ditolak, saldo toko kembali')
    setOpen(null)
    setText('')
    void load()
  }

  if (!rows || rows.length === 0) return null
  return (
    <Card className="gap-3 p-4">
      <div className="flex items-center gap-2">
        <Banknote className="size-5 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-medium">Penarikan menunggu transfer ({rows.length})</h2>
      </div>
      <p className="text-sm text-muted-foreground">Transfer manual dari rekening Jagres sejumlah <strong>dana diterima</strong>, lalu tandai di sini. Toko melihat statusnya di halaman Keuangan.</p>
      <ul className="divide-y rounded-lg border">
        {rows.map((w) => (
          <li key={w.id} className="space-y-2 p-3 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">{w.store}</p>
                <p className="text-muted-foreground">{w.bank_name} · <span className="font-mono">{w.account_number}</span> · a.n. {w.account_holder}</p>
                <p className="text-xs text-muted-foreground">{new Date(w.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} · <span className="font-mono">{w.reference_no}</span>{w.note ? ` · “${w.note}”` : ''}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-base font-medium tabular-nums">{rupiah(w.net_amount)}</p>
                <p className="text-xs text-muted-foreground">dari {rupiah(w.amount)}, biaya {rupiah(w.fee)}</p>
              </div>
            </div>
            {open?.id === w.id ? (
              <div className="flex flex-wrap gap-2">
                <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoFocus placeholder={open.mode === 'ok' ? 'No. bukti transfer (boleh kosong)' : 'Alasan ditolak (wajib)'} className="h-10 min-w-0 flex-1 basis-56" />
                <Button variant="outline" className="h-10" onClick={() => setOpen(null)}>Batal</Button>
                <Button variant={open.mode === 'ok' ? 'default' : 'destructive'} className="h-10" disabled={busy || (open.mode === 'no' && !text.trim())} onClick={() => void act()}>
                  {open.mode === 'ok' ? 'Simpan: sudah ditransfer' : 'Tolak penarikan'}
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" className="h-9 px-2.5" onClick={() => void navigator.clipboard?.writeText(w.account_number).then(() => toast.success('Nomor rekening disalin'))}>
                  <Copy className="size-4" aria-hidden /> Salin rekening
                </Button>
                <Button className="h-9" onClick={() => { setText(''); setOpen({ id: w.id, mode: 'ok' }) }}>
                  <Check className="size-4" aria-hidden /> Sudah ditransfer
                </Button>
                <Button variant="outline" className="h-9" onClick={() => { setText(''); setOpen({ id: w.id, mode: 'no' }) }}>
                  <X className="size-4" aria-hidden /> Tolak
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
