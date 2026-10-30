import type { AppSnapshot, Appointment, AuthResponse, Payment, Review, User } from './types'

const configuredUrl = (import.meta.env.VITE_API_URL?.trim() || '').replace(/\/+$/, '')
let authToken: string | null = null

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function setApiToken(token: string | null) {
  authToken = token
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`)
  let response: Response
  try {
    response = await fetch(configuredUrl + path, { ...init, headers })
  } catch {
    throw new ApiError('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.', 0)
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(
      typeof body?.error === 'string' ? body.error : 'Сервер не принял запрос. Попробуйте ещё раз.',
      response.status,
    )
  }
  return body as T
}

export const api = {
  login(phone: string, password: string, userId?: string) {
    return request<AuthResponse>('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ app: 'client', phone, password, userId }),
    })
  },
  register(name: string, phone: string, password: string) {
    return request<AuthResponse>('/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ app: 'client', name, phone, password }),
    })
  },
  logout() {
    return request<{ ok: boolean }>('/v1/auth/logout', { method: 'POST' })
  },
  snapshot() {
    return request<AppSnapshot>('/v1/snapshot')
  },
  updateProfile(name: string, phone: string) {
    return request<User>('/v1/me', { method: 'PATCH', body: JSON.stringify({ name, phone }) })
  },
  changePassword(currentPassword: string, newPassword: string) {
    return request<{ ok: boolean }>('/v1/me/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
  },
  addCar(brand: string, model: string, plate: string, region: string) {
    return request<unknown>('/v1/cars', { method: 'POST', body: JSON.stringify({ brand, model, plate, region }) })
  },
  setDefaultCar(id: string) {
    return request<{ ok: boolean }>(`/v1/cars/${encodeURIComponent(id)}/default`, { method: 'POST' })
  },
  deleteCar(id: string) {
    return request<{ ok: boolean }>(`/v1/cars/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
  reviews(washId: string) {
    return request<Review[]>(`/v1/washes/${encodeURIComponent(washId)}/reviews`)
  },
  submitReview(washId: string, rating: number, text: string) {
    return request<Review>(`/v1/washes/${encodeURIComponent(washId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, text }),
    })
  },
  async uploadReceiptPhoto(file: Blob) {
    const body = new FormData()
    body.append('kind', 'receipt')
    body.append('file', file, 'receipt.jpg')
    return request<{ id: string }>('/v1/media', { method: 'POST', body })
  },
  submitReceipt(washId: string, amount: number, photoMediaId?: string) {
    return request<unknown>('/v1/receipts', {
      method: 'POST',
      body: JSON.stringify({ washId, amount, photoMediaId }),
    })
  },
  startSubscriptionPayment(planId: string) {
    return request<Payment>('/v1/payments', {
      method: 'POST',
      body: JSON.stringify({ kind: 'subscription', planId, platform: 'web' }),
    })
  },
  paymentStatus(id: string) {
    return request<Payment>(`/v1/payments/${encodeURIComponent(id)}`)
  },
  createAppointment(washId: string, carId: string, serviceIds: string[], startAt: number, bonusSpend: number) {
    return request<Appointment>('/v1/appointments', {
      method: 'POST',
      body: JSON.stringify({ washId, carId, serviceIds, startAt, bonusSpend }),
    })
  },
  cancelAppointment(id: string) {
    return request<{ ok: boolean }>(`/v1/appointments/${encodeURIComponent(id)}/cancel`, { method: 'POST' })
  },
  useSubscription(appointmentId: string, subscriptionId: string) {
    return request<Appointment>(`/v1/appointments/${encodeURIComponent(appointmentId)}/subscription`, {
      method: 'POST',
      body: JSON.stringify({ subscriptionId }),
    })
  },
}

export type { User }
