import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { Loader2, X, AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react'
import { cn } from '../../lib/cn'

// --- Button ---
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'accent'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary: 'bg-[#0F5C52] text-white hover:bg-[#0A433B] shadow-xs',
    secondary: 'bg-[#F2EDE6] text-[#1E1B18] hover:bg-[#E7E0D6]',
    outline: 'border border-[#E2D9CE] bg-white text-[#1E1B18] hover:bg-[#FAF8F5]',
    ghost: 'text-[#615950] hover:bg-[#F2EDE6] hover:text-[#1E1B18]',
    danger: 'bg-[#C43C2E] text-white hover:bg-[#A62F23] shadow-xs',
    accent: 'bg-[#D96B38] text-white hover:bg-[#BE5A2B] shadow-xs',
  }
  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm rounded-xl gap-2',
    lg: 'h-11 px-5 text-sm rounded-xl gap-2',
  }
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C52]/40',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

// --- Card ---
export function Card({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#E7E0D6] bg-white shadow-[0_1px_2px_rgba(30,27,24,0.03)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

// --- Badge ---
export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'accent'

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone
  className?: string
  children: ReactNode
}) {
  const tones: Record<BadgeTone, string> = {
    neutral: 'bg-[#F2EDE6] text-[#5C564F] border-[#E7E0D6]',
    brand: 'bg-[#E6F2F0] text-[#0F5C52] border-[#C5E3DE]',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-rose-50 text-rose-800 border-rose-200',
    info: 'bg-sky-50 text-sky-800 border-sky-200',
    accent: 'bg-[#FDF0E9] text-[#B85020] border-[#F6D5C4]',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

// --- Form Controls ---
export function FormField({
  label,
  error,
  hint,
  required,
  children,
}: {
  label: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold uppercase tracking-wide text-[#5C564F]">
        {label}
        {required && <span className="ml-0.5 text-[#C43C2E]">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-[#C43C2E]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[#7D7469]">{hint}</p>
      ) : null}
    </div>
  )
}

const inputBase =
  'w-full rounded-xl border border-[#DDD4C8] bg-white px-3.5 py-2.5 text-sm text-[#1E1B18] placeholder:text-[#9A9186] transition-colors focus:border-[#0F5C52] focus:outline-none focus:ring-2 focus:ring-[#0F5C52]/15 disabled:bg-[#F7F4EF] disabled:text-[#8E857B]'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputBase, className)} {...props} />
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputBase, 'cursor-pointer', className)} {...props}>
      {children}
    </select>
  )
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputBase, 'min-h-[88px] resize-y', className)} {...props} />
}

// --- Alert ---
export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger'
  title?: string
  children: ReactNode
  className?: string
}) {
  const styles = {
    info: { box: 'bg-sky-50 border-sky-200 text-sky-900', Icon: Info },
    success: { box: 'bg-emerald-50 border-emerald-200 text-emerald-900', Icon: CheckCircle2 },
    warning: { box: 'bg-amber-50 border-amber-200 text-amber-900', Icon: AlertTriangle },
    danger: { box: 'bg-rose-50 border-rose-200 text-rose-900', Icon: AlertCircle },
  }
  const { box, Icon } = styles[tone]
  return (
    <div className={cn('flex gap-3 rounded-xl border p-3.5 text-sm', box, className)}>
      <Icon className="h-4 w-4 shrink-0 mt-0.5" />
      <div className="space-y-1 min-w-0">
        {title && <div className="font-semibold">{title}</div>}
        <div className="text-xs sm:text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  )
}

// --- Modal ---
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  maxWidth?: string
  children: ReactNode
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B18]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'w-full rounded-2xl border border-[#E7E0D6] bg-white shadow-xl max-h-[90vh] flex flex-col overflow-hidden',
          maxWidth,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EFE9E0] px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#1E1B18]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#615950]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7D7469] hover:bg-[#F2EDE6] hover:text-[#1E1B18] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  )
}

// --- Empty State ---
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DDD4C8] bg-[#FCFBF9] px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2EDE6] text-[#0F5C52]">
        {icon}
      </div>
      <h3 className="text-base font-bold text-[#1E1B18]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#615950]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// --- Loading Skeleton ---
export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-20 animate-pulse rounded-2xl border border-[#EFE9E0] bg-[#F5F1EB]"
        />
      ))}
    </div>
  )
}

// --- Pagination ---
export function Pagination({
  page,
  pages,
  total,
  onPageChange,
}: {
  page: number
  pages: number
  total: number
  onPageChange: (nextPage: number) => void
}) {
  if (pages <= 1) return null
  return (
    <div className="flex items-center justify-between border-t border-[#EFE9E0] pt-4 text-xs text-[#615950]">
      <span>
        Page <strong className="text-[#1E1B18]">{page}</strong> of{' '}
        <strong className="text-[#1E1B18]">{pages}</strong> ({total} total)
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}

// --- Page Header ---
export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#1E1B18]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#615950]">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  )
}
