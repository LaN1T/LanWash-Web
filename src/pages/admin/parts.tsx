import { useEffect, useState } from 'react'
import type { ReactNode, TextareaHTMLAttributes } from 'react'
import { mediaUrl } from '../../api/media'
import type { ApplicationStatus, OwnerCredentials } from '../../api/types'
import { applicationStatusTitle } from '../../api/types'
import { textLength } from '../../domain/validation'
import { formatPhone } from '../../utils/format'
import { Dialog, StatusPill, useToast } from '../../components/ui'
import ArrowForward from '../../components/icons/ArrowForward'
import ArrowLeft from '../../components/icons/ArrowLeft'
import Copy from '../../components/icons/Copy'
import EyeOff from '../../components/icons/EyeOff'
import ImageIcon from '../../components/icons/ImageIcon'
import Info from '../../components/icons/Info'
import LoaderCircle from '../../components/icons/LoaderCircle'
import Public from '../../components/icons/Public'
import Warning from '../../components/icons/Warning'

/** Обрезка по символам, а не по UTF-16: сервер считает длину в символах. */
export function limitText(value: string, max: number) {
  const chars = [...value]
  return chars.length > max ? chars.slice(0, max).join('') : value
}

export function digits(value: string, max: number) {
  return value.replace(/\D/g, '').slice(0, max)
}

/** Длина без пробелов по краям в пределах [min, max] — так проверяет сервер. */
export function lengthWithin(value: string, min: number, max: number) {
  const length = textLength(value.trim())
  return length >= min && length <= max
}

/** Фото с сервера; если файл не загрузился — нейтральная заглушка того же размера. */
export function MediaImage({ path, className = '' }: { path: string | null; className?: string }) {
  const src = mediaUrl(path)
  const [failed, setFailed] = useState<string | null>(null)
  if (!src || failed === src) return <span className={`admin-image-fallback ${className}`}><ImageIcon size={22} /></span>
  return <img className={className} src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)} />
}

export type Photo = { path: string; title: string }

/** Крупный просмотр фото заявки: стрелки на экране и на клавиатуре листают остальные фото. */
export function PhotoViewer({ photos, index, onIndex, onClose }: {
  photos: Photo[]
  index: number
  onIndex: (index: number) => void
  onClose: () => void
}) {
  const photo = photos[index]
  const count = photos.length
  useEffect(() => {
    if (count < 2) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') onIndex((index - 1 + count) % count)
      if (event.key === 'ArrowRight') onIndex((index + 1) % count)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, count, onIndex])
  if (!photo) return null
  const src = mediaUrl(photo.path)
  return (
    <Dialog title={photo.title} onClose={onClose} wide>
      <div className="admin-viewer">
        <MediaImage path={photo.path} />
        {count > 1 && <>
          <button type="button" className="admin-viewer-nav previous" onClick={() => onIndex((index - 1 + count) % count)} aria-label="Предыдущее фото"><ArrowLeft size={22} /></button>
          <button type="button" className="admin-viewer-nav next" onClick={() => onIndex((index + 1) % count)} aria-label="Следующее фото"><ArrowForward size={22} /></button>
        </>}
      </div>
      <div className="admin-viewer-footer">
        <span>{count > 1 ? `${index + 1} из ${count}` : ''}</span>
        {src && <a className="text-link" href={src} target="_blank" rel="noopener noreferrer">Открыть в полном размере</a>}
      </div>
    </Dialog>
  )
}

export function ApplicationStatusPill({ status }: { status: ApplicationStatus }) {
  const tone = status === 'PENDING' ? 'warning' : status === 'APPROVED' ? 'success' : 'error'
  return <StatusPill tone={tone}>{applicationStatusTitle[status]}</StatusPill>
}

export function PublicationPill({ published }: { published: boolean }) {
  return published
    ? <StatusPill tone="success"><Public size={14} />Опубликована</StatusPill>
    : <StatusPill><EyeOff size={14} />Черновик</StatusPill>
}

export function Note({ tone = 'info', children }: { tone?: 'info' | 'warning' | 'error'; children: ReactNode }) {
  const icon = tone === 'info' ? <Info size={19} /> : <Warning size={19} />
  return <div className={`admin-note ${tone}`}>{icon}<span>{children}</span></div>
}

/** Многострочное поле в стиле `Field`: подпись, ошибка под полем и счётчик символов. */
export function TextAreaField({ label, error, hint, max, value, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  value: string
  max: number
  error?: string
  hint?: string
}) {
  return (
    <label className={`field ${error ? 'field-error' : ''}`}>
      <span className="field-label">{label}</span>
      <span className="field-control admin-textarea"><textarea value={value} {...props} /></span>
      <span className="admin-field-footer">
        {error ? <span className="field-support">{error}</span> : <span className="admin-field-hint">{hint}</span>}
        <small>{textLength(value)}/{max}</small>
      </span>
    </label>
  )
}

export function SwitchRow({ label, checked, disabled, loading = false, onChange }: {
  label: string
  checked: boolean
  disabled?: boolean
  loading?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="admin-switch-row">
      <span>{label}</span>
      {loading && <LoaderCircle size={19} className="spin" />}
      <input type="checkbox" role="switch" className="admin-switch" checked={checked} disabled={disabled || loading} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

/** Логин и выданный пароль владельца с копированием. Пароль живёт только в памяти этой вкладки. */
export function CredentialCard({ credentials }: { credentials: OwnerCredentials }) {
  const toast = useToast()
  async function copy() {
    try {
      await navigator.clipboard.writeText(credentials.temporaryPassword)
      toast('Пароль скопирован')
    } catch {
      toast('Не удалось скопировать. Выделите пароль и скопируйте вручную')
    }
  }
  return (
    <div className="admin-credential">
      <span className="admin-credential-label">Вход владельца</span>
      <div>
        <span>
          <strong>{formatPhone(credentials.phone)}</strong>
          <b className="admin-password">{credentials.temporaryPassword}</b>
        </span>
        <button type="button" className="icon-button" onClick={copy} aria-label="Скопировать пароль"><Copy size={20} /></button>
      </div>
    </div>
  )
}
