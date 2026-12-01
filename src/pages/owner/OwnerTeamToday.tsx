import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { ScheduleResponse, Wash } from '../../api/types'
import ChevronRight from '../../components/icons/ChevronRight'
import Groups from '../../components/icons/Groups'
import LoaderCircle from '../../components/icons/LoaderCircle'
import { staffShiftSummary } from '../../domain/ownerOverview'
import { scheduleWashDayPath } from '../../domain/scheduleNavigation'
import { dayKey } from '../../domain/time'

export default function OwnerTeamToday({ wash, now }: { wash: Wash; now: number }) {
  const today = dayKey(now)
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(false)
    void api.schedule(wash.id, today, today).then((result) => {
      if (active) setSchedule(result)
    }).catch(() => {
      if (active) {
        setSchedule(null)
        setError(true)
      }
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [wash.id, today, attempt])

  const summary = schedule ? staffShiftSummary(schedule.employees, schedule.availability, now) : null
  const names = (items: { name: string }[]) => items.map((item) => item.name).join(', ')
  return (
    <div className="owner-team-today">
      <Groups size={19} />
      {loading ? <span className="owner-team-loading"><LoaderCircle className="spin" size={16} />Загружаем смены…</span> : error ? (
        <span><strong>Смены не загружены</strong><button type="button" className="text-action" onClick={() => setAttempt((value) => value + 1)}>Повторить</button></span>
      ) : summary && summary.working.length > 0 ? (
        <span><strong>На смене: {names(summary.working)}</strong><small>{summary.later.length > 0 ? `Позже: ${names(summary.later)}` : 'График на сегодня заполнен'}</small></span>
      ) : summary && summary.later.length > 0 ? (
        <span><strong>Позже: {names(summary.later)}</strong><small>Сейчас смена не назначена</small></span>
      ) : schedule?.employees.length === 0 ? (
        <span><strong>Команда не назначена</strong><small>Добавьте сотрудников в карточке мойки</small></span>
      ) : (
        <span><strong>Сегодня смен не назначено</strong><small>Проверьте график команды</small></span>
      )}
      <Link to={scheduleWashDayPath(wash.id, today, true)} aria-label={`График команды: ${wash.name}`}>График<ChevronRight size={16} /></Link>
    </div>
  )
}
