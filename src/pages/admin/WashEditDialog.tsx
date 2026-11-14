import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../api/client'
import type { Appointment, Wash } from '../../api/types'
import type { MapPin } from '../../components/YandexMap'
import { useAction } from '../../hooks/useAction'
import { isValidWashHours } from '../../domain/validation'
import { Button, Dialog, ErrorMessage, Field, useToast } from '../../components/ui'
import Clock from '../../components/icons/Clock'
import LocalCarWash from '../../components/icons/LocalCarWash'
import MapIcon from '../../components/icons/Map'
import Storefront from '../../components/icons/Storefront'
import PointPicker, { pointText } from './PointPicker'
import type { Point } from './PointPicker'
import { digits, lengthWithin, limitText, TextAreaField } from './parts'

/** «8:00-22:00», «08:00 — 22:00» → «08:00–22:00»: сервер принимает только длинное тире и две цифры часа. */
function normalizeHours(value: string) {
  const trimmed = value.trim()
  if (trimmed.toLocaleLowerCase('ru') === 'круглосуточно') return 'Круглосуточно'
  const match = /^(\d{1,2}):(\d{2})\s*[-–—−]\s*(\d{1,2}):(\d{2})$/.exec(trimmed)
  return match ? `${match[1].padStart(2, '0')}:${match[2]}–${match[3].padStart(2, '0')}:${match[4]}` : trimmed
}

/** Правка данных мойки администратором — и после публикации: название, адрес, точка, посты, часы, описание. */
export default function WashEditDialog({ wash, appointments, pins, onClose }: {
  wash: Wash
  /** Предстоящие записи платформы: сервер не даст убрать посты, на которые кто-то записан. */
  appointments: Appointment[]
  /** Опубликованные мойки рядом, кроме этой. */
  pins: MapPin[]
  onClose: () => void
}) {
  const toast = useToast()
  const { run, loading, error } = useAction()
  const [name, setName] = useState(wash.name)
  const [address, setAddress] = useState(wash.address)
  const [posts, setPosts] = useState(String(wash.posts))
  const [hours, setHours] = useState(wash.hours)
  const [description, setDescription] = useState(wash.description)
  const [point, setPoint] = useState<Point>({ latitude: wash.latitude, longitude: wash.longitude })
  const [picking, setPicking] = useState(false)
  const postCount = Number(posts)
  const normalizedHours = normalizeHours(hours)
  const busyPosts = posts !== '' && appointments.some((item) => item.washId === wash.id && item.status === 'EXPECTED' && item.post > postCount)
  const errors = {
    name: lengthWithin(name, 2, 80) ? undefined : 'Название должно содержать от 2 до 80 символов',
    address: lengthWithin(address, 5, 160) ? undefined : 'Адрес должен содержать от 5 до 160 символов',
    posts: !posts || postCount < 1 || postCount > 20 ? 'Укажите от 1 до 20 постов'
      : busyPosts ? 'На убираемые посты есть записи. Сначала перенесите или отмените их' : undefined,
    hours: isValidWashHours(normalizedHours) ? undefined : 'Введите время работы в формате ЧЧ:ММ–ЧЧ:ММ или «Круглосуточно»',
  }
  const valid = !errors.name && !errors.address && !errors.posts && !errors.hours
  const changed = name.trim() !== wash.name || address.trim() !== wash.address || postCount !== wash.posts || normalizedHours !== wash.hours ||
    description.trim() !== wash.description || point.latitude !== wash.latitude || point.longitude !== wash.longitude

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!valid || !changed) return
    const fields = {
      name: name.trim(), address: address.trim(), latitude: point.latitude, longitude: point.longitude,
      posts: postCount, hours: normalizedHours, description: description.trim(),
    }
    if (await run(() => api.adminUpdateWash(wash.id, fields))) {
      toast('Сохранено')
      onClose()
    }
  }

  if (picking) return <PointDialog address={address.trim() || wash.address} initial={point} pins={pins} onClose={() => setPicking(false)} onDone={(next) => { setPoint(next); setPicking(false) }} />

  return (
    <Dialog title="Изменить данные мойки" description={wash.name} onClose={onClose} locked={loading} wide>
      <form className="admin-form" onSubmit={save} noValidate>
        <Field label="Название мойки" name="name" value={name} onChange={(event) => setName(limitText(event.target.value, 80))}
          icon={<Storefront size={20} />} autoComplete="off" disabled={loading} error={errors.name} />
        <TextAreaField label="Адрес" name="address" value={address} max={160} rows={2} onChange={(event) => setAddress(limitText(event.target.value, 160))}
          disabled={loading} error={errors.address} />
        <div className="admin-point-field">
          <Button variant="secondary" type="button" onClick={() => setPicking(true)} disabled={loading}><MapIcon size={19} />Точка: {pointText(point)}</Button>
          <span className="admin-field-hint">Точка на карте: нажмите, чтобы перенести</span>
        </div>
        <div className="form-grid">
          <Field label="Количество постов" name="posts" value={posts} onChange={(event) => setPosts(digits(event.target.value, 2))}
            icon={<LocalCarWash size={20} />} inputMode="numeric" autoComplete="off" disabled={loading} error={errors.posts} />
          <Field label="Время работы" name="hours" value={hours} onChange={(event) => setHours(limitText(event.target.value, 30))}
            icon={<Clock size={20} />} placeholder="08:00–22:00" autoComplete="off" disabled={loading} error={errors.hours} />
        </div>
        <TextAreaField label="Описание мойки (необязательно)" name="description" value={description} max={500} rows={3}
          onChange={(event) => setDescription(limitText(event.target.value, 500))} disabled={loading} />
        <ErrorMessage>{error}</ErrorMessage>
        <div className="dialog-actions">
          <Button variant="ghost" type="button" onClick={onClose} disabled={loading}>Отмена</Button>
          <Button type="submit" loading={loading} disabled={!valid || !changed}>Сохранить</Button>
        </div>
      </form>
    </Dialog>
  )
}

/** Выбор точки поверх формы: форма не теряет введённое, точка применяется кнопкой «Готово». */
function PointDialog({ address, initial, pins, onClose, onDone }: {
  address: string
  initial: Point
  pins: MapPin[]
  onClose: () => void
  onDone: (point: Point) => void
}) {
  const [point, setPoint] = useState<Point | null>(initial)
  return (
    <Dialog title="Точка на карте" description={address} onClose={onClose} wide>
      <PointPicker point={point} onChange={setPoint} pins={pins} />
      <div className="dialog-actions">
        <Button variant="ghost" type="button" onClick={onClose}>Отмена</Button>
        <Button type="button" onClick={() => { if (point) onDone(point) }} disabled={!point}>Готово</Button>
      </div>
    </Dialog>
  )
}
