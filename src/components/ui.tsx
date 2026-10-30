import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { LoaderCircle } from './Icon'

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <img className="brand-mark" src="/icons/icon-192.png" alt="" />
      {!compact && <span className="brand-name">LanWash.</span>}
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
