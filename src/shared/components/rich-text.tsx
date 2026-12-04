import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Italic, List, ListOrdered, Redo2, Underline, Undo2, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cn } from '@shared/lib/utils'
import { isHtml, looksLikeMarkdown, markdownToHtml, normalizeRich, plainToHtml, richToPlain, sanitizeRich } from '@shared/lib/rich-text'

/** Gaya isi teks kaya: dipakai editor dan tampilan, supaya yang ditulis sama dengan yang dilihat pembeli. */
const PROSE =
  '[&_p]:my-0 [&_p+p]:mt-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_li>p]:my-0 [&_strong]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2'

/** Tampilkan deskripsi (HTML dari editor atau teks lama) dengan aman. */
export function RichText({ value, className }: { value: string; className?: string }) {
  if (!value.trim()) return null
  return <div className={cn(PROSE, className)} dangerouslySetInnerHTML={{ __html: sanitizeRich(value) }} />
}

/** Editor teks ala dokumen: tebal, miring, garis bawah, daftar poin/nomor, urungkan. */
export function RichTextEditor({
  value,
  onChange,
  placeholder,
  maxChars,
  className,
}: {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  maxChars?: number
  className?: string
}) {
  const pasteHtml = useRef<((html: string) => void) | null>(null)
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: false, code: false, codeBlock: false, blockquote: false, horizontalRule: false, link: { openOnClick: false, autolink: true } })],
    content: isHtml(value) ? value : plainToHtml(value),
    editorProps: {
      // Tempel teks Markdown (dari ChatGPT, Notion, WhatsApp, dll.): ubah jadi format rapi, bukan tanda bintang mentah
      handlePaste: (_view, event) => {
        const data = event.clipboardData
        if (!data || data.types.includes('text/html')) return false
        const text = data.getData('text/plain')
        if (!text || !looksLikeMarkdown(text)) return false
        event.preventDefault()
        pasteHtml.current?.(markdownToHtml(text))
        return true
      },
      attributes: {
        class: cn('min-h-28 px-3 py-2.5 text-base leading-relaxed outline-none', PROSE),
        'aria-label': 'Deskripsi',
        'aria-multiline': 'true',
      },
    },
    onUpdate: ({ editor: e }) => onChange(normalizeRich(e.getHTML())),
  })

  pasteHtml.current = (html) => editor?.chain().focus().insertContent(html).run()

  // nilai diganti dari luar (mis. form di-reset): samakan isi editor tanpa mengganggu saat mengetik
  useEffect(() => {
    if (!editor) return
    const current = normalizeRich(editor.getHTML())
    if (value !== current) editor.commands.setContent(isHtml(value) ? value : plainToHtml(value), { emitUpdate: false })
  }, [value, editor])

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: !!e?.isActive('bold'),
      italic: !!e?.isActive('italic'),
      underline: !!e?.isActive('underline'),
      bullet: !!e?.isActive('bulletList'),
      ordered: !!e?.isActive('orderedList'),
      canUndo: !!e?.can().undo(),
      canRedo: !!e?.can().redo(),
      empty: !!e?.isEmpty,
    }),
  })

  const chars = richToPlain(value).length
  const formatTools: { icon: LucideIcon; label: string; active?: boolean; disabled?: boolean; run: () => void }[] = editor
    ? [
        { icon: Bold, label: 'Tebal', active: state?.bold, run: () => editor.chain().focus().toggleBold().run() },
        { icon: Italic, label: 'Miring', active: state?.italic, run: () => editor.chain().focus().toggleItalic().run() },
        { icon: Underline, label: 'Garis bawah', active: state?.underline, run: () => editor.chain().focus().toggleUnderline().run() },
        { icon: List, label: 'Daftar poin', active: state?.bullet, run: () => editor.chain().focus().toggleBulletList().run() },
        { icon: ListOrdered, label: 'Daftar nomor', active: state?.ordered, run: () => editor.chain().focus().toggleOrderedList().run() },
      ]
    : []

  const historyTools: { icon: LucideIcon; label: string; disabled?: boolean; run: () => void }[] = editor
    ? [
        { icon: Undo2, label: 'Urungkan', disabled: !state?.canUndo, run: () => editor.chain().focus().undo().run() },
        { icon: Redo2, label: 'Ulangi', disabled: !state?.canRedo, run: () => editor.chain().focus().redo().run() },
      ]
    : []

  return (
    <div className={cn('w-full overflow-hidden rounded-xl border border-border bg-card transition-colors focus-within:border-foreground/35 focus-within:ring-2 focus-within:ring-ring/15', className)}>
      <div role="toolbar" aria-label="Format teks" className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/40 px-2 py-1.5">
        <div className="flex items-center gap-1">
          {formatTools.map(({ icon: Icon, label, active, disabled, run }) => (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={active}
              disabled={disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={run}
              className={cn(
                'grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-40',
                active && 'bg-background text-foreground ring-1 ring-border',
              )}
            >
              <Icon className="size-4" strokeWidth={1.75} aria-hidden />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {historyTools.map(({ icon: Icon, label, disabled, run }) => (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={label}
              disabled={disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={run}
              className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-40"
            >
              <Icon className="size-4" strokeWidth={1.75} aria-hidden />
            </button>
          ))}
        </div>
      </div>
      <div className="relative">
        {state?.empty && placeholder && <p className="pointer-events-none absolute inset-x-3 top-2.5 text-base leading-relaxed text-muted-foreground">{placeholder}</p>}
        <EditorContent editor={editor} />
      </div>
      {maxChars && (
        <p className={cn('border-t border-border/70 bg-muted/20 px-3 py-1.5 text-right font-mono text-xs tabular-nums', chars > maxChars ? 'text-destructive' : 'text-muted-foreground')}>
          {chars} / {maxChars}
        </p>
      )}
    </div>
  )
}
