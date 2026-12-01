// Модели ответа API. Совпадают с моделями Android-приложения (domain/Models.kt): одинаковые поля и значения.
// Сервер может добавлять поля — лишние игнорируются.

export type Role = 'CLIENT' | 'OWNER' | 'EMPLOYEE' | 'ADMIN'

export const roleTitle: Record<Role, string> = {
  CLIENT: 'Клиент',
  OWNER: 'Владелец',
  EMPLOYEE: 'Сотрудник',
  ADMIN: 'Администратор',
}

export type User = {
  id: string
  name: string
  phone: string
  role: Role
  ownerId: string | null
  washId: string | null
  guest?: boolean
}

export type Wash = {
  id: string
  ownerId: string
  name: string
  address: string
  latitude: number
  longitude: number
  posts: number
  freePosts: number
  rating: number
  reviewCount: number
  distanceKm: number
  hours: string
  contactPhone?: string
  published: boolean
  open: boolean
  logoPath: string | null
  description: string
  coverPath: string | null
}

export type Review = {
  id: string
  washId: string
  author: string
  rating: number
  createdAt: number
  text: string
  /** Заполнен только у собственного отзыва клиента. */
  userId: string | null
  replyText: string
  replyAt: number | null
  replyBy: string
}

export type Service = {
  id: string
  washId: string
  name: string
  description: string
  price: number
  durationMinutes: number
  extra: boolean
  enabled: boolean
}

export type Car = {
  id: string
  userId: string
  brand: string
  model: string
  plate: string
  region: string
  isDefault: boolean
}

export type AppointmentStatus = 'EXPECTED' | 'COMPLETED' | 'CANCELLED'

export const appointmentStatusTitle: Record<AppointmentStatus, string> = {
  EXPECTED: 'Ожидается',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
}

/** Причина отмены записи. Пустая строка — запись отменена до появления причин. */
export type CancelReason = '' | 'CLIENT' | 'WASH' | 'NO_SHOW' | 'EXPIRED'

/** Без отметки «Заехал в бокс» запись отменяется через столько минут после начала. */
export const NO_SHOW_MINUTES = 20

export type BookedService = { id: string; name: string; price: number }

export type Appointment = {
  id: string
  userId: string
  washId: string
  carId: string
  serviceIds: string[]
  startAt: number
  durationMinutes: number
  total: number
  bonusSpend: number
  cashback: number
  status: AppointmentStatus
  post: number
  completedAt: number | null
  serviceQuotes: BookedService[]
  carTitle: string
  carPlate: string
  carRegion: string
  subscriptionId: string | null
  loyaltyRulesQuote: LoyaltyRules | null
  /** Когда сотрудник отметил «Заехал в бокс». */
  arrivedAt: number | null
  cancelReason: CancelReason
  /** Визит без записи по личному QR клиента: без поста и автомобиля. */
  walkIn: boolean
}

export type BonusLot = {
  id: string
  userId: string
  ownerId: string
  amount: number
  remaining: number
  expiresAt: number
  createdAt: number
}

export type OperationType = 'CASHBACK' | 'SPEND' | 'EXPIRED' | 'PAYMENT' | 'TOP_UP'

export const operationTitle: Record<OperationType, string> = {
  CASHBACK: 'Кешбэк',
  SPEND: 'Списание бонусов',
  EXPIRED: 'Срок истёк',
  PAYMENT: 'Оплата',
  TOP_UP: 'Пополнение',
}

export type PaymentChannel =
  | 'UNKNOWN'
  | 'APPLICATION'
  | 'TERMINAL'
  | 'CASHIER'
  | 'CASH'
  | 'CASHIER_CARD'
  | 'SUBSCRIPTION'
  | 'RECEIPT'
  | 'SYSTEM'

export const paymentChannelTitle: Record<PaymentChannel, string> = {
  UNKNOWN: 'Не указан',
  APPLICATION: 'Приложение',
  TERMINAL: 'Терминал',
  CASHIER: 'Касса',
  CASH: 'Наличные',
  CASHIER_CARD: 'Карта на кассе',
  SUBSCRIPTION: 'Абонемент',
  RECEIPT: 'Чек',
  SYSTEM: 'Система',
}

/** Способы оплаты на кассе. Запись Android проводит как «Касса»; в визите без записи кассир выбирает из трёх. */
export type CashierChannel = 'CASHIER' | 'CASH' | 'CASHIER_CARD'

export type WalletOperation = {
  id: string
  userId: string
  ownerId: string
  type: OperationType
  amount: number
  createdAt: number
  description: string
  sourceId: string
  washId: string | null
  actorUserId: string | null
  paymentChannel: PaymentChannel
}

export type LoyaltyRules = {
  ownerId: string
  cashbackPercent: number
  maxSpendPercent: number
  validityDays: number
}

export type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export const applicationStatusTitle: Record<ApplicationStatus, string> = {
  PENDING: 'На рассмотрении',
  APPROVED: 'Одобрена',
  REJECTED: 'Отклонена',
}

export type WashApplicationService = {
  name: string
  price: number
  description: string
  extra: boolean
  durationMinutes: number
}

