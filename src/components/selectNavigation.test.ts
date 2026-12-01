import { describe, expect, it } from 'vitest'
import { firstEnabledOption, findOptionByText, nextEnabledOption } from './selectNavigation'

const options = [
  { label: 'Первая', disabled: true },
  { label: 'Вторая' },
  { label: 'Третья' },
  { label: 'Четвёртая', disabled: true },
  { label: 'Пятая' },
]

describe('select option navigation', () => {
  it('skips disabled options in both directions', () => {
    expect(nextEnabledOption(options, 1, 1)).toBe(2)
    expect(nextEnabledOption(options, 2, 1)).toBe(4)
    expect(nextEnabledOption(options, 4, -1)).toBe(2)
  })

  it('starts from the first enabled option and stops at boundaries', () => {
    expect(nextEnabledOption(options, -1, 1)).toBe(1)
    expect(nextEnabledOption(options, 4, 1)).toBe(4)
    expect(nextEnabledOption(options, 1, -1)).toBe(1)
    expect(firstEnabledOption(options, 'first')).toBe(1)
    expect(firstEnabledOption(options, 'last')).toBe(4)
    expect(firstEnabledOption([], 'first')).toBe(-1)
    expect(firstEnabledOption([{ label: 'Нет', disabled: true }], 'first')).toBe(-1)
  })

  it('finds options by a case-insensitive prefix and can continue after the current one', () => {
    expect(findOptionByText([{ label: 'Kia Rio' }, { label: 'Kia Ceed' }, { label: 'Volvo' }], 'kia')).toBe(0)
    expect(findOptionByText([{ label: 'Kia Rio' }, { label: 'Kia Ceed' }, { label: 'Volvo' }], 'kia', 0)).toBe(1)
    expect(findOptionByText([{ label: 'Kia Rio' }], 'bmw')).toBe(-1)
  })
})
