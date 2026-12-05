import { useCallback, useEffect, useState } from 'react'
import { z } from 'zod'
import { fetchAll } from '@shared/lib/fetch-all'
import { supabase } from '@shared/lib/supabase'

export const IngredientSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  unit: z.string(),
  stock: z.coerce.number(),
  min_stock: z.coerce.number(),
  cost: z.coerce.number(),
  is_active: z.boolean(),
  purchase_unit: z.string().default(''),
  purchase_factor: z.coerce.number().default(1),
  /** Lokasi/rak, mis. Gudang, Kulkas, Bar. Kosong = belum dikelompokkan. */
  location: z.string().default(''),
})
export type Ingredient = z.infer<typeof IngredientSchema>

const RecipeSchema = z.object({ product_id: z.uuid(), ingredient_id: z.uuid(), qty: z.coerce.number() })
export type Recipe = z.infer<typeof RecipeSchema>

const BarcodeSchema = z.object({ code: z.string(), ingredient_id: z.uuid() })
export type Barcode = z.infer<typeof BarcodeSchema>

export type Level = 'ok' | 'low' | 'out'
/** Status stok dalam bahasa sehari-hari. */
export const levelOf = (i: Ingredient): Level => (i.stock <= 0 ? 'out' : i.stock <= i.min_stock ? 'low' : 'ok')
export const LEVEL: Record<Level, { label: string; pill: string }> = {
  ok: { label: 'Aman', pill: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200' },
  low: { label: 'Hampir habis', pill: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200' },
  out: { label: 'Habis', pill: 'bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200' },
}

export const fmtQty = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 })
/** Satuan saat membeli; tanpa satuan beli = satuan pakai. */
export const buyUnit = (i: Ingredient) => i.purchase_unit || i.unit
/** Isi satu kemasan (untuk 1 kali scan): satuan beli bila ada, selain itu 1 satuan pakai. */
export const packQty = (i: Ingredient) => (i.purchase_unit ? i.purchase_factor : 1)
export const onlyNum = (v: string) => {
  const cleaned = v.replace(/,/g, '.').replace(/[^\d.]/g, '')
  const dot = cleaned.indexOf('.')
  return dot === -1 ? cleaned : cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '')
}
/** Satuan ukur curah (gram/ml/dll) memakai langkah tambah besar & harga boleh berkoma. */
export const isBulkUnit = (unit: string) => /^(gram|gr|g|ml|kg|liter|l|ons)$/i.test(unit.trim())
/** Tombol tambah stok cepat menyesuaikan satuan: curah (+100/+500/+1000) vs satuan utuh (+5/+10/+20). */
export const quickStockSteps = (unit: string) => (isBulkUnit(unit) ? [100, 500, 1000] : [5, 10, 20])
/** Angka desimal pada input harga hanya dibuka untuk satuan curah atau bila harga lama sudah berkoma. */
export const costInputDecimals = (unit: string, existingCost?: number) =>
  isBulkUnit(unit) || (existingCost !== undefined && !Number.isInteger(existingCost)) ? 2 : 0
/** Ubah nilai teks stok dengan selisih tertentu, aman dari minus dan galat floating point. */
export const stepStock = (currentText: string, delta: number) =>
  String(Math.max(0, Math.round(((Number(currentText) || 0) + delta) * 1000) / 1000))

