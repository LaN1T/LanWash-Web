import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Wash } from '../../api/types'
import { defaultRules } from '../../domain/loyalty'
import WashDetailsView from './WashDetailsView'

const wash: Wash = {
  id: 'preview', ownerId: 'owner', name: 'Чистый кузов', address: 'Москва, Лесная, 12',
  latitude: 0, longitude: 0, posts: 2, freePosts: 2, rating: 0, reviewCount: 0,
  distanceKm: 0, hours: '08:00–22:00', contactPhone: '+79000000000', published: false,
  open: true, logoPath: null, description: 'Самообслуживание', coverPath: null,
}

describe('client wash preview', () => {
  it('renders the complete client card with empty reviews and without loading data', () => {
    const html = renderToStaticMarkup(
      <WashDetailsView wash={wash} rules={defaultRules('owner')} bonus={0} free={2} preview services={[{
        id: 'service', washId: wash.id, name: 'Комплексная', description: '', price: 700,
        durationMinutes: 60, extra: false, enabled: true,
      }]} />,
    )

    expect(html).toContain('wash-cover-watermark')
    expect(html).toContain('Чистый кузов')
    expect(html).toContain('2 из 2')
    expect(html).toContain('10% кешбэка')
    expect(html).toContain('Самообслуживание')
    expect(html).toContain('Пока нет отзывов')
    expect(html).toContain('Записаться')
    expect(html).toContain('href="tel:+79000000000"')
    expect(html).toContain('info-tile wash-contact')
    expect(html.indexOf('Основные услуги')).toBeLessThan(html.indexOf('wash-contact'))
    expect(html.indexOf('wash-contact')).toBeLessThan(html.indexOf('Отзывы'))
    expect(html).not.toContain('Загрузка отзывов')
  })
})
