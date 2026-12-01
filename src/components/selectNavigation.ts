export type SelectOptionState = { label: string; disabled?: boolean }

export function firstEnabledOption(options: SelectOptionState[], edge: 'first' | 'last') {
  const direction = edge === 'first' ? 1 : -1
  const start = edge === 'first' ? 0 : options.length - 1
  for (let index = start; index >= 0 && index < options.length; index += direction) {
    if (!options[index].disabled) return index
  }
  return -1
}

export function nextEnabledOption(options: SelectOptionState[], current: number, direction: number) {
  if (current < 0) return firstEnabledOption(options, direction >= 0 ? 'first' : 'last')
  for (let index = current + direction; index >= 0 && index < options.length; index += direction) {
    if (!options[index]?.disabled) return index
  }
  return current >= 0 && current < options.length && !options[current].disabled ? current : firstEnabledOption(options, 'first')
}

export function findOptionByText(options: SelectOptionState[], query: string, after = -1) {
  const normalized = query.trim().toLocaleLowerCase('ru-RU')
  if (!normalized) return -1
  for (let offset = 1; offset <= options.length; offset++) {
    const index = (after + offset + options.length) % options.length
    if (!options[index].disabled && options[index].label.toLocaleLowerCase('ru-RU').startsWith(normalized)) return index
  }
  return -1
}
