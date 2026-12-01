import { describe, expect, it } from 'vitest'
import { bookingLayout } from './bookingLayout'

describe('schedule booking content', () => {
  it('uses compact text for appointments up to 45 minutes', () => {
    expect(bookingLayout(30)).toEqual({ compact: true, showCar: false })
    expect(bookingLayout(45)).toEqual({ compact: true, showCar: false })
  })

  it('keeps regular text but hides the car when it cannot fit', () => {
    expect(bookingLayout(60)).toEqual({ compact: false, showCar: false })
    expect(bookingLayout(89)).toEqual({ compact: false, showCar: false })
  })

  it('shows all details when there is enough room', () => {
    expect(bookingLayout(90)).toEqual({ compact: false, showCar: true })
    expect(bookingLayout(120)).toEqual({ compact: false, showCar: true })
  })
})
