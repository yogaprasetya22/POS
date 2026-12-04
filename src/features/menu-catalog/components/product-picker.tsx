import { useState } from 'react'
import { RichText } from '@shared/components/rich-text'
import { itemKey, unitPrice, type CartItem } from '@features/cart-checkout'
import { Panel } from '@shared/components/panel'
import { Stepper } from '@shared/components/stepper'
import { Button } from '@shared/components/ui/button'
import { Checkbox } from '@shared/components/ui/checkbox'
import { Label } from '@shared/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@shared/components/ui/radio-group'
import { Textarea } from '@shared/components/ui/textarea'
import { rupiah } from '@shared/lib/utils'
import type { Choice, ModifierGroup, Product } from '@shared/types/contracts'

import { MediaCarousel } from '@shared/components/media-carousel'

type Props = { product: Product; onAdd: (item: CartItem) => void; onClose: () => void }

const OptionRow = ({ control, name, price }: { control: React.ReactNode; name: string; price: number }) => (
  <Label className="min-h-12 cursor-pointer rounded-xl border px-4 py-3 text-sm font-normal transition-colors has-data-checked:border-primary has-data-checked:bg-primary/5 sm:text-base">
    {control}
    <span className="flex-1 text-foreground">{name}</span>
    {price > 0 ? <span className="font-mono text-sm tabular-nums text-muted-foreground">+{rupiah(price)}</span> : <span className="text-sm text-muted-foreground">Gratis</span>}
  </Label>
)

export function ProductPicker({ product, onAdd, onClose }: Props) {
  const [picked, setPicked] = useState<Choice[]>(() =>
    product.modifiers.filter((g) => g.required && !g.multiple).map((g) => ({ group: g.name, option: g.options[0].name })),
  )
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')

  const isPicked = (g: ModifierGroup, option: string) => picked.some((c) => c.group === g.name && c.option === option)
  const pickOne = (g: ModifierGroup, option: string) => setPicked((prev) => [...prev.filter((c) => c.group !== g.name), { group: g.name, option }])
  const setMany = (g: ModifierGroup, option: string, on: boolean) =>
    setPicked((prev) => (on ? [...prev, { group: g.name, option }] : prev.filter((c) => !(c.group === g.name && c.option === option))))

  const missing = product.modifiers.some((g) => g.required && !picked.some((c) => c.group === g.name))
  const unit = unitPrice(product, picked)

  const add = () => {
    onAdd({ key: itemKey(product.id, picked, note), product_id: product.id, qty, choices: picked, note: note.trim(), name: product.name, unit_price: unit, image: product.image_url })
    onClose()
  }

  return (
    <Panel
      onClose={onClose}
      title={product.name}
      description={rupiah(product.price)}
      aside={<Stepper value={qty} onChange={setQty} />}
      media={
        <MediaCarousel
          imageUrl={product.image_url}
          images={product.images}
          videoUrl={product.video_url}
          alt={product.name}
          className="h-60 sm:h-76 w-full"
        />
      }
      footer={
        <Button size="lg" disabled={missing} onClick={add} className="h-12 w-full text-base font-medium">
          {missing ? 'Pilih opsi wajib dulu' : `Tambah ke keranjang · ${rupiah(unit * qty)}`}
        </Button>
      }
    >
      {/* Deskripsi menu: paragraf sendiri, utuh, ukuran nyaman dibaca. Baris baru dari pemilik tetap dipertahankan. */}
      {product.description && (
        <RichText value={product.description} className="border-b pb-4 text-[0.9375rem] leading-relaxed text-foreground/80 sm:text-base" />
      )}
      {product.modifiers.map((g) => (
        <fieldset key={g.name} className="space-y-2.5">
          <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium text-foreground sm:text-base">
            {g.name}
            <span className="text-xs font-normal text-muted-foreground sm:text-sm">{g.required ? 'Wajib' : 'Opsional'}{g.multiple && ' · boleh lebih dari satu'}</span>
          </legend>
          {g.multiple ? (
            g.options.map((o) => (
              <OptionRow key={o.name} name={o.name} price={o.price} control={<Checkbox checked={isPicked(g, o.name)} onCheckedChange={(on) => setMany(g, o.name, on)} />} />
            ))
          ) : (
            <RadioGroup value={picked.find((c) => c.group === g.name)?.option ?? ''} onValueChange={(v) => pickOne(g, String(v))} className="gap-2.5">
              {g.options.map((o) => (
                <OptionRow key={o.name} name={o.name} price={o.price} control={<RadioGroupItem value={o.name} />} />
              ))}
            </RadioGroup>
          )}
        </fieldset>
      ))}

      <Label className="flex-col items-start gap-2 text-sm font-medium text-foreground sm:text-base">
        Catatan <span className="font-normal text-muted-foreground">(opsional)</span>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          rows={3}
          placeholder="Contoh: jangan terlalu pedas"
          className="rounded-xl p-3 text-base font-normal"
        />
      </Label>
    </Panel>
  )
}
