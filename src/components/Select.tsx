import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import Check from './icons/Check'
import ChevronDown from './icons/ChevronDown'
import { firstEnabledOption, findOptionByText, nextEnabledOption } from './selectNavigation'
import '../styles/select.css'

export type SelectOption = { value: string | number; label: string; disabled?: boolean }

type SelectProps = {
  value: string | number
  options: SelectOption[]
  onChange: (value: string) => void
  id?: string
  name?: string
  disabled?: boolean
  required?: boolean
  placeholder?: string
  className?: string
  leading?: ReactNode
  'aria-label': string
}

export default function Select({ value, options, onChange, id, name, disabled = false, required = false, placeholder = 'Выберите', className = '', leading, 'aria-label': ariaLabel }: SelectProps) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const rootRef = useRef<HTMLSpanElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLSpanElement>(null)
  const searchRef = useRef('')
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const menuId = useId()
  const selectedIndex = options.findIndex((option) => String(option.value) === String(value))
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null
  const initialIndex = selectedIndex >= 0 && !options[selectedIndex].disabled ? selectedIndex : firstEnabledOption(options, 'first')

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape, true)
    }
  }, [open])

  useEffect(() => {
    if (open) menuRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex])

  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
  }, [])

  function toggle() {
    if (open) {
      setOpen(false)
      return
    }
    searchRef.current = ''
    setActiveIndex(initialIndex)
    setOpen(true)
  }

  function choose(index: number) {
    const option = options[index]
    if (!option || option.disabled) return
    onChange(String(option.value))
    setActiveIndex(index)
    setOpen(false)
    buttonRef.current?.focus()
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex(nextEnabledOption(options, open ? activeIndex : initialIndex, direction))
      if (!open) setOpen(true)
      return
    }
    if (open && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault()
      setActiveIndex(firstEnabledOption(options, event.key === 'Home' ? 'first' : 'last'))
      return
    }
    if (open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      choose(activeIndex)
      return
    }
    if (open && event.key === 'Tab') {
      setOpen(false)
      return
    }
    if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      if (searchTimer.current) clearTimeout(searchTimer.current)
      searchRef.current += event.key
      const index = findOptionByText(options, searchRef.current, activeIndex)
      if (index >= 0) setActiveIndex(index)
      if (!open) setOpen(true)
      searchTimer.current = setTimeout(() => { searchRef.current = '' }, 700)
    }
  }

  return (
    <span className={`custom-select ${className}`} ref={rootRef}>
      {name && <input type="hidden" name={name} value={String(value)} />}
      <button ref={buttonRef} id={id} type="button" role="combobox" className="custom-select-trigger" disabled={disabled || options.length === 0}
        aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={menuId} aria-autocomplete="none"
        aria-activedescendant={open && activeIndex >= 0 ? `${menuId}-${activeIndex}` : undefined} aria-required={required || undefined}
        onClick={toggle} onKeyDown={onKeyDown}>
        {leading && <span className="custom-select-leading">{leading}</span>}
        <span className={`custom-select-value ${!selected || selected.disabled ? 'placeholder' : ''}`}>{selected?.label ?? placeholder}</span>
        <ChevronDown className={`custom-select-chevron ${open ? 'open' : ''}`} size={18} />
      </button>
      {open && (
        <span className="custom-select-menu" id={menuId} role="listbox" aria-label={ariaLabel} ref={menuRef}>
          {options.map((option, index) => (
            <button type="button" role="option" id={`${menuId}-${index}`} data-index={index} key={`${option.value}-${index}`} tabIndex={-1}
              aria-selected={String(option.value) === String(value)} disabled={option.disabled}
              className={`custom-select-option ${activeIndex === index ? 'active' : ''}`}
              onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(index)}>
              <span>{option.label}</span>{String(option.value) === String(value) && <Check size={17} />}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}
