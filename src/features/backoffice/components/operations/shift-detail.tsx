import { CheckCircle2, Lock } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ForceClosePanel } from '@features/cashier-pos/components/shift'
import { ErrorAlert } from '@shared/components/error-alert'
import { Chip } from '@shared/components/page'
import { Disclosure } from '@shared/components/motion'
import { RowsSkeleton } from '@shared/components/skeletons'
import { Button } from '@shared/components/ui/button'
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from '@shared/components/ui/drawer'
import { Input } from '@shared/components/ui/input'
import { rpc } from '@shared/lib/api'
import { supabase } from '@shared/lib/supabase'
import { rupiah } from '@shared/lib/utils'
import { ShiftDetailSchema, type ShiftDetail } from '@shared/types/contracts'

const when = (iso: string) => new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const clock = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })
/** Nama staf tanpa @domain email, supaya mudah dibaca. */
const who = (v: string | null | undefined) => (v ? v.split('@')[0] : '—')
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${rupiah(Math.abs(n))}`

function Step({ sign, label, hint, value, strong }: { sign?: '+' | '−' | '='; label: string; hint?: string; value: number; strong?: boolean }) {
  const dim = !strong && value === 0 && sign !== undefined
  const signCls = sign === '+' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : sign === '−' ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300' : 'bg-muted text-muted-foreground'
  return (
    <div className={`flex items-start justify-between gap-3 py-2.5 ${strong ? 'border-t-2 text-base font-medium' : ''} ${dim ? 'opacity-50' : ''}`}>
      <span className="flex gap-2.5">
        <span className={`grid size-5 shrink-0 place-items-center rounded-full text-xs font-medium ${sign ? signCls : ''}`}>{sign}</span>
        <span>
          {label}
          {hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}
        </span>
      </span>
      <span className="shrink-0 tabular-nums">{rupiah(value)}</span>
    </div>
  )
}

type StockLine = { name: string; unit: string; qty: number; value: number }
type ShiftStock = { used: StockLine[]; wasted: StockLine[]; used_value: number; wasted_value: number }
const qty = (n: number) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 3 })

function StockLines({ title, note, rows, total }: { title: string; note: string; rows: StockLine[]; total: number }) {
  return (
    <section>
      <H note={note}>{title} · {rupiah(total)}</H>
      {rows.length === 0 ? null : (
        <ul className="divide-y rounded-lg border">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="min-w-0 truncate">{r.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{qty(r.qty)} {r.unit}</span>
              <span className="w-24 shrink-0 text-right font-medium tabular-nums">{rupiah(r.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const H = ({ children, note }: { children: React.ReactNode; note?: string }) => (
  <div className="mb-2">
    <h3 className="text-base font-medium">{children}</h3>
    {note && <p className="text-xs text-muted-foreground">{note}</p>}
  </div>
)

/** Rincian satu shift: rumus selisih langkah demi langkah, siapa yang membuat & menerima tiap pesanan, kas keluar/masuk, tinjauan. */
export function ShiftDetailDrawer({ shiftId, canReview, onClose, onChanged }: { shiftId: string | null; canReview: boolean; onClose: () => void; onChanged: () => void }) {
  const [detail, setDetail] = useState<ShiftDetail | null>(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [force, setForce] = useState(false)
  const [shiftName, setShiftName] = useState('')
  const [stock, setStock] = useState<ShiftStock | null>(null)

  const load = useCallback(async () => {
    if (!shiftId) return
    const { data, error: err } = await rpc('shift_detail', { p_shift: shiftId })
    if (err) return setError(err.message)
    const p = ShiftDetailSchema.safeParse(data)
    if (!p.success) return setError('Format rincian shift tidak dikenali')
    setError('')
    setDetail(p.data)
    // nama shift & pemakaian bahan: pelengkap, rincian tetap tampil bila gagal dimuat
    void supabase.from('shifts').select('shift_name').eq('id', shiftId).maybeSingle().then(({ data: d }) => setShiftName((d as { shift_name?: string } | null)?.shift_name ?? ''))
    void rpc('shift_stock', { p_shift: shiftId }).then(({ data: d }) => setStock((d as ShiftStock | null) ?? null))
  }, [shiftId])

  useEffect(() => {
    setDetail(null)
    setStock(null)
    setShiftName('')
    setNote('')
    void load()
  }, [load])

  const review = async () => {
    setBusy(true)
    const { error: err } = await rpc('review_shift', { p_shift: shiftId, p_note: note })
    setBusy(false)
    if (err) return setError(err.message)
    await load()
    onChanged()
  }

  const sh = detail?.shift
  const t = detail?.totals
  const diff = sh?.difference ?? null
  const closed = !!sh?.closed_at
  const cashOrders = (detail?.orders ?? []).filter((o) => o.payment_method === 'CASH')
  const otherMethods = Object.entries(detail?.by_method ?? {}).filter(([m]) => m !== 'CASH')
  const handoverDiff = sh && sh.opening_expected != null ? sh.opening_cash - sh.opening_expected : 0

  return (
    <>
      <Drawer open={!!shiftId} onOpenChange={(o) => !o && onClose()} swipeDirection="right">
        <DrawerContent size="md">
          <DrawerHeader className="border-b text-left">
            <DrawerTitle className="flex flex-wrap items-center gap-2">
              Shift {shiftName ? `${shiftName} · ` : ''}{sh ? who(sh.opened_by) : ''}
              {sh?.forced && <Chip tone="warn">Ditutup paksa</Chip>}
              {!closed && sh && <Chip tone="info">Berjalan</Chip>}
            </DrawerTitle>
            <DrawerDescription>
              {sh ? `${when(sh.opened_at)}${sh.closed_at ? ` – ${clock(sh.closed_at)}` : ' – sekarang'}${sh.closed_by && sh.closed_by !== sh.opened_by ? ` · ditutup oleh ${who(sh.closed_by)}` : ''}` : 'Memuat…'}
            </DrawerDescription>
          </DrawerHeader>

          <div className="min-h-0 flex-1 space-y-4 sm:space-y-6 overflow-y-auto p-4">
            <ErrorAlert message={error} />
            {!detail || !sh || !t ? (
              <RowsSkeleton rows={6} className="-mx-4" />
            ) : (
              <>
                {/* Jawaban dulu: pas atau tidak, berapa, dan kata kasir */}
                {closed ? (
                  <div className={`rounded-xl border p-4 ${diff === 0 ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-500/10' : (diff ?? 0) < 0 ? 'border-red-300 bg-red-50 dark:bg-red-500/10' : 'border-amber-300 bg-amber-50 dark:bg-amber-500/10'}`}>
                    <p className={`text-2xl font-medium ${diff === 0 ? 'text-emerald-800 dark:text-emerald-200' : (diff ?? 0) < 0 ? 'text-red-800 dark:text-red-200' : 'text-amber-900 dark:text-amber-100'}`}>
                      {diff === 0 ? 'Uang laci pas' : `Uang ${(diff ?? 0) < 0 ? 'kurang' : 'lebih'} ${rupiah(Math.abs(diff ?? 0))}`}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Seharusnya <span className="font-mono tabular-nums text-foreground">{rupiah(t.expected)}</span>, dihitung kasir <span className="font-mono tabular-nums text-foreground">{rupiah(sh.counted_cash ?? 0)}</span>
                    </p>
                    {sh.note && <p className="mt-2 text-sm">Kata kasir: “{sh.note}”</p>}
                  </div>
                ) : (
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-500/30 dark:bg-sky-500/10">
                    <p className="text-sm text-muted-foreground">Uang yang seharusnya ada di laci sekarang</p>
                    <p className="font-mono text-2xl font-medium tabular-nums sm:text-3xl">{rupiah(t.expected)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Pas atau tidaknya baru diketahui saat kasir menutup shift dan menghitung uangnya.</p>
                  </div>
                )}

                {handoverDiff !== 0 && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                    <strong>Catatan serah terima:</strong> modal awal {rupiah(sh.opening_cash)}, padahal shift sebelumnya{sh.handover_from ? ` (${sh.handover_from})` : ''} menyerahkan {rupiah(sh.opening_expected ?? 0)}. Beda {signed(handoverDiff)}.
                    {sh.opening_note && <span className="block">Alasan dari kasir: “{sh.opening_note}”</span>}
                  </p>
                )}

                <section>
                  <H>Dari mana angka “seharusnya”</H>
                  <div className="divide-y rounded-lg border px-3 text-sm">
                    <Step
                      label="Modal awal di laci"
                      hint={sh.handover_from ? `Diterima dari ${who(sh.handover_from)}${handoverDiff !== 0 ? ' · lihat catatan di atas' : ''}` : 'Shift pertama, tanpa serah terima'}
                      value={t.opening}
                    />
                    {t.cash_sales > 0 && <Step sign="+" label="Ditambah jualan tunai" hint={`${cashOrders.filter((o) => o.counted).length} pesanan`} value={t.cash_sales} />}
                    {t.cash_in > 0 && <Step sign="+" label="Ditambah uang dimasukkan ke laci" hint={detail.movements.filter((m) => m.kind === 'IN').map((m) => m.reason).join(', ')} value={t.cash_in} />}
                    {t.cash_out > 0 && <Step sign="−" label="Dikurangi uang diambil dari laci" hint={detail.movements.filter((m) => m.kind === 'OUT').map((m) => m.reason).join(', ')} value={t.cash_out} />}
                    {t.cash_reversals > 0 && <Step sign="−" label="Dikurangi uang dikembalikan ke pembeli" hint={`${detail.reversals.length} pesanan dari shift sebelumnya dibatalkan`} value={t.cash_reversals} />}
                    <Step sign="=" label="Seharusnya ada di laci" value={t.expected} strong />
                  </div>
                </section>

                {/* Rincian untuk yang ingin menelusuri: dilipat supaya ringkasan tetap mudah dibaca */}
                <Disclosure
                  className="rounded-lg border"
                  summaryClassName="min-h-11 justify-between px-3 text-sm font-medium"
                  summary={`Lihat rincian · ${cashOrders.length} pesanan tunai, ${detail.movements.length} catatan kas${stock && stock.used.length + stock.wasted.length ? ', bahan terpakai' : ''}`}
                >
                <div className="space-y-5 border-t p-3">
                <section>
                  <H note={cashOrders.length ? 'Siapa yang membuat pesanan dan siapa yang menerima uangnya.' : undefined}>Pesanan tunai ({cashOrders.length})</H>
                  {cashOrders.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Belum ada pembayaran tunai di shift ini.</p>
                  ) : (
                    <ul className="divide-y rounded-lg border">
                      {cashOrders.map((o) => (
                        <li key={o.id} className="space-y-0.5 px-3 py-2.5 text-sm">
                          <div className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-2">
                              <span className="font-mono font-semibold">{o.queue_code}</span>
                              <span className="truncate text-muted-foreground">{o.customer_name}</span>
                            </span>
                            <span className={`tabular-nums ${o.counted === false ? 'text-muted-foreground line-through' : 'font-medium'}`}>{rupiah(o.total)}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {o.source === 'CUSTOMER' ? 'Dipesan pelanggan (QR, tanpa akun)' : `Dibuat ${who(o.created_by)}`} · dibayar ke {who(o.paid_by)}
                            {o.paid_at && ` · ${clock(o.paid_at)}`}
                          </p>
                          {(o.status === 'VOID' || o.status === 'REFUNDED') && (
                            <p className="text-xs text-destructive">
                              {o.status === 'VOID' ? 'Dibatalkan' : 'Uang kembali'} oleh {who(o.voided_by)}{o.voided_at ? ` · ${clock(o.voided_at)}` : ''}{o.void_reason ? ` · “${o.void_reason}”` : ''}
                              {o.counted === false ? ' · dibatalkan di shift yang sama, tidak dihitung' : ' · uangnya dikembalikan di shift lain'}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {otherMethods.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Pembayaran non-tunai (QRIS/kartu) tidak masuk laci, jadi tidak ikut dihitung.</p>}
                </section>

                <section>
                  <H>Kas masuk &amp; keluar ({detail.movements.length})</H>
                  {detail.movements.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Tidak ada uang yang dimasukkan atau diambil dari laci.</p>
                  ) : (
                    <ul className="divide-y rounded-lg border">
                      {detail.movements.map((m) => (
                        <li key={m.id} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                          <span>
                            {m.reason}
                            <span className="block text-xs text-muted-foreground">{who(m.by)} · {clock(m.at)}</span>
                          </span>
                          <span className={`shrink-0 tabular-nums ${m.kind === 'OUT' ? 'text-destructive' : 'text-emerald-700 dark:text-emerald-400'}`}>{m.kind === 'OUT' ? '−' : '+'}{rupiah(m.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {detail.reversals.length > 0 && (
                  <section>
                    <H note="Uang dikembalikan dari laci shift ini untuk pesanan yang dibayar di shift lain.">Uang dikembalikan / dibatalkan (tunai) ({detail.reversals.length})</H>
                    <ul className="divide-y rounded-lg border">
                      {detail.reversals.map((o) => (
                        <li key={o.id} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                          <span>
                            <span className="font-mono font-semibold">{o.queue_code}</span> {o.customer_name}
                            <span className="block text-xs text-muted-foreground">{o.status === 'VOID' ? 'Dibatalkan' : 'Uang kembali'} oleh {o.voided_by ?? '—'}{o.void_reason ? ` · “${o.void_reason}”` : ''}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-destructive">−{rupiah(o.total)}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {stock && stock.used.length + stock.wasted.length === 0 && (
                  <p className="text-sm text-muted-foreground"><strong className="text-foreground">Bahan baku:</strong> belum ada bahan terpakai atau terbuang di shift ini.</p>
                )}
                {stock && stock.used.length + stock.wasted.length > 0 && (
                  <>
                    <StockLines title="Bahan terpakai" note="Dari menu yang terjual selama shift ini, dihitung dari resep dan harga beli sekarang." rows={stock.used} total={stock.used_value} />
                    <StockLines title="Bahan terbuang" note="Yang dicatat terbuang selama shift ini." rows={stock.wasted} total={stock.wasted_value} />
                  </>
                )}

                </div>
                </Disclosure>

                {closed && (diff ?? 0) !== 0 && (
                  <section>
                    <H>Tinjauan manager</H>
                    {sh.reviewed_at ? (
                      <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span>
                          Ditinjau {who(sh.reviewed_by)} · {when(sh.reviewed_at)}
                          {sh.review_note && <span className="block">“{sh.review_note}”</span>}
                        </span>
                      </p>
                    ) : canReview ? (
                      <div className="space-y-2">
                        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan tinjauan (opsional), mis. dijelaskan kasir" aria-label="Catatan tinjauan" className="h-11" maxLength={200} />
                        <Button className="h-11 w-full" disabled={busy} onClick={review}>
                          <CheckCircle2 /> Tandai sudah ditinjau
                        </Button>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Menunggu ditinjau manager.</p>
                    )}
                  </section>
                )}
              </>
            )}
          </div>

          <DrawerFooter className="flex-row border-t pt-3">
            <DrawerClose render={<Button variant="outline" className="h-11 flex-1">Kembali</Button>} />
            {canReview && sh && !closed && (
              <Button variant="destructive" className="h-11 flex-1" onClick={() => setForce(true)}>
                <Lock /> Tutup paksa shift
              </Button>
            )}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
      {force && shiftId && (
        <ForceClosePanel
          shiftId={shiftId}
          who={sh?.opened_by ?? null}
          onClose={() => setForce(false)}
          onDone={() => {
            setForce(false)
            void load()
            onChanged()
          }}
        />
      )}
    </>
  )
}
