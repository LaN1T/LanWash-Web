import { useState } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { phoneDigits, phoneText } from '../utils/phone'
import { Field } from './ui'

type PhoneFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  label: string
  icon?: ReactNode
  value: string
  onChange: (digits: string) => void
  eagerPrefix?: boolean
}

export default function PhoneField({ label, icon, value, onChange, onFocus, onBlur, eagerPrefix = false, placeholder = '+7 (900) 000-00-00', ...props }: PhoneFieldProps) {
  const [focused, setFocused] = useState(false)
  return (
    <Field {...props} label={label} icon={icon} type="tel" inputMode="tel" autoComplete={props.autoComplete ?? 'tel'} placeholder={placeholder}
      value={phoneText(value) || (focused || eagerPrefix ? '+7 (' : '')} maxLength={props.maxLength ?? 18}
      onChange={(event) => onChange(phoneDigits(event.target.value))}
      onFocus={(event) => { setFocused(true); onFocus?.(event) }}
      onBlur={(event) => { setFocused(false); onBlur?.(event) }} />
  )
}
