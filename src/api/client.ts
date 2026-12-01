import type {
  Appointment,
  Car,
  AppSnapshot,
  AuthResponse,
  CashierChannel,
  ClientCard,
  ClientPass,
  Employee,
  HistoryPage,
  Media,
  ManagedClientInput,
  ManagedClientResponse,
  OwnerCredentials,
  Payment,
  PaymentQuote,
  Review,
  ReceiptClaim,
  Service,
  ScheduleResponse,
  ScheduleClientResponse,
  AvailabilityStatus,
  NetworkInvoice,
  WashNetwork,
  SessionInfo,
  SubscriptionPlan,
  User,
  WalletOperation,
  WashApplication,
  WashApplicationService,
} from './types'

// Пустой адрес — тот же домен: на app.lanwash.ru nginx передаёт /v1 серверу, в dev — прокси Vite.
// Сессия живёт в HttpOnly-cookie сервера, поэтому API должен быть на том же домене, что и приложение.
export const apiBase = (import.meta.env.VITE_API_URL?.trim() || '').replace(/\/+$/, '')

// CSRF-токен cookie-сессии: только в памяти страницы. После перезагрузки его заново выдаёт GET /v1/session.
let csrfToken: string | null = null

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export const offlineMessage = 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.'

export function setCsrfToken(token: string | null | undefined) {
  csrfToken = token ?? null
}

type RequestOptions = RequestInit & { allowNotModified?: boolean }

async function send(path: string, init: RequestOptions = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  if (typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const method = (init.method ?? 'GET').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD' && csrfToken) headers.set('X-CSRF-Token', csrfToken)
  try {
    // Ответы с личными данными не кэшируются ни браузером, ни Service Worker.
    return await fetch(apiBase + path, { ...init, headers, credentials: 'same-origin', cache: 'no-store' })
  } catch {
    throw new ApiError(offlineMessage, 0)
  }
}

async function failure(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null)
  const message = typeof body?.error === 'string' && body.error
    ? body.error
    : response.status >= 500 ? 'Сервер временно недоступен. Попробуйте ещё раз.' : 'Сервер не принял запрос. Попробуйте ещё раз.'
  return new ApiError(message, response.status)
}

async function request<T>(path: string, init?: RequestOptions): Promise<T> {
  let response = await send(path, init)
  // CSRF-токен мог устареть, если сессию обновили в другой вкладке: берём свежий и повторяем запрос один раз.
  if (response.status === 403 && csrfToken && init?.method && init.method !== 'GET') {
    const error = await failure(response.clone())
    if (error.message.startsWith('Сессия устарела')) {
      const session = await send('/v1/session')
      if (session.ok) {
        const info = (await session.json()) as SessionInfo
        setCsrfToken(info.csrfToken)
        response = await send(path, init)
      }
    }
  }
  if (!response.ok) throw await failure(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
})

const id = (value: string) => encodeURIComponent(value)

export type SnapshotResult = { snapshot: AppSnapshot; etag: string | null } | null

