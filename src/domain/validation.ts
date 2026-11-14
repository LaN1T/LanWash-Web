// Проверки ввода — те же, что на сервере (domain/validation.go) и в Android (Validation.kt).
// Экран подсказывает заранее, окончательно проверяет сервер и отвечает понятным текстом.

export const PASSWORD_RULE = 'Используйте от 8 символов, буквы разного регистра и цифры'

export function normalizePhone(input: string) {
  const digits = input.replace(/\D/g, '')
  const national = digits.length === 11 && (digits[0] === '7' || digits[0] === '8') ? digits.slice(1) : digits
  return national.length === 10 ? `+7${national}` : `+${digits}`
}

export function isValidPhone(input: string) {
  return /^\+7\d{10}$/.test(normalizePhone(input))
}

const isLower = (char: string) => char !== char.toUpperCase() && char === char.toLowerCase()
const isUpper = (char: string) => char !== char.toLowerCase() && char === char.toUpperCase()
const isLetter = (char: string) => /\p{L}/u.test(char)
const isDigit = (char: string) => /\p{Nd}/u.test(char)
const isSpace = (char: string) => /\s/u.test(char)

/** Надёжность пароля от 0 до 4. */
export function passwordScore(password: string) {
  const chars = [...password]
  const bothCases = chars.some(isLower) && chars.some(isUpper)
  const digit = chars.some(isDigit)
  let score = chars.length >= 8 ? 1 : 0
  if (bothCases) score++
  if (digit) score++
  if (chars.some((char) => !isLetter(char) && !isDigit(char) && !isSpace(char))) score++
  if (chars.length >= 12 && digit && bothCases) score++
  return Math.min(Math.max(score, password ? 1 : 0), 4)
}

/** Пароль, который примет сервер. */
export function isValidPassword(password: string) {
  const chars = [...password]
  return chars.length >= 8 && chars.length <= 128 && passwordScore(password) >= 3 &&
    chars.some(isLetter) && chars.some(isDigit) && !chars.some(isSpace)
}

/** «08:00–22:00» (длинное тире) или «Круглосуточно». */
export function isValidWashHours(input: string) {
  if (input === 'Круглосуточно') return true
  const match = /^([0-2]\d):([0-5]\d)–([0-2]\d):([0-5]\d)$/.exec(input)
  if (!match) return false
  const [fromH, fromM, toH, toM] = match.slice(1).map(Number)
  return fromH < 24 && toH < 24 && fromH * 60 + fromM < toH * 60 + toM
}

/** Строка без управляющих символов, длина в символах (не в байтах). */
export function textLength(value: string) {
  return [...value].length
}

export function hasControl(value: string) {
  return /\p{Cc}/u.test(value)
}
