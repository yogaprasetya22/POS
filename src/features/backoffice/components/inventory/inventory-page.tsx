import { ClipboardList, Download, FileSpreadsheet, History, PackagePlus, Upload, UtensilsCrossed } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@shared/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@shared/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shared/components/ui/tabs'
import type { Product, Store } from '@shared/types/contracts'
import { IngredientPanel, PurchasePanel, WastePanel } from './actions'
import { NO_LOCATION, locationsOf, recipeUseCount, useInventory, type Ingredient } from './data'
import { downloadTemplate } from './excel'
import { ImportPanel } from './import-panel'
import { RecipeEditor } from './recipe-editor'
import { StockHistory } from './stock-history'
import { StockList } from './stock-list'
import { StockOpname } from './stock-opname'

type Tab = 'stok' | 'resep' | 'opname' | 'riwayat'
const TABS: { value: Tab; label: string; hint: string; icon: typeof History }[] = [
  { value: 'stok', label: 'Stok bahan', hint: 'Stok bahan', icon: FileSpreadsheet },
  { value: 'resep', label: 'Resep menu', hint: 'Bahan per porsi', icon: UtensilsCrossed },
  { value: 'opname', label: 'Hitung stok', hint: 'Hitung stok di rak', icon: ClipboardList },
  { value: 'riwayat', label: 'Riwayat', hint: 'Keluar-masuk stok', icon: History },
]

/** Halaman Stok bahan: 4 tab dengan satu tujuan masing-masing. */
export function InventoryPage({ store, products, onCatalogChanged }: { store: Store; products: Product[]; onCatalogChanged: () => void }) {
  const inv = useInventory()
  const [tab, setTab] = useState<Tab>('stok')
  const [buying, setBuying] = useState<{ initial?: string } | null>(null)
  const [wasting, setWasting] = useState<Ingredient | null>(null)
  const [editing, setEditing] = useState<{ item: Ingredient | null; barcode?: string } | null>(null)
  const [importing, setImporting] = useState(false)
  const [downloading, setDownloading] = useState(false)

  // stok & resep memengaruhi sisa porsi menu: muat ulang katalog juga
  const refresh = () => {
    void inv.reload()
    onCatalogChanged()
  }

  const download = async (format: 'xlsx' | 'csv') => {
    setDownloading(true)
    try {
      await downloadTemplate(store.name, inv.items, inv.recipes, inv.barcodes, products, format)
      toast.success(format === 'csv' ? 'Template CSV terunduh (2 file: bahan dan resep). Isi, simpan, lalu tekan “Import”.' : 'Template Excel terunduh. Isi, simpan, lalu tekan “Import”.')
    } catch {
      toast.error('Template gagal dibuat. Coba lagi.')
    }
    setDownloading(false)
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium sm:text-3xl">Stok bahan</h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">Stok bahan & resep. Stok berkurang otomatis saat pesanan dibayar.</p>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" className="h-10 gap-1.5 px-2 text-sm sm:h-12 sm:px-4 sm:text-base" disabled={downloading} />}>
              <Download /> {downloading ? 'Menyiapkan…' : <><span className="sm:hidden">Template</span><span className="hidden sm:inline">Unduh template</span></>}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuItem className="flex-col items-start gap-0.5 py-2.5" onClick={() => void download('xlsx')}>
                <span className="text-base font-medium">Excel (.xlsx)</span>
                <span className="text-sm text-muted-foreground">Disarankan. Ada pilihan dropdown & petunjuk.</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="flex-col items-start gap-0.5 py-2.5" onClick={() => void download('csv')}>
                <span className="text-base font-medium">CSV (.csv)</span>
                <span className="text-sm text-muted-foreground">Polos, 2 file: bahan dan resep. Tanpa dropdown.</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" className="h-10 gap-1.5 px-2 text-sm sm:h-12 sm:px-4 sm:text-base" onClick={() => setImporting(true)}>
            <Upload /> Import
          </Button>
          <Button className="h-10 gap-1.5 px-2 text-sm sm:h-12 sm:px-5 sm:text-base" disabled={inv.items.length === 0} onClick={() => setBuying({})}>
            <PackagePlus /> Barang masuk
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="gap-3 sm:gap-5">
        <TabsList variant="line" className="h-auto w-full justify-start overflow-x-auto border-b scrollbar-none">
          {TABS.map(({ value, label, hint, icon: Icon }) => (
            <TabsTrigger key={value} value={value} className="h-auto flex-none flex-col items-start gap-0 px-3 py-2 sm:px-4 sm:py-2.5">
              <span className="flex items-center gap-1.5 text-sm font-medium sm:gap-2 sm:text-base"><Icon className="size-4" aria-hidden /> {label}</span>
              <span className="hidden text-sm font-normal text-muted-foreground sm:block">{hint}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="stok">
          <StockList
            items={inv.items}
            barcodes={inv.barcodes}
            loaded={inv.loaded}
            onBuy={(id) => setBuying({ initial: id })}
            onWaste={setWasting}
            onEdit={(i) => setEditing({ item: i })}
            onNew={() => setEditing({ item: null })}
            onChanged={refresh}
            storeName={store.name}
          />
        </TabsContent>
        <TabsContent value="resep">
          <RecipeEditor products={products} items={inv.items} recipes={inv.recipes} storeId={store.id} onChanged={refresh} onNewIngredient={() => setEditing({ item: null })} />
        </TabsContent>
        <TabsContent value="opname">
          <StockOpname items={inv.items} barcodes={inv.barcodes} storeId={store.id} storeName={store.name} onDone={refresh} onNeedNewIngredient={(code) => setEditing({ item: null, barcode: code })} />
        </TabsContent>
        <TabsContent value="riwayat">
          <StockHistory items={inv.items} />
        </TabsContent>
      </Tabs>

      {buying && (
        <PurchasePanel
          items={inv.items}
          barcodes={inv.barcodes}
          storeId={store.id}
          initial={buying.initial}
          onClose={() => setBuying(null)}
          onDone={() => {
            setBuying(null)
            refresh()
          }}
          onNeedNewIngredient={(code) => {
            setBuying(null)
            setEditing({ item: null, barcode: code })
          }}
        />
      )}
      {wasting && (
        <WastePanel
          item={wasting}
          onClose={() => setWasting(null)}
          onDone={() => {
            setWasting(null)
            refresh()
          }}
        />
      )}
      {editing && (
        <IngredientPanel
          item={editing.item}
          storeId={store.id}
          barcodes={inv.barcodes}
          initialBarcode={editing.barcode}
          locations={locationsOf(inv.items).filter((l) => l !== NO_LOCATION)}
          usedIn={editing.item ? recipeUseCount(inv.recipes, editing.item.id) : 0}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null)
            refresh()
          }}
        />
      )}
      {importing && (
        <ImportPanel
          items={inv.items}
          products={products}
          onClose={() => setImporting(false)}
          onDone={() => {
            setImporting(false)
            refresh()
          }}
        />
      )}
    </div>
  )
}
