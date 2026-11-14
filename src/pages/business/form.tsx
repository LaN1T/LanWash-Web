import { useId } from 'react'
import type { ComponentProps, ReactNode, TextareaHTMLAttributes } from 'react'
import { Field } from '../../components/ui'
import Plus from '../../components/icons/Plus'
import Remove from '../../components/icons/Remove'
import { ACCEPTED_IMAGES } from '../../utils/images'
import { useObjectUrl } from '../../hooks/useObjectUrl'
import '../../styles/business.css'

// Поля форм бизнес-экранов, которых нет в общих компонентах: многострочный текст, переключатель,
// чипы, числовое поле с единицей, счётчик и подсказка «Осталось: …», как LwMissingHint в Android.

export function TextArea({ label, hint, error, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  hint?: string
  error?: string
}) {
  const id = useId()
  return (
    <label className={`field ${error ? 'field-error' : ''}`} htmlFor={id}>
      <span className="field-label">{label}</span>
      <span className="field-control text-area-control"><textarea id={id} rows={3} {...props} /></span>
      {error ? <span className="field-support">{error}</span> : hint && <span className="form-hint">{hint}</span>}
    </label>
  )
}

/** Однострочное поле с подсказкой под ним (у общего Field есть только ошибка). */
export function HintedField({ hint, id, ...props }: ComponentProps<typeof Field> & { hint?: string }) {
  const ownId = useId()
  return (
    <div className="hinted-field">
      <Field id={id ?? ownId} {...props} />
      {!props.error && hint && <span className="form-hint">{hint}</span>}
    </div>
  )
}

/** Целое число без знаков: цена, минуты, дни. */
export function NumberField({ label, value, onValue, digits, suffix, hint, error, disabled }: {
  label: string
  value: string
  onValue: (value: string) => void
  digits: number
  suffix?: string
  hint?: string
  error?: string
  disabled?: boolean
}) {
  return (
    <HintedField label={label} value={value} inputMode="numeric" autoComplete="off" disabled={disabled} hint={hint} error={error}
      onChange={(event) => onValue(event.target.value.replace(/\D/g, '').slice(0, digits))}
      trailing={suffix ? <span className="field-suffix">{suffix}</span> : undefined} />
  )
}

export function Toggle({ label, description, checked, onChange, disabled }: {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <label className={`toggle-row ${disabled ? 'disabled' : ''}`} htmlFor={id}>
      <span><strong>{label}</strong>{description && <small>{description}</small>}</span>
      <input id={id} className="switch" type="checkbox" role="switch" checked={checked} disabled={disabled}
        onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

export function Chip({ selected, onClick, disabled, children }: { selected: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return <button type="button" className={`chip ${selected ? 'selected' : ''}`} aria-pressed={selected} disabled={disabled} onClick={onClick}>{children}</button>
}

export function Segmented<T extends string | boolean>({ label, options, value, onChange, disabled }: {
  label: string
  options: { value: T; title: string }[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button type="button" key={String(option.value)} className={option.value === value ? 'active' : ''} aria-pressed={option.value === value}
          disabled={disabled} onClick={() => onChange(option.value)}>{option.title}</button>
      ))}
    </div>
  )
}

/** Пояснение с иконкой, как LwNote в Android: нейтральное, важное, предупреждение или ошибка. */
export function Note({ tone = 'neutral', icon, children }: { tone?: 'neutral' | 'brand' | 'warning' | 'error' | 'success'; icon: ReactNode; children: ReactNode }) {
  return <div className={`info-note ${tone}`}>{icon}<span>{children}</span></div>
}

/** Чего не хватает, чтобы продолжить: «Осталось: название, цена». */
export function MissingHint({ missing }: { missing: string[] }) {
  if (!missing.length) return null
  return <p className="missing-hint">Осталось: {missing.join(', ')}</p>
}

/** Кнопка выбора фото. Поле файла лежит поверх кнопки: так работают и клавиатура, и экранный диктор. */
export function PickImageButton({ label, icon, multiple = false, disabled, variant = 'secondary', onFiles }: {
  label: string
  icon?: ReactNode
  multiple?: boolean
  disabled?: boolean
  variant?: 'secondary' | 'outline'
  onFiles: (files: File[]) => void
}) {
  return (
    <label className={`button button-${variant} pick-image ${disabled ? 'disabled' : ''}`}>
      {icon}{label}
      <input type="file" accept={ACCEPTED_IMAGES} multiple={multiple} disabled={disabled} aria-label={label}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          if (files.length) onFiles(files)
        }} />
    </label>
  )
}

/** Плитка «Добавить» в сетке фото. */
export function AddPhotoTile({ disabled, onFiles }: { disabled?: boolean; onFiles: (files: File[]) => void }) {
  return (
    <label className={`add-photo-tile ${disabled ? 'disabled' : ''}`}>
      <Plus size={22} />
      <span>Добавить</span>
      <input type="file" accept={ACCEPTED_IMAGES} multiple disabled={disabled} aria-label="Добавить фото"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          if (files.length) onFiles(files)
        }} />
    </label>
  )
}

/** Превью выбранного файла; адрес освобождается, когда файл убрали или экран закрыли. */
export function BlobImage({ blob, alt }: { blob: Blob; alt: string }) {
  const url = useObjectUrl(blob)
  return url ? <img src={url} alt={alt} /> : null
}

export const isAcceptedImage =(file: Blob) => ACCEPTED_IMAGES.split(',').includes(file.type)

export const imageTypeError = 'Выберите фото в формате JPEG, PNG или WebP'

export function Stepper({ value, min, max, onChange, label, disabled }: {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  label: string
  disabled?: boolean
}) {
  return (
    <div className="stepper">
      <button type="button" className="icon-button" aria-label={`${label}: меньше`} disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}><Remove size={20} /></button>
      <output aria-live="polite" aria-label={label}>{value}</output>
      <button type="button" className="icon-button" aria-label={`${label}: больше`} disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}><Plus size={20} /></button>
    </div>
  )
}
