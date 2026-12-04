import { createClient } from '@supabase/supabase-js'
import { expect, test } from '@playwright/test'
import { ACCOUNTS, STORE1, login, storeId } from './helpers'

const TEST_NAME = 'E2E Uji Stok'

async function cleanupTestIngredient() {
  const url = process.env.VITE_SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const sid = await storeId(STORE1)
  const { data: rows } = await sb.from('ingredients').select('id').eq('store_id', sid).eq('name', TEST_NAME)
  const ids = (rows ?? []).map((r) => r.id as string)
  if (!ids.length) return
  await sb.from('purchase_items').delete().in('ingredient_id', ids)
  await sb.from('stock_movements').delete().in('ingredient_id', ids)
  await sb.from('ingredients').delete().in('id', ids)
}

test('alur mobile buat bahan + ubah stok langsung + barang masuk ringkas', async ({ page }) => {
  await cleanupTestIngredient()
  await page.setViewportSize({ width: 390, height: 844 })

  try {
    await login(page, ACCOUNTS.owner1)
    await page.goto('/admin/stok')
    await expect(page.getByRole('heading', { name: 'Stok bahan' })).toBeVisible()

    // 1. Tambah bahan baru langsung dengan stok awal (tidak lagi langsung Habis 0)
    await page.getByRole('button', { name: 'Bahan baru' }).click()
    await page.getByLabel('Nama bahan').fill(TEST_NAME)
    await page.getByRole('button', { name: 'pcs', exact: true }).click()
    await page.getByRole('button', { name: '+5' }).click()
    await page.getByRole('button', { name: '+10' }).click()
    await expect(page.getByLabel('Stok awal')).toHaveValue('15')
    await page.getByLabel('Harga per pcs').fill('25000')
    await page.getByLabel('Batas minimum').fill('5')

    // Pastikan input Harga & Batas minimum sejajar horizontal di layar HP
    const priceBox = await page.getByLabel('Harga per pcs').boundingBox()
    const minBox = await page.getByLabel('Batas minimum').boundingBox()
    expect(priceBox).not.toBeNull()
    expect(minBox).not.toBeNull()
    expect(Math.abs(priceBox!.y - minBox!.y)).toBeLessThanOrEqual(2)

    await page.getByRole('button', { name: 'Simpan bahan' }).click()
    await expect(page.getByText(`${TEST_NAME} tersimpan · stok 15 pcs`)).toBeVisible()

    const card = page.locator('li:not([data-sonner-toast])').filter({ hasText: TEST_NAME })
    await expect(card).toContainText('15')
    await expect(card).toContainText('Aman')
    await expect(card).toContainText('Rp25.000/pcs')

    // 2. Buka Ubah: opsi grosir/barcode terlipat rapi, stok bisa diubah langsung lewat +5 / -1
    await page.getByRole('button', { name: `Ubah ${TEST_NAME}` }).click()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(overflow).toBe(false)
    const advancedBtn = page.getByRole('button', { name: /Satuan beli & barcode/ })
    await expect(advancedBtn).toHaveAttribute('aria-expanded', 'false')
    await advancedBtn.click()
    await expect(advancedBtn).toHaveAttribute('aria-expanded', 'true')
    await advancedBtn.click()
    await expect(advancedBtn).toHaveAttribute('aria-expanded', 'false')

    await page.getByRole('button', { name: '+5' }).click()
    await page.getByRole('button', { name: 'Kurangi 1 stok' }).click()
    await expect(page.getByLabel('Stok sekarang')).toHaveValue('19')
    await expect(page.getByText('15 → 19 pcs')).toBeVisible()
    await page.getByRole('button', { name: 'Simpan bahan' }).click()
    await expect(page.getByText(`${TEST_NAME} tersimpan · stok 19 pcs`)).toBeVisible()

    // Muat ulang halaman: pastikan stok 19 pcs dan harga Rp25.000 tetap tersimpan di Supabase
    await page.reload()
    await expect(card).toContainText('19')
    await expect(card).toContainText('Rp25.000/pcs')

    // 3. Buka Masuk: kolom Jumlah (pcs) langsung di atas tanpa harus scroll (tunggu animasi laci selesai)
    await page.getByRole('button', { name: `Barang masuk ${TEST_NAME}` }).click()
    const qtyInput = page.getByLabel('Jumlah (pcs)')
    await expect(qtyInput).toBeVisible()
    await expect(async () => {
      const qtyBox = await qtyInput.boundingBox()
      expect(qtyBox).not.toBeNull()
      expect(qtyBox!.y).toBeLessThan(480)
    }).toPass()
    await qtyInput.fill('1')
    await page.getByLabel('Harga per pcs').fill('25000')
    await page.getByRole('button', { name: /Simpan barang masuk/ }).click()
    await expect(card).toContainText('20')
  } finally {
    await cleanupTestIngredient()
  }
})
