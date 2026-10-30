export type Role = 'CLIENT' | 'OWNER' | 'EMPLOYEE' | 'ADMIN'

export type User = {
  id: string
  name: string
  phone: string
  role: Role
  ownerId: string | null
  washId: string | null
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
  open: boolean
  logoPath: string | null
  description: string
  coverPath: string | null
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

export type Appointment = {
  id: string
  userId: string
  washId: string
  carId: string
  serviceIds: string[]
  serviceQuotes: { id: string; name: string; price: number }[]
  startAt: number
  durationMinutes: number
  total: number
  bonusSpend: number
  cashback: number
  status: 'EXPECTED' | 'COMPLETED' | 'CANCELLED'
  post: number
  carTitle: string
  carPlate: string
  carRegion: string
  subscriptionId: string | null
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

export type LoyaltyRules = {
  ownerId: string
  cashbackPercent: number
  maxSpendPercent: number
  validityDays: number
}

export type WalletOperation = {
  id: string
  userId: string
  ownerId: string
  type: 'CASHBACK' | 'SPEND' | 'EXPIRED' | 'PAYMENT' | 'TOP_UP'
  amount: number
  createdAt: number
  description: string
  washId: string | null
}

export type ReceiptClaim = {
  id: string
  userId: string
  washId: string
  amount: number
  createdAt: number
  approved: boolean | null
  photoPath: string | null
}

export type Subscription = {
  id: string
  userId: string
  ownerId: string
  title: string
  remainingVisits: number
  totalVisits: number
  expiresAt: number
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
}

export type WashNetwork = { id: string; ownerId: string; name: string; active: boolean }

export type Payment = { id: string; status: 'pending' | 'succeeded' | 'canceled'; confirmationUrl: string }

export type AppSnapshot = {
  users: User[]
  washes: Wash[]
  services: Service[]
  cars: Car[]
  appointments: Appointment[]
  bonusLots: BonusLot[]
  rules: LoyaltyRules[]
  operations: WalletOperation[]
  receiptClaims: ReceiptClaim[]
  subscriptions: Subscription[]
  subscriptionPlans: SubscriptionPlan[]
  networks: WashNetwork[]
  currentUserId: string | null
}

export type Review = {
  id: string
  washId: string
  author: string
  rating: number
  createdAt: number
  text: string
  userId: string | null
}

export type AuthResponse = { token: string; user: User; accounts?: User[] }
