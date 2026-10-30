export function phoneDigits(value: string) {
  let digits = value.replace(/\D/g, '')
  const hasMaskPrefix = value.trimStart().startsWith('+7')
  if ((hasMaskPrefix || digits.length > 10) && (digits[0] === '7' || digits[0] === '8')) {
    digits = digits.slice(1)
  }
  return digits.slice(0, 10)
}

export function phoneText(digits: string) {
  if (!digits) return ''
  const part = (from: number, to: number) => digits.slice(from, to)
  let text = '+7 (' + part(0, 3)
  if (digits.length > 3) text += ') ' + part(3, 6)
  if (digits.length > 6) text += '-' + part(6, 8)
  if (digits.length > 8) text += '-' + part(8, 10)
  return text
}
