import { describe, expect, it } from 'vitest'
import { phoneDigits, phoneText } from './phone'

describe('phone mask', () => {
  it('formats Russian numbers with spaces and punctuation', () => {
    expect(phoneText('9000000004')).toBe('+7 (900) 000-00-04')
    expect(phoneDigits('+7 (900) 000-00-04')).toBe('9000000004')
  })

  it('accepts 8 as the national prefix and limits input to ten digits', () => {
    expect(phoneDigits('8 905 324-23-42')).toBe('9053242342')
    expect(phoneDigits('890532423424324324')).toBe('9053242342')
    expect(phoneDigits('+7 (')).toBe('')
  })

  it('keeps partially entered numbers readable', () => {
    expect(phoneText('900')).toBe('+7 (900')
    expect(phoneText('9000')).toBe('+7 (900) 0')
    expect(phoneText('9000000')).toBe('+7 (900) 000-0')
  })
})
