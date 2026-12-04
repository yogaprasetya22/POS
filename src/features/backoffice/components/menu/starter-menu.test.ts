import { describe, expect, it } from 'vitest'
import { isHtml, richToPlain } from '@shared/lib/rich-text'
import { STARTER_MENUS } from './starter-menu'

describe('starter-menu descriptions', () => {
  it('provides rich, detailed, valid descriptions within 300 plain chars for every starter menu item', () => {
    for (const [kind, pack] of Object.entries(STARTER_MENUS)) {
      for (const [category, items] of Object.entries(pack.menu)) {
        for (const [name, price, desc] of items) {
          expect(price).toBeGreaterThan(0)
          expect(desc, `${kind}/${category}/${name} missing description`).toBeTruthy()
          expect(isHtml(desc!), `${kind}/${category}/${name} should use rich HTML`).toBe(true)
          const plain = richToPlain(desc!)
          expect(plain.length, `${kind}/${category}/${name} plain length (${plain.length})`).toBeGreaterThanOrEqual(70)
          expect(plain.length, `${kind}/${category}/${name} plain length (${plain.length}) > 300`).toBeLessThanOrEqual(300)
          expect(desc!.length, `${kind}/${category}/${name} HTML length > 3000`).toBeLessThanOrEqual(3000)
        }
      }
    }
  })
})
