import { describe, expect, it } from 'vitest'
import { formatShift, startOfWeek, validateShiftMinutes, weekDayKeys } from './workSchedule'

describe('weekly work schedule', () => {
  it('starts the week on Monday in wash time', () => {
    const monday = startOfWeek(Date.parse('2026-12-03T12:00:00Z'))
    expect(weekDayKeys(monday)).toEqual([
      '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
    ])
  })

  it('formats explicit shifts, days off and unset days differently', () => {
    expect(formatShift(undefined)).toBe('Не задано')
    expect(formatShift({ status: 'UNAVAILABLE', startMinute: null, endMinute: null })).toBe('Выходной')
    expect(formatShift({ status: 'AVAILABLE', startMinute: null, endMinute: null })).toBe('Весь день')
    expect(formatShift({ status: 'AVAILABLE' })).toBe('Весь день')
    expect(formatShift({ status: 'AVAILABLE', startMinute: 540, endMinute: 1080 })).toBe('09:00–18:00')
  })

  it('requires a positive interval within one day', () => {
    expect(validateShiftMinutes(540, 1080)).toBe('')
    expect(validateShiftMinutes(1080, 540)).toBe('Начало смены должно быть раньше конца')
    expect(validateShiftMinutes(540, 540)).toBe('Начало смены должно быть раньше конца')
    expect(validateShiftMinutes(-1, 540)).toBe('Укажите время в пределах одних суток')
    expect(validateShiftMinutes(540, 1441)).toBe('Укажите время в пределах одних суток')
  })
})
