import {
  Download,
  FolderPlus,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  Table as TableIcon,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react'
import { downloadXlsx, todayStamp } from '@shared/lib/xlsx-export'
import { useClientPaged } from '@shared/lib/use-client-paged'
import { LoadMore, Pagination } from '@shared/components/pagination'
import { MCard, appear } from '@shared/components/motion'
import { useEffect, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@shared/components/ui/alert-dialog'
import { Badge } from '@shared/components/ui/badge'
import { Button } from '@shared/components/ui/button'
import { Card } from '@shared/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@shared/components/ui/dropdown-menu'
import { Input } from '@shared/components/ui/input'
import { Switch } from '@shared/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@shared/components/ui/table'
import { supabase } from '@shared/lib/supabase'
import { rupiah } from '@shared/lib/utils'
import { MenuImage } from '@shared/components/menu-image'
import { SmartImage } from '@shared/components/smart-image'
import { isSellable, type Category, type Product } from '@shared/types/contracts'
import { CategoriesDialog } from './categories-dialog'
import { ProductForm } from './product-form'

type Props = {
  products: Product[]
  categories: Category[]
  run: (p: PromiseLike<{ error: { message: string } | null }>) => Promise<void>
  reload: () => void
  isAddingNew?: boolean
  onAddFinished?: () => void
}

const ALL = 'all'

/**
 * Katalog Menu: Mode ganda (Grid Kartu visual & Tabel Data Padat)
 * Dilengkapi dengan filter chip kategori interaktif & modal manajemen kategori terintegrasi.
 */
/** Label status menu: Habis (manual / bahan habis), sisa porsi dari stok bahan, atau Tersedia. */
const portionLabel = (p: Product) =>
  !p.is_available ? 'Habis' : p.portions === null ? 'Tersedia' : p.portions === 0 ? 'Bahan habis' : `Sisa ${p.portions} porsi`

export function MenuTab({
  products,
  categories,
  run,
  reload,
  isAddingNew = false,
  onAddFinished,
}: Props) {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [categoryModalOpen, setCategoryModalOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(ALL)
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'soldout'>('all')

  useEffect(() => {
    if (isAddingNew) {
      setEditing('new')
      onAddFinished?.()
    }
  }, [isAddingNew, onAddFinished])

  const q = query.trim().toLowerCase()
  const shown = products.filter((p) => {
    const matchesCategory = category === ALL || p.category_id === category
    const matchesSearch =
      p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)
    const matchesAvailability =
      availabilityFilter === 'all' ||
      (availabilityFilter === 'available' && isSellable(p)) ||
      (availabilityFilter === 'soldout' && !isSellable(p))

    return matchesCategory && matchesSearch && matchesAvailability
  })

  const paged = useClientPaged(shown, { pageSize: viewMode === 'grid' ? 24 : 20, resetKey: `${query}|${category}|${availabilityFilter}|${viewMode}`, append: viewMode === 'grid' })


  // ★ andalan: tampil paling atas & diberi tanda di halaman pembeli
  const toggleFeatured = (p: Product) => run(supabase.from('products').update({ is_featured: !p.is_featured }).eq('id', p.id))
  const StarButton = ({ p }: { p: Product }) => (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); void toggleFeatured(p) }}
      aria-pressed={p.is_featured}
      aria-label={p.is_featured ? `Lepas ${p.name} dari menu andalan` : `Jadikan ${p.name} menu andalan`}
      title={p.is_featured ? 'Menu andalan (ketuk untuk melepas)' : 'Jadikan menu andalan'}
      className={`inline-flex size-9 shrink-0 items-center justify-center gap-1 rounded-lg border text-sm transition-colors sm:w-auto sm:px-2.5 ${p.is_featured ? 'border-amber-400 bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200' : 'text-muted-foreground hover:bg-muted'}`}
    >
      <Star className={`size-4 ${p.is_featured ? 'fill-amber-400 text-amber-500' : ''}`} aria-hidden />
      <span className="hidden sm:inline">{p.is_featured ? 'Andalan' : 'Jadikan andalan'}</span>
    </button>
  )

  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name
  const soldOut = products.filter((p) => !isSellable(p)).length
  /** Daftar menu & harga ke Excel: cek harga massal atau cetak daftar harga. */
  const exportMenu = async () => {
    const plain = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
    await downloadXlsx(`menu-${todayStamp()}`, [{
      name: 'Menu', title: 'Daftar menu & harga', subtitle: `${products.length} menu`,
      columns: [{ header: 'Menu' }, { header: 'Kategori' }, { header: 'Harga', kind: 'rupiah' }, { header: 'SKU' }, { header: 'Status' }, { header: 'Sisa porsi', kind: 'number' }, { header: 'Andalan' }, { header: 'Pilihan varian', width: 40 }, { header: 'Deskripsi', width: 50 }],
      rows: products.map((p) => [p.name, categoryName(p.category_id) ?? '', p.price, p.sku ?? '', isSellable(p) ? 'Tersedia' : 'Habis', p.portions ?? '', p.is_featured ? 'ya' : '', p.modifiers.map((g) => `${g.name}: ${g.options.map((o) => o.name + (o.price ? ` (+${o.price})` : '')).join(', ')}`).join(' | '), plain(p.description)]),
    }])
  }

  return (
    <div className="space-y-5">
      {/* Top Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-medium tracking-tight">Katalog Menu</h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {products.length} total menu · {products.length - soldOut} aktif dijual
            {soldOut > 0 && <span className="font-semibold text-destructive"> · {soldOut} habis</span>}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center rounded-xl border bg-muted/40 p-1">
            <Button
              type="button"
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon-sm"
              onClick={() => setViewMode('grid')}
              title="Tampilan Grid Kartu"
              className={viewMode === 'grid' ? 'shadow-xs' : ''}
            >
              <LayoutGrid className="size-4" />
            </Button>
            <Button
              type="button"
              variant={viewMode === 'table' ? 'secondary' : 'ghost'}
              size="icon-sm"
              onClick={() => setViewMode('table')}
              title="Tampilan Tabel Data"
              className={viewMode === 'table' ? 'shadow-xs' : ''}
            >
              <TableIcon className="size-4" />
            </Button>
          </div>

          <Button variant="ghost" className="gap-1.5 px-2.5 text-sm" disabled={!products.length} onClick={() => void exportMenu()}>
            <Download className="size-4" aria-hidden /> Excel
          </Button>
          <Button onClick={() => setEditing('new')} className="gap-2">
            <Plus className="size-4" /> Tambah menu
          </Button>
        </div>
      </div>

      {/* Category Pills Bar & Management */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <Button
          type="button"
          size="sm"
          variant={category === ALL ? 'default' : 'outline'}
          onClick={() => setCategory(ALL)}
          className="rounded-full text-xs shrink-0"
        >
          Semua ({products.length})
        </Button>
        {categories.map((c) => {
          const count = products.filter((p) => p.category_id === c.id).length
          const isActive = category === c.id
          return (
            <Button
              key={c.id}
              type="button"
              size="sm"
              variant={isActive ? 'default' : 'outline'}
              onClick={() => setCategory(c.id)}
              className="rounded-full text-xs shrink-0"
            >
              {c.name} ({count})
            </Button>
          )
        })}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setCategoryModalOpen(true)}
          className="rounded-full text-xs shrink-0 gap-1.5 text-primary border border-dashed border-primary/40 hover:bg-primary/5"
        >
          <FolderPlus className="size-3.5" /> Kelola Kategori
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu berdasarkan nama atau SKU..."
            aria-label="Cari menu"
            className="pl-10 h-10 rounded-xl"
          />
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1 rounded-xl border bg-card p-1 text-xs">
          <button
            type="button"
            onClick={() => setAvailabilityFilter('all')}
            className={`rounded-lg px-2.5 py-1 transition ${
              availabilityFilter === 'all'
                ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setAvailabilityFilter('available')}
            className={`rounded-lg px-2.5 py-1 transition ${
              availabilityFilter === 'available'
                ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Tersedia
          </button>
          <button
            type="button"
            onClick={() => setAvailabilityFilter('soldout')}
            className={`rounded-lg px-2.5 py-1 transition ${
              availabilityFilter === 'soldout'
                ? 'bg-destructive text-white font-semibold shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Habis ({soldOut})
          </button>
        </div>
      </div>

      {/* Product Content: Grid vs Table */}
      {viewMode === 'grid' ? (
        /* Grid Mode */
        <div>
          {shown.length === 0 ? (
            <Card className="rounded-xl p-12 text-center text-muted-foreground">
              <UtensilsCrossed className="mx-auto size-10 text-muted-foreground/40 mb-3" />
              <p className="font-semibold text-foreground">Tidak ada menu yang ditemukan</p>
              <p className="text-xs text-muted-foreground mt-1">
                {products.length === 0
                  ? 'Katalog masih kosong. Klik "Tambah Menu" untuk memasukkan hidangan pertama.'
                  : 'Coba ubah kata kunci pencarian atau filter kategori Anda.'}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {paged.rows.map((p, idx) => {
                const cat = categoryName(p.category_id)
                return (
                  <MCard
                    {...appear(idx)}
                    whileTap={{ scale: 0.985 }}
                    key={p.id}
                    onClick={() => setEditing(p)}
                    className="group relative cursor-pointer gap-0 overflow-hidden rounded-xl border py-0 transition-colors hover:border-primary/40"
                  >
                    {/* Food Photo Container */}
                    <div className="relative aspect-4/3 w-full overflow-hidden bg-muted">
                      <MenuImage
                        src={p.image_url}
                        width={300}
                        alt={p.name}
                        className={`${
                          p.is_available ? '' : 'grayscale opacity-60'
                        }`}
                      />

                      {/* Top Floating Badges */}
                      <div className="absolute top-2 left-2 hidden flex-wrap gap-1 sm:flex">
                        {cat && (
                          <Badge variant="secondary" className="bg-background/90 text-[11px]">
                            {cat}
                          </Badge>
                        )}
                      </div>

                      <div className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5">
                        <Badge
                          variant={isSellable(p) ? 'outline' : 'destructive'}
                          className={`text-[11px] ${
                            isSellable(p) ? 'bg-background/80 text-emerald-600 border-emerald-500/40' : 'bg-destructive/90 text-white'
                          }`}
                        >
                          {portionLabel(p)}
                        </Badge>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="space-y-2 p-2.5 sm:space-y-3 sm:p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary sm:text-base">
                            {p.name}
                          </h3>
                          <StarButton p={p} />
                        </div>
                        <div className="mt-0.5 hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
                          <span>{p.sku ? `SKU: ${p.sku}` : 'Tanpa SKU'}</span>
                          {p.modifiers.length > 0 && (
                            <span>· {p.modifiers.length} opsi varian</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t">
                        <span className="font-mono text-sm font-medium tabular-nums text-foreground sm:text-base">
                          {rupiah(p.price)}
                        </span>

                        {/* Availability Toggle and Actions */}
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Switch
                            aria-label={`Ketersediaan ${p.name}`}
                            checked={p.is_available}
                            onCheckedChange={(on) =>
                              run(supabase.from('products').update({ is_available: on }).eq('id', p.id))
                            }
                          />

                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Aksi menu ${p.name}`}
                                />
                              }
                            >
                              <MoreHorizontal className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setEditing(p)}>
                                <Pencil className="size-3.5 mr-2" /> Ubah Menu
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => void toggleFeatured(p)}>
                                <Star className="size-3.5 mr-2" /> {p.is_featured ? 'Lepas dari andalan' : 'Jadikan andalan'}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeleting(p)}
                              >
                                <Trash2 className="size-3.5 mr-2" /> Hapus Menu
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </div>
                  </MCard>
                )
              })}
            </div>
          )}
          <LoadMore shown={paged.rows.length} total={paged.total} pageSize={paged.pageSize} onMore={paged.more} noun="menu" />
        </div>
      ) : (
        /* Table Mode */
        <Card className="rounded-xl overflow-hidden border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="pl-4">Menu</TableHead>
                <TableHead className="hidden md:table-cell">Kategori</TableHead>
                <TableHead className="text-right">Harga</TableHead>
                <TableHead className="hidden lg:table-cell">Varian / Opsi</TableHead>
                <TableHead>Ketersediaan</TableHead>
                <TableHead className="w-12 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.rows.map((p) => {
                const cat = categoryName(p.category_id)
                return (
                  <TableRow
                    key={p.id}
                    className="cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => setEditing(p)}
                  >
                    <TableCell className="pl-4">
                      <div className="flex items-center gap-3">
                        <div className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-accent">
                          {p.image_url ? (
                            <SmartImage src={p.image_url} alt="" width={44} className={p.is_available ? '' : 'grayscale'} />
                          ) : (
                            <UtensilsCrossed className="m-auto mt-3 size-5 text-primary/40" aria-hidden />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{p.sku ?? '—'}</p>
                        </div>
                        <span className="ml-auto pl-2"><StarButton p={p} /></span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {cat ? (
                        <Badge variant="secondary" className="font-normal text-xs">
                          {cat}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {rupiah(p.price)}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                      {p.modifiers.length ? `${p.modifiers.length} grup varian` : '—'}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-2">
                        <Switch
                          aria-label={`Tersedia ${p.name}`}
                          checked={p.is_available}
                          onCheckedChange={(on) =>
                            run(supabase.from('products').update({ is_available: on }).eq('id', p.id))
                          }
                        />
                        <span
                          className={`hidden text-xs sm:inline ${
                            isSellable(p) ? 'text-muted-foreground' : 'font-semibold text-destructive'
                          }`}
                        >
                          {portionLabel(p)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="pr-4" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Aksi ${p.name}`}
                            />
                          }
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditing(p)}>
                            <Pencil className="size-3.5 mr-2" /> Ubah
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => void toggleFeatured(p)}>
                            <Star className="size-3.5 mr-2" /> {p.is_featured ? 'Lepas dari andalan' : 'Jadikan andalan'}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeleting(p)}
                          >
                            <Trash2 className="size-3.5 mr-2" /> Hapus
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })}
              {shown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                    {products.length === 0
                      ? 'Belum ada menu. Klik "Tambah menu" untuk mulai.'
                      : 'Tidak ada menu yang sesuai dengan filter.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <div className="border-t px-4 pb-3">
            <Pagination page={paged.page} pageCount={paged.pageCount} total={paged.total} pageSize={paged.pageSize} onPage={paged.setPage} />
          </div>
        </Card>
      )}

      {/* Delete Confirmation Alert */}
      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus menu "{deleting?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Menu ini akan dihapus secara permanen dari katalog toko Anda.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                deleting &&
                run(supabase.from('products').delete().eq('id', deleting.id)).then(() => setDeleting(null))
              }
            >
              Hapus Permanen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Categories Management Dialog */}
      <CategoriesDialog
        open={categoryModalOpen}
        onOpenChange={setCategoryModalOpen}
        categories={categories}
        products={products}
        run={run}
      />

      {/* Product Form Drawer */}
      {editing && (
        <ProductForm
          key={editing === 'new' ? 'new' : editing.id}
          product={editing === 'new' ? null : editing}
          categories={categories}
          onDone={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
    </div>
  )
}
