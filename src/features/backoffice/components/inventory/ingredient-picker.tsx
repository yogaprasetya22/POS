import { useEffect, useId, useState } from 'react'
import { Input } from '@shared/components/ui/input'
import { cn } from '@shared/lib/utils'
import type { Ingredient } from './data'

const label = (i: Ingredient) => (i.location ? `${i.name} · ${i.location}` : i.name)

/**
 * Pilih bahan dengan mengetik (saran muncul saat mengetik). Pengganti daftar pilihan yang tidak praktis
 * bila bahan ada ratusan/ribuan. Nilai yang dikirim tetap id bahan; kosong bila teks belum cocok.
 */
export function IngredientPicker({ items, value, onChange, className, placeholder = 'Ketik nama bahan', autoFocus }: { items: Ingredient[]; value: string; onChange: (id: string) => void; className?: string; placeholder?: string; autoFocus?: boolean }) {
  const listId = useId()
  const selected = items.find((i) => i.id === value)
  const [text, setText] = useState(selected ? label(selected) : '')
  // nilai diganti dari luar (mis. scan barcode memilih bahan): samakan teksnya
  useEffect(() => {
    if (selected && text !== label(selected)) setText(label(selected))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  const match = (t: string) => {
    const k = t.trim().toLowerCase()
    return items.find((i) => label(i).toLowerCase() === k) ?? items.find((i) => i.name.toLowerCase() === k)
  }
  return (
    <>
      <Input
        list={listId}
        value={text}
        autoFocus={autoFocus}
        onChange={(e) => {
          setText(e.target.value)
          onChange(match(e.target.value)?.id ?? '')
        }}
        placeholder={placeholder}
        aria-label="Pilih bahan"
        aria-invalid={text !== '' && !selected ? true : undefined}
        className={cn('text-base', className)}
      />
      <datalist id={listId}>{items.map((i) => <option key={i.id} value={label(i)}>{i.unit}</option>)}</datalist>
    </>
  )
}
