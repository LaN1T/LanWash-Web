import { useId, useMemo } from 'react'
import type { AppSnapshot } from '../../api/types'
import { ownerRevenueSeries } from '../../domain/ownerOverview'
import { plural } from '../../domain/time'
import { money } from '../../utils/format'
import { compactMoney } from './OwnerCommon'

const dayFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', weekday: 'short', day: 'numeric', month: 'short' })

export default function OwnerRevenueAnalytics({ snapshot, ownerId, now, period, id }: { snapshot: AppSnapshot; ownerId: string; now: number; period: 7 | 30; id: string }) {
  const series = useMemo(() => ownerRevenueSeries(snapshot, ownerId, now, period), [snapshot, ownerId, now, period])
  const gradientId = useId()
  const total = series.reduce((sum, item) => sum + item.revenue, 0)
  const visits = series.reduce((sum, item) => sum + item.visits, 0)
  const max = Math.max(1, ...series.map((item) => item.revenue))
  const left = 64
  const right = 16
  const top = 14
  const bottom = 28
  const width = 640
  const height = 184
  const plotWidth = width - left - right
  const plotHeight = height - top - bottom
  const point = (value: number, index: number) => ({
    x: left + (series.length === 1 ? plotWidth / 2 : index * plotWidth / (series.length - 1)),
    y: top + (max - value) * plotHeight / max,
  })
  const points = series.map((item, index) => point(item.revenue, index))
  const line = points.map((item, index) => `${index === 0 ? 'M' : 'L'} ${item.x} ${item.y}`).join(' ')
  const area = `${line} L ${points[points.length - 1].x} ${top + plotHeight} L ${points[0].x} ${top + plotHeight} Z`
  const labelIndexes = [...new Set([0, Math.floor((series.length - 1) / 2), series.length - 1])]

  return (
    <div className="owner-revenue-analytics" id={id}>
      <div className="owner-revenue-analytics-heading"><div><h3>Выручка по дням</h3><p>Оплаченные визиты и принятые чеки</p></div><strong>{money(total)}</strong></div>
      {total === 0 ? <p className="owner-revenue-chart-empty">За выбранный период пока нет оплат. После первого визита здесь появится динамика.</p> : (
        <div className="owner-revenue-chart">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Выручка за ${period} дней: ${money(total)}, ${visits} ${plural(visits, 'визит', 'визита', 'визитов')}`}>
            <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--brand)" stopOpacity=".24" /><stop offset="100%" stopColor="var(--brand)" stopOpacity="0" /></linearGradient></defs>
            {[0, .5, 1].map((ratio) => {
              const y = top + ratio * plotHeight
              return <g key={ratio}><line className="owner-revenue-gridline" x1={left} x2={width - right} y1={y} y2={y} /><text className="owner-revenue-axis-value" x="8" y={y + 4} textAnchor="start">{compactMoney(Math.round(max * (1 - ratio)))}</text></g>
            })}
            <path d={area} fill={`url(#${gradientId})`} />
            <path className="owner-revenue-line" d={line} />
            {points.map((item, index) => <g key={series[index].day}>
              {(series[index].revenue > 0 || period === 7) && <circle className="owner-revenue-point" cx={item.x} cy={item.y} r="4"><title>{dayFormat.format(series[index].time)} · {money(series[index].revenue)} · {series[index].visits} {plural(series[index].visits, 'визит', 'визита', 'визитов')}</title></circle>}
              {labelIndexes.includes(index) && <text className="owner-revenue-axis-day" x={item.x} y={height - 5} textAnchor={index === 0 ? 'start' : index === series.length - 1 ? 'end' : 'middle'}>{new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Moscow' }).format(series[index].time)}</text>}
            </g>)}
          </svg>
        </div>
      )}
      <div className="owner-revenue-table-wrap">
        <table>
          <caption>Детализация по дням</caption>
          <thead><tr><th scope="col">Дата</th><th scope="col">Визиты</th><th scope="col">Выручка</th></tr></thead>
          <tbody>{series.slice().reverse().map((item) => <tr key={item.day}><th scope="row">{dayFormat.format(item.time)}</th><td>{item.visits}</td><td>{money(item.revenue)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  )
}
