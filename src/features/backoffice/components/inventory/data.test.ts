import { describe, expect, it } from 'vitest'
import { costInputDecimals, isBulkUnit, levelOf, onlyNum, quickStockSteps, stepStock, type Ingredient } from './data'

const makeIng = (patch: Partial<Ingredient> = {}): Ingredient => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Rokok Aroma Bold',
  unit: 'pcs',
  stock: 0,
  min_stock: 5,
  cost: 25000,
  is_active: true,
  location: '',
  purchase_unit: '',
  purchase_factor: 1,
  ...patch,
})

describe('inventory helpers', () => {
  it('onlyNum menerima koma desimal dan membuang huruf/titik berlebih', () => {
    expect(onlyNum('12abc')).toBe('12')
    expect(onlyNum('1,5')).toBe('1.5')
    expect(onlyNum('1.2.3')).toBe('1.23')
  })

  it('menentukan status stok habis, hampir habis, dan aman', () => {
    expect(levelOf(makeIng({ stock: 0, min_stock: 5 }))).toBe('out')
    expect(levelOf(makeIng({ stock: 5, min_stock: 5 }))).toBe('low')
    expect(levelOf(makeIng({ stock: 6, min_stock: 5 }))).toBe('ok')
  })

  it('membedakan satuan curah vs satuan utuh untuk langkah tambah dan desimal harga', () => {
    expect(isBulkUnit('gram')).toBe(true)
    expect(isBulkUnit('ml')).toBe(true)
    expect(isBulkUnit('pcs')).toBe(false)

    expect(quickStockSteps('pcs')).toEqual([5, 10, 20])
    expect(quickStockSteps('gram')).toEqual([100, 500, 1000])

    expect(costInputDecimals('pcs', 25000)).toBe(0)
    expect(costInputDecimals('pcs', 1502.98)).toBe(2)
    expect(costInputDecimals('gram', 17)).toBe(2)
  })

  it('stepStock menambah/mengurangi tanpa turun di bawah nol dan bebas float drift', () => {
    expect(stepStock('', 5)).toBe('5')
    expect(stepStock('0', -1)).toBe('0')
    expect(stepStock('0.1', 1)).toBe('1.1')
    expect(stepStock('20', -1)).toBe('19')
  })
})
