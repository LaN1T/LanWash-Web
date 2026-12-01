import { createContext, forwardRef, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import LoaderCircle from './icons/LoaderCircle'
import X from './icons/X'

export function Brand({ compact = false, business = false }: { compact?: boolean; business?: boolean }) {
  return (
    <span className="brand">
      <img className="brand-mark" src="/icons/icon-192.png" alt="" width="42" height="42" />
      {!compact && <span className="brand-name">LanWash.{business && <span className="brand-suffix">Бизнес</span>}</span>}
    </span>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  loading?: boolean
}

export function Button({ variant = 'primary', loading, disabled, children, className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`button button-${variant} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <LoaderCircle className="spin" size={19} />}
      {children}
    </button>
  )
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  icon?: ReactNode
  trailing?: ReactNode
  error?: string
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon, trailing, error, id, ...props },
  ref,
) {
  const inputId = id ?? props.name
  return (
    <label className={`field ${error ? 'field-error' : ''}`} htmlFor={inputId}>
      <span className="field-label">{label}</span>
      <span className="field-control">
        {icon && <span className="field-icon">{icon}</span>}
        <input ref={ref} id={inputId} {...props} />
        {trailing && <span className="field-trailing">{trailing}</span>}
      </span>
      {error && <span className="field-support">{error}</span>}
    </label>
  )
})

export function ErrorMessage({ children }: { children: ReactNode }) {
  if (!children) return null
  return <div className="error-message" role="alert">{children}</div>
}

export function PageLoading() {
  return (
    <div className="page-loading" aria-label="Загрузка">
      <span className="skeleton skeleton-title" />
      <span className="skeleton skeleton-card" />
      <span className="skeleton skeleton-card" />
    </div>
  )
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon}</span>
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  )
}

/** Модальное окно: закрывается по Esc и по клику мимо, пока не идёт отправка (`locked`). */
export function Dialog({ title, description, onClose, locked = false, wide = false, children, labelledBy, className = '' }: {
  title?: ReactNode
  description?: ReactNode
  onClose: () => void
  locked?: boolean
  wide?: boolean
  children?: ReactNode
  labelledBy?: string
  /** Класс окна: окно выводится в конец body, и стили экрана (например .client-screen) нужно передать ему явно. */
  className?: string
}) {
  const titleId = useId()
  const dialog = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  const lockedRef = useRef(locked)
  const pressedOnScrim = useRef(false)
  useEffect(() => { closeRef.current = onClose; lockedRef.current = locked }, [onClose, locked])
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const root = document.getElementById('root')
    const previousInert = root?.inert ?? false
    if (root) root.inert = true
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusable = () => Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])') ?? [])
      .filter((element) => element.getClientRects().length > 0)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !lockedRef.current) closeRef.current()
      if (event.key !== 'Tab') return
      const elements = focusable()
      if (elements.length === 0) {
        event.preventDefault()
        dialog.current?.focus()
        return
      }
      const first = elements[0]
      const last = elements[elements.length - 1]
      const inside = dialog.current?.contains(document.activeElement)
      if (event.shiftKey && (!inside || document.activeElement === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    focusable()[0]?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      if (root) root.inert = previousInert
      previousFocus?.focus()
    }
  }, [])
  // Окно — в конце body: внутри блока со своим z-index оно уходило бы под нижние панели.
  // Закрываем, только если и нажатие, и отпускание пришлись на фон: иначе окно закрылось бы, когда метку
  // на карте или выделение текста довели до края окна.
  return createPortal(
    <div className="modal-scrim" role="presentation" onMouseDown={(event) => { pressedOnScrim.current = event.target === event.currentTarget }}
      onClick={(event) => { if (!locked && pressedOnScrim.current && event.target === event.currentTarget) onClose() }}>
      <section ref={dialog} tabIndex={-1} className={`dialog ${wide ? 'dialog-wide' : ''} ${className}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy ?? (title ? titleId : undefined)}
        onClick={(event) => event.stopPropagation()}>
        <button type="button" className="icon-button modal-close" onClick={onClose} disabled={locked} aria-label="Закрыть"><X size={21} /></button>
        {title && <h2 id={titleId} className="dialog-title">{title}</h2>}
        {description && <p className="dialog-description">{description}</p>}
        {children}
      </section>
    </div>,
    document.body,
  )
}

/** Подтверждение необратимого действия: последствия простыми словами и кнопка, которая называет действие. */
export function ConfirmDialog({ title, children, confirm, danger = false, loading = false, onConfirm, onClose, className }: {
  title: string
  children?: ReactNode
  confirm: string
  danger?: boolean
  loading?: boolean
  onConfirm: () => void
  onClose: () => void
  className?: string
}) {
  return (
    <Dialog title={title} onClose={onClose} locked={loading} className={className}>
      {children && <div className="dialog-body">{children}</div>}
      <div className="dialog-actions">
        <Button variant="ghost" type="button" onClick={onClose} disabled={loading}>Отмена</Button>
        <Button variant={danger ? 'danger' : 'primary'} type="button" loading={loading} onClick={onConfirm}>{confirm}</Button>
      </div>
    </Dialog>
  )
}

export function StatusPill({ tone = 'neutral', children }: { tone?: 'neutral' | 'success' | 'warning' | 'error' | 'brand'; children: ReactNode }) {
  return <span className={`status-pill ${tone === 'neutral' ? '' : tone}`}>{children}</span>
}

export function SectionHeading({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return <div className="section-heading"><h2>{title}</h2>{action}</div>
}

type ToastContextValue = (message: string) => void
const ToastContext = createContext<ToastContextValue>(() => undefined)

/** Короткое сообщение о результате действия внизу экрана, как snackbar в Android. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const show = useCallback((message: string) => setToast({ id: Date.now(), message }), [])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(timer)
  }, [toast])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">{toast && <span className="toast" key={toast.id}>{toast.message}</span>}</div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