export const api = {
  // ---- Сессия ----
  login(app: 'client' | 'business', phone: string, password: string, userId?: string) {
    return request<AuthResponse>('/v1/auth/login', json('POST', { app, phone, password, userId, cookie: true }))
  },
  register(name: string, phone: string, password: string) {
    return request<AuthResponse>('/v1/auth/register', json('POST', { app: 'client', name, phone, password, cookie: true }))
  },
  logout() {
    return request<{ ok: boolean }>('/v1/auth/logout', json('POST'))
  },
  session() {
    return request<SessionInfo>('/v1/session')
  },
  /** Снимок с ETag: `null` — данные не изменились (304). */
  async snapshot(etag: string | null): Promise<SnapshotResult> {
    const response = await send('/v1/snapshot', { headers: etag ? { 'If-None-Match': etag } : undefined })
    if (response.status === 304) return null
    if (!response.ok) throw await failure(response)
    return { snapshot: normalizeSnapshot(await response.json()), etag: response.headers.get('ETag') }
  },
  operationsHistory(before: number | null, limit = 50) {
    return request<HistoryPage<WalletOperation>>(`/v1/history/operations?${history(before, limit)}`)
  },
  appointmentsHistory(before: number | null, limit = 50) {
    return request<HistoryPage<Appointment>>(`/v1/history/appointments?${history(before, limit)}`)
  },

  // ---- Профиль ----
  updateProfile(name: string, phone: string) {
    return request<User>('/v1/me', json('PATCH', { name, phone }))
  },
  changePassword(currentPassword: string, newPassword: string) {
    return request<{ ok: boolean }>('/v1/me/password', json('POST', { currentPassword, newPassword }))
  },

  // ---- Клиент ----
  addCar(brand: string, model: string, plate: string, region: string) {
    return request<Car>('/v1/cars', json('POST', { brand, model, plate, region }))
  },
  setDefaultCar(carId: string) {
    return request<{ ok: boolean }>(`/v1/cars/${id(carId)}/default`, json('POST'))
  },
  deleteCar(carId: string) {
    return request<{ ok: boolean }>(`/v1/cars/${id(carId)}`, json('DELETE'))
  },
  createAppointment(washId: string, carId: string, serviceIds: string[], startAt: number, bonusSpend: number) {
    return request<Appointment>('/v1/appointments', json('POST', { washId, carId, serviceIds, startAt, bonusSpend }))
  },
  cancelAppointment(appointmentId: string) {
    return request<{ ok: boolean }>(`/v1/appointments/${id(appointmentId)}/cancel`, json('POST'))
  },
  /** Пустой `subscriptionId` — оплата на мойке вместо абонемента. */
  useSubscription(appointmentId: string, subscriptionId: string) {
    return request<Appointment>(`/v1/appointments/${id(appointmentId)}/subscription`, json('POST', { subscriptionId }))
  },
  submitReceipt(washId: string, amount: number, photoMediaId?: string) {
    return request<ReceiptClaim>('/v1/receipts', json('POST', { washId, amount, photoMediaId }))
  },
  clientPass() {
    return request<ClientPass>('/v1/me/client-pass')
  },
  reviews(washId: string) {
    return request<Review[]>(`/v1/washes/${id(washId)}/reviews`)
  },
  ownerReviews() {
    return request<Review[]>('/v1/reviews')
  },
  replyReview(reviewId: string, text: string) {
    return request<Review>(`/v1/reviews/${id(reviewId)}/reply`, json('PUT', { text }))
  },
  submitReview(washId: string, rating: number, text: string) {
    return request<Review>(`/v1/washes/${id(washId)}/reviews`, json('POST', { rating, text }))
  },

  // ---- Оплата ----
  startSubscriptionPayment(planId: string) {
    return request<Payment>('/v1/payments', json('POST', { kind: 'subscription', planId }))
  },
  activateNetwork(name: string) {
    return request<WashNetwork>('/v1/network', json('POST', { name }))
  },
  createNetworkInvoice(period: 'MONTH' | 'YEAR') {
    return request<NetworkInvoice>('/v1/network-invoices', json('POST', { period }))
  },
  networkInvoices() {
    return request<NetworkInvoice[]>('/v1/network-invoices')
  },
  markNetworkInvoicePaid(invoiceId: string) {
    return request<NetworkInvoice>(`/v1/network-invoices/${id(invoiceId)}/paid`, json('POST'))
  },
  payment(paymentId: string) {
    return request<Payment>(`/v1/payments/${id(paymentId)}`)
  },

  // ---- Сотрудник ----
  setArrived(appointmentId: string, arrived: boolean) {
    return request<Appointment>(`/v1/appointments/${id(appointmentId)}/arrival`, json('POST', { arrived }))
  },
  completeAppointment(appointmentId: string, paymentChannel: CashierChannel | null, expectedQuote: PaymentQuote) {
    return request<Appointment>(`/v1/appointments/${id(appointmentId)}/complete`, json('POST', {
      paymentChannel: paymentChannel ?? undefined,
      expectedMoneyPaid: expectedQuote.moneyPaid,
      expectedQuote,
    }))
  },
  resolveClientPass(code: string) {
    return request<ClientCard>('/v1/client-passes/resolve', json('POST', { code }))
  },
  /** Постоянный QR приложений 1.4: сервер принимает его, пока включена совместимость, иначе 410. */
  legacyClient(clientId: string) {
    return request<ClientCard>(`/v1/clients/${id(clientId)}`)
  },
  completeWalkIn(client: { pass: string } | { clientId: string }, serviceIds: string[], bonusSpend: number,
    paymentChannel: CashierChannel | null, subscriptionId: string | null) {
    return request<Appointment>('/v1/walk-ins', json('POST', {
      ...client,
      serviceIds,
      bonusSpend,
      paymentChannel: paymentChannel ?? undefined,
      subscriptionId: subscriptionId ?? undefined,
    }))
  },
  decideReceipt(receiptId: string, approve: boolean) {
    return request<{ ok: boolean }>(`/v1/receipts/${id(receiptId)}/decision`, json('POST', { approve }))
  },

  // ---- Владелец ----
  updateWashProfile(washId: string, description: string, hours: string, coverMediaId?: string, logoMediaId?: string) {
    return request<{ ok: boolean }>(`/v1/washes/${id(washId)}`, json('PATCH', { description, hours, coverMediaId, logoMediaId }))
  },
  removeWashCover(washId: string) {
    return request<{ ok: boolean }>(`/v1/washes/${id(washId)}/cover`, json('DELETE'))
  },
  addService(washId: string, service: Omit<Service, 'id' | 'washId' | 'enabled'>) {
    return request<Service>(`/v1/washes/${id(washId)}/services`, json('POST', service))
  },
  updateService(serviceId: string, service: Omit<Service, 'id' | 'washId'>) {
    return request<{ ok: boolean }>(`/v1/services/${id(serviceId)}`, json('PATCH', service))
  },
  updateLoyaltyRules(cashbackPercent: number, maxSpendPercent: number, validityDays: number) {
    return request<{ ok: boolean }>('/v1/loyalty-rules', json('PUT', { cashbackPercent, maxSpendPercent, validityDays }))
  },
  createPlan(plan: Pick<SubscriptionPlan, 'title' | 'visits' | 'price' | 'validityDays' | 'maxVisitTotal'>) {
    return request<SubscriptionPlan>('/v1/subscription-plans', json('POST', plan))
  },
  updatePlan(planId: string, plan: Pick<SubscriptionPlan, 'title' | 'visits' | 'price' | 'validityDays' | 'maxVisitTotal' | 'active'>) {
    return request<SubscriptionPlan>(`/v1/subscription-plans/${id(planId)}`, json('PATCH', plan))
  },
  addEmployee(washId: string, name: string, position: string, phone: string) {
    return request<Employee>(`/v1/washes/${id(washId)}/employees`, json('POST', { name, position, phone }))
  },
  setEmployeeActive(employeeId: string, active: boolean) {
    return request<{ ok: boolean }>(`/v1/employees/${id(employeeId)}/active`, json('POST', { active }))
  },
  /** CSV операций сети: `;`, UTF-8. */
  async operationsCsv(): Promise<Blob> {
    const response = await send('/v1/operations.csv')
    if (!response.ok) throw await failure(response)
    return response.blob()
  },

  // ---- Расписание и доступность сотрудников ----
  schedule(washId: string, from: string, to: string) {
    return request<ScheduleResponse>(`/v1/washes/${id(washId)}/schedule?from=${from}&to=${to}`)
  },
  scheduleClient(washId: string, phone: string) {
    return request<ScheduleClientResponse>(`/v1/washes/${id(washId)}/clients?phone=${encodeURIComponent(phone)}`)
  },
  createManagedClient(washId: string, client: ManagedClientInput) {
    return request<ManagedClientResponse>(`/v1/washes/${id(washId)}/clients`, json('POST', client))
  },
  createManagedAppointment(washId: string, appointment: { clientId: string; carId: string; serviceIds: string[]; startAt: number; post: number }) {
    return request<Appointment>(`/v1/washes/${id(washId)}/appointments`, json('POST', appointment))
  },
  rescheduleAppointment(appointmentId: string, startAt: number, post: number) {
    return request<Appointment>(`/v1/appointments/${id(appointmentId)}/time`, json('PATCH', { startAt, post }))
  },
  setAvailability(employeeId: string, day: string, status: AvailabilityStatus, note: string, startMinute: number | null, endMinute: number | null) {
    return request<unknown>(`/v1/employees/${id(employeeId)}/availability`, json('PUT', { day, status, note, startMinute, endMinute }))
  },
  deleteAvailability(employeeId: string, day: string) {
    return request<{ ok: boolean }>(`/v1/employees/${id(employeeId)}/availability/${day}`, json('DELETE'))
  },

  // ---- Заявки на подключение мойки ----
  submitWashApplication(application: {
    contactName: string
    phone: string
    contactPhone: string
    washName: string
    address: string
    posts: number
    services: WashApplicationService[]
    logoMediaId?: string
    coverMediaId?: string
    photoMediaIds: string[]
    description: string
  }) {
    return request<WashApplication & { claimToken?: string }>('/v1/wash-applications', json('POST', application))
  },
  washApplications(ids: string[]) {
    return request<WashApplication[]>(`/v1/wash-applications?ids=${ids.map(id).join(',')}`)
  },
  claimOwnerCredentials(applicationId: string, claimToken: string) {
    return request<OwnerCredentials>(`/v1/wash-applications/${id(applicationId)}/credentials`, json('POST', { claimToken }))
  },

  // ---- Администратор ----
  resetOwnerPassword(applicationId: string) {
    return request<OwnerCredentials>(`/v1/wash-applications/${id(applicationId)}/temporary-password`, json('POST'))
  },
  updateWashApplication(applicationId: string, fields: { contactName: string; washName: string; address: string; posts: number; description: string }) {
    return request<{ ok: boolean }>(`/v1/wash-applications/${id(applicationId)}`, json('PATCH', fields))
  },
  decideWashApplication(applicationId: string, decision: { approve: boolean; reason?: string; latitude?: number; longitude?: number }) {
    return request<{ ok: boolean }>(`/v1/wash-applications/${id(applicationId)}/decision`, json('POST', decision))
  },
  adminUpdateWash(washId: string, fields: { name: string; address: string; latitude: number; longitude: number; posts: number; hours: string; description: string }) {
    return request<{ ok: boolean }>(`/v1/admin/washes/${id(washId)}`, json('PATCH', fields))
  },
  setWashPublished(washId: string, published: boolean) {
    return request<{ ok: boolean }>(`/v1/washes/${id(washId)}/published`, json('POST', { published }))
  },
  resolveComplaint(complaintId: string) {
    return request<{ ok: boolean }>(`/v1/complaints/${id(complaintId)}/resolve`, json('POST'))
  },

  // ---- Фото ----
  uploadMedia(kind: 'logo' | 'cover' | 'application' | 'receipt', file: Blob, name = 'photo.jpg') {
    const body = new FormData()
    body.append('kind', kind)
    body.append('file', file, name)
    return request<Media>('/v1/media', { method: 'POST', body })
  },
}

function history(before: number | null, limit: number) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (before !== null) params.set('before', String(before))
  return params.toString()
}

const emptySnapshot: AppSnapshot = {
  users: [],
  washes: [],
  services: [],
  cars: [],
  appointments: [],
  bonusLots: [],
  operations: [],
  rules: [],
  washApplications: [],
  complaints: [],
  employees: [],
  receiptClaims: [],
  subscriptions: [],
  networks: [],
  reviews: [],
  subscriptionPlans: [],
  currentUserId: null,
}

/** Сервер не присылает пустые списки некоторых ролей: дополняем, чтобы экраны не проверяли каждое поле. */
function normalizeSnapshot(raw: Partial<AppSnapshot>): AppSnapshot {
  const snapshot = { ...emptySnapshot }
  for (const key of Object.keys(emptySnapshot) as (keyof AppSnapshot)[]) {
    const value = raw[key]
    if (key === 'currentUserId') snapshot.currentUserId = typeof value === 'string' ? value : null
    else if (Array.isArray(value)) (snapshot as Record<string, unknown>)[key] = value
  }
  return snapshot
}
