import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { AppSnapshot } from '../../api/types'
import { atTime } from '../../domain/time'
import OwnerRevenueAnalytics from './OwnerRevenueAnalytics'

const now = atTime('2026-12-01', 12, 30)
const snapshot: AppSnapshot = {
  users: [],
  washes: [{
    id: 'wash', ownerId: 'owner', name: 'LanWash', address: '', latitude: 0, longitude: 0,
    posts: 2, freePosts: 2, rating: 5, reviewCount: 0, distanceKm: 0, hours: '08:00–22:00',
    published: true, open: true, logoPath: null, description: '', coverPath: null,
  }],
  services: [], cars: [],
  appointments: [{
    id: 'paid', userId: 'client', washId: 'wash', carId: 'car', serviceIds: [],
    startAt: atTime('2026-11-02', 10), durationMinutes: 60, total: 700, bonusSpend: 0,
    cashback: 0, status: 'COMPLETED', post: 1, completedAt: atTime('2026-11-02', 11),
    serviceQuotes: [], carTitle: 'Kia Rio', carPlate: 'А123ВС', carRegion: '77',
    subscriptionId: null, loyaltyRulesQuote: null, arrivedAt: null, cancelReason: '', walkIn: false,
  }],
  bonusLots: [], operations: [], rules: [], washApplications: [], complaints: [], employees: [],
  receiptClaims: [], subscriptions: [], networks: [], reviews: [], subscriptionPlans: [], currentUserId: null,
}

describe('owner revenue chart', () => {
  it('keeps value labels inside a left gutter instead of clipping them at the SVG edge', () => {
    const markup = renderToStaticMarkup(<OwnerRevenueAnalytics snapshot={snapshot} ownerId="owner" now={now} period={30} id="revenue" />)
    const labels = [...markup.matchAll(/<text class="owner-revenue-axis-value"([^>]*)>/g)]

    expect(labels).toHaveLength(3)
    for (const [, attributes] of labels) {
      expect(attributes).toContain('x="8"')
      expect(attributes).toContain('text-anchor="start"')
    }
  })
})