export type WashApplication = {
  id: string
  contactName: string
  phone: string
  contactPhone?: string
  washName: string
  address: string
  posts: number
  services: WashApplicationService[]
  logoPath: string | null
  photoPaths: string[]
  status: ApplicationStatus
  rejectionReason: string
  createdAt: number
  latitude: number | null
  longitude: number | null
  washId: string | null
  existingOwnerId: string | null
  description: string
  coverPath: string | null
  /** Заявка одобрена, пароль нового владельца ещё не выдан и не истёк. */
  credentialsReady: boolean
}

/** Логин и временный пароль нового владельца. Показываются один раз и хранятся только в памяти. */
export type OwnerCredentials = { phone: string; temporaryPassword: string }

export type Complaint = {
  id: string
  washId: string
  title: string
  description: string
  createdAt: number
  resolved: boolean
}

export type Employee = {
  id: string
  ownerId: string
  washId: string
  name: string
  position: string
  active: boolean
  phone: string
  userId: string
  /** Выданный пароль: владелец видит его, пока сотрудник не сменит пароль. */
  temporaryPassword: string
}

export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE'

export type EmployeeAvailability = {
  employeeId: string
  day: number
  status: AvailabilityStatus
  startMinute: number | null
  endMinute: number | null
  note: string
  updatedAt: number
  updatedBy: string
}

export type ScheduleResponse = {
  wash: Wash
  appointments: Appointment[]
  employees: Employee[]
  availability: EmployeeAvailability[]
  users: User[]
  cars: Car[]
  services: Service[]
}

export type ScheduleClientResponse = { user: User | null; cars: Car[] }

export type ManagedClientInput = { name: string; phone: string; brand: string; model: string; plate: string; region: string }
export type ManagedClientResponse = { user: User; cars: Car[] }

export type ReceiptClaim = {
  id: string
  userId: string
  washId: string
  amount: number
  createdAt: number
  approved: boolean | null
  photoPath: string | null
  approvedAt: number | null
  cashback: number
}

export type Subscription = {
  id: string
  userId: string
  ownerId: string
  title: string
  remainingVisits: number
  expiresAt: number
  planId: string | null
  totalVisits: number
  /** Абонемент покрывает одну основную услугу без дополнительных не дороже этой суммы, ₽. */
  maxVisitTotal: number
}

export type SubscriptionPlan = {
  id: string
  ownerId: string
  title: string
  visits: number
  price: number
  validityDays: number
  maxVisitTotal: number
  active: boolean
  createdAt: number
}

export const MAX_ACTIVE_PLANS = 10

export type NetworkPeriod = 'TRIAL' | 'MONTH' | 'YEAR' | 'ONE_TIME'

export type WashNetwork = {
  id: string
  ownerId: string
  name: string
  price: number
  washCount: number
  createdAt: number
  active: boolean
  validUntil: number
  billingPeriod: NetworkPeriod
}

export type NetworkInvoice = {
  id: string
  networkId: string
  ownerId: string
  period: 'MONTH' | 'YEAR'
  amount: number
  washCount: number
  status: 'REQUESTED' | 'PAID'
  createdAt: number
  paidAt: number | null
}

export type AppSnapshot = {
  users: User[]
  washes: Wash[]
  services: Service[]
  cars: Car[]
  appointments: Appointment[]
  bonusLots: BonusLot[]
  operations: WalletOperation[]
  rules: LoyaltyRules[]
  washApplications: WashApplication[]
  complaints: Complaint[]
  employees: Employee[]
  receiptClaims: ReceiptClaim[]
  subscriptions: Subscription[]
  networks: WashNetwork[]
  reviews: Review[]
  subscriptionPlans: SubscriptionPlan[]
  currentUserId: string | null
}

/** Страница истории старше снимка: `next` — курсор следующей страницы, `null` — дальше ничего нет. */
export type HistoryPage<T> = { items: T[]; next: number | null }

/** Личный QR клиента для кассы: `lanwash:pass:<userId>.<ГГГГММДД>.<подпись>`. Хранится только в памяти. */
export type ClientPass = { code: string; validUntil: number }

/** Клиент по личному QR — для визита без записи на кассе. */
export type ClientCard = {
  users: User[]
  bonusLots: BonusLot[]
  subscriptions: Subscription[]
  appointments: Appointment[]
}

/** Расчёт оплаты визита: сервер сверяет его со своим и при расхождении отвечает 409. */
export type PaymentQuote = {
  moneyPaid: number
  bonusSpend: number
  cashback: number
  subscription: boolean
  subscriptionId: string | null
}

export type PaymentStatus = 'pending' | 'succeeded' | 'canceled'

export type Payment = {
  id: string
  kind: 'subscription' | 'network'
  status: PaymentStatus
  amount: number
  description: string
  confirmationUrl: string
  provider: string
  resultId?: string | null
}

export type SessionInfo = { user: User; csrfToken?: string }

export type AuthResponse = { user?: User; csrfToken?: string; accounts?: User[] }

export type Media = { id: string; path: string }
