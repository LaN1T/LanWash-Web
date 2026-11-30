import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payment } from '../api/types'
import { forgetPayment, openPayment, paymentReturnPath } from './payments'

const values = new Map<string, string>()
const assign = vi.fn()
const session = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => { values.set(key, value) },
  removeItem: (key: string) => { values.delete(key) },
}

function payment(confirmationUrl: string): Payment {
  return { id: 'payment-1', kind: 'subscription', status: 'pending', amount: 1000, description: 'Абонемент', confirmationUrl, provider: 'yookassa' }
}

describe('payment navigation', () => {
  beforeEach(() => {
    values.clear()
    assign.mockClear()
    vi.stubGlobal('window', { location: { origin: 'https://app.lanwash.ru', assign } })
    vi.stubGlobal('sessionStorage', session)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('opens only the payment provider or own HTTPS gateway', () => {
    openPayment(payment('https://checkout.yookassa.ru/pay/123'), '/wallet')
    expect(assign).toHaveBeenCalledWith('https://checkout.yookassa.ru/pay/123')
    openPayment(payment('https://app.lanwash.ru/pay/test/payment-1'), '/wallet')
    expect(assign).toHaveBeenCalledWith('https://app.lanwash.ru/pay/test/payment-1')
  })

  it('rejects phishing and non-HTTPS payment links', () => {
    expect(() => openPayment(payment('https://phishing.example/pay'), '/wallet')).toThrow('неверную ссылку')
    expect(() => openPayment(payment('http://yookassa.ru/pay'), '/wallet')).toThrow('неверную ссылку')
    expect(assign).not.toHaveBeenCalled()
  })

  it('allows HTTP only on the local test server', () => {
    openPayment(payment('http://127.0.0.1:8080/pay/test/payment-1'), '/wallet')
    expect(assign).toHaveBeenCalledWith('http://127.0.0.1:8080/pay/test/payment-1')
  })

  it('returns only to an internal path for the same payment', () => {
    openPayment(payment('https://checkout.yookassa.ru/pay/123'), '/owner/network')
    expect(paymentReturnPath('payment-1', '/owner')).toBe('/owner/network')
    expect(paymentReturnPath('other-payment', '/owner')).toBe('/owner')
    forgetPayment()
    expect(paymentReturnPath('payment-1', '/owner')).toBe('/owner')
  })
})
