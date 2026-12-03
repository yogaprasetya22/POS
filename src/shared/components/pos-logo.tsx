import { cn } from '@shared/lib/utils'

const APP_NAME = import.meta.env.VITE_APP_NAME || 'Rasco'

interface PosLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  showText?: boolean
  subtitle?: boolean
  className?: string
  textClassName?: string
}

const SIZE_CONFIG = {
  xs: { box: 'size-6 rounded-md', font: 'text-sm', sub: 'text-xs' },
  sm: { box: 'size-8 rounded-lg', font: 'text-base', sub: 'text-xs' },
  md: { box: 'size-9 rounded-lg', font: 'text-lg', sub: 'text-xs' },
  lg: { box: 'size-11 rounded-xl', font: 'text-xl', sub: 'text-xs' },
  xl: { box: 'size-14 rounded-xl', font: 'text-2xl', sub: 'text-sm' },
}

/** Tanda Rasco: selembar struk thermal dengan tepi sobek, di atas petak terakota polos. */
export function RascoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('block', className)} fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#b4502c" />
      <path d="M10 7h12v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5z" fill="#fdfbf7" />
      <path d="M13 12h6M13 15.5h6M13 19h3.5" stroke="#b4502c" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function PosLogo({
  size = 'md',
  showText = true,
  subtitle = false,
  className,
  textClassName,
}: PosLogoProps) {
  const cfg = SIZE_CONFIG[size]

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <RascoMark className={cn('shrink-0 overflow-hidden', cfg.box)} />
      {showText && (
        <div className="flex flex-col leading-none">
          <span className={cn('font-semibold text-foreground', cfg.font, textClassName)}>{APP_NAME}</span>
          {subtitle && <span className={cn('mt-1 text-muted-foreground', cfg.sub)}>Kafe &amp; kuliner</span>}
        </div>
      )}
    </div>
  )
}