/** Bahan, resep, dan barcode toko. Dimuat sekali untuk keempat tab Inventory Stock. */
export function useInventory() {
  const [items, setItems] = useState<Ingredient[]>([])
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [barcodes, setBarcodes] = useState<Barcode[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    // Diambil per 1.000 baris: tanpa ini toko dengan >1.000 bahan kehilangan sisanya diam-diam
    const [i, r, b] = await Promise.all([
      fetchAll((a, z2) => supabase.from('ingredients').select('*').order('name').order('id').range(a, z2)),
      fetchAll((a, z2) => supabase.from('recipes').select('product_id,ingredient_id,qty').order('product_id').order('ingredient_id').range(a, z2)),
      fetchAll((a, z2) => supabase.from('ingredient_barcodes').select('code,ingredient_id').order('code').range(a, z2)),
    ])
    const pi = z.array(IngredientSchema).safeParse(i.data ?? [])
    const pr = z.array(RecipeSchema).safeParse(r.data ?? [])
    const pb = z.array(BarcodeSchema).safeParse(b.data ?? [])
    if (pi.success) setItems(pi.data)
    if (pr.success) setRecipes(pr.data)
    if (pb.success) setBarcodes(pb.data)
    setLoaded(true)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return { items, recipes, barcodes, loaded, reload: load }
}

/** Label lokasi untuk tampilan; bahan tanpa lokasi dikumpulkan di "Tanpa lokasi". */
export const NO_LOCATION = 'Tanpa lokasi'
export const locationOf = (i: Ingredient) => i.location.trim() || NO_LOCATION
/** Daftar lokasi yang dipakai, urut abjad, "Tanpa lokasi" paling akhir. */
export function locationsOf(items: Ingredient[]) {
  const set = new Set(items.map(locationOf))
  return [...set].sort((a, b) => (a === NO_LOCATION ? 1 : b === NO_LOCATION ? -1 : a.localeCompare(b, 'id')))
}
/** Jumlah menu yang memakai bahan ini di resep. */
export const recipeUseCount = (recipes: Recipe[], id: string) => new Set(recipes.filter((r) => r.ingredient_id === id).map((r) => r.product_id)).size

/**
 * Pilihan "dibeli per ..." untuk orang awam, sesuai satuan pakai bahan.
 * `fixed`: isi pasti (1 kg = 1000 gram) jadi tidak perlu diisi; `def`: isi umum yang masih boleh diubah.
 */
export type PackOption = { name: string; label: string; fixed?: number; def?: number; example?: string; /** isi umum yang bisa diketuk */ quick?: { value: number; label: string }[] }
const BULK_G = /^(gram|gr|g)$/i
const BULK_ML = /^(ml|mililiter)$/i
export function packOptions(unit: string): PackOption[] {
  const u = unit.trim()
  if (BULK_G.test(u))
    return [
      { name: 'kg', label: 'kg (kilogram)', fixed: 1000 },
      { name: 'ons', label: 'ons', fixed: 100 },
      { name: 'karung', label: 'karung', def: 25000, example: 'beras 25 kg' },
      { name: 'bungkus', label: 'bungkus / pak', def: 1000, example: 'gula 1 kg' },
      { name: 'kaleng', label: 'kaleng', def: 800, example: 'susu bubuk 800 g' },
    ]
  if (BULK_ML.test(u))
    return [
      { name: 'liter', label: 'liter', fixed: 1000 },
      { name: 'botol', label: 'botol', def: 1000, example: 'sirup 1 liter' },
      { name: 'kotak', label: 'kotak / karton', def: 1000, example: 'susu UHT 1 liter' },
      { name: 'galon', label: 'galon', def: 19000 },
      { name: 'jeriken', label: 'jeriken', def: 5000, example: 'minyak 5 liter' },
    ]
  if (/^batang$/i.test(u))
    return [
      { name: 'bungkus', label: 'bungkus', def: 16, example: 'isi 12, 16, atau 20 batang', quick: [{ value: 12, label: '12 (kretek)' }, { value: 16, label: '16 (filter)' }, { value: 20, label: '20 (putih)' }] },
      // 1 slop = 10 bungkus; isinya mengikuti isi per bungkus
      { name: 'slop', label: 'slop (10 bungkus)', def: 160, example: '10 bungkus', quick: [{ value: 120, label: '10 × 12' }, { value: 160, label: '10 × 16' }, { value: 200, label: '10 × 20' }] },
    ]
  return [
    { name: 'tray', label: 'tray / rak (telur)', def: 30 },
    { name: 'renceng', label: 'renceng (sachet)', def: 10, example: 'kopi / susu sachet' },
    { name: 'lusin', label: 'lusin', fixed: 12 },
    { name: 'pak', label: 'pak / bungkus', def: 10 },
    { name: 'dus', label: 'dus / karton', def: 24 },
    { name: 'slop', label: 'slop (rokok)', fixed: 10, example: '1 slop = 10 bungkus' },
    { name: 'kodi', label: 'kodi', fixed: 20 },
  ]
}

/** Kemasan beli yang sebenarnya eceran (sama dengan satuan pakai, atau isi 1) dianggap tidak ada. */
export const realPack = (unit: string, purchaseUnit: string, factor: number) =>
  purchaseUnit.trim() && purchaseUnit.trim().toLowerCase() !== unit.trim().toLowerCase() && factor > 1 ? purchaseUnit.trim() : ''
