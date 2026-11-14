import { useRef, useState } from 'react'
import type { FocusEvent } from 'react'
import type { MapPin } from '../../components/YandexMap'
import YandexMap from '../../components/YandexMap'
import { Field } from '../../components/ui'
import { Map as MapIcon } from '../../components/Icon'

export type Point = { latitude: number; longitude: number }

const mapsKey = import.meta.env.VITE_YANDEX_MAPS_API_KEY?.trim()

/** Координата с точкой или запятой; null — пусто, не число или вне диапазона. */
function parseCoordinate(text: string, limit: number) {
  const normalized = text.trim().replace(',', '.').replace('−', '-')
  if (!/^-?\d{1,3}(\.\d+)?$/.test(normalized)) return null
  const value = Number(normalized)
  return Math.abs(value) <= limit ? value : null
}

/** Пара «55.751244, 37.618423» — так координаты копируются из Яндекс Карт. */
function parsePair(text: string): [string, string] | null {
  const match = /^\s*(-?\d{1,3}\.\d+)\s*[,;]?\s+(-?\d{1,3}\.\d+)\s*$/.exec(text) ?? /^\s*(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)\s*$/.exec(text)
  return match ? [match[1], match[2]] : null
}

const format = (value: number) => value.toFixed(6)

export function pointText(point: Point) {
  return `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`
}

/**
 * Точка мойки: клик по карте ставит метку, её можно перетащить; координаты видны и вводятся вручную —
 * так точку можно задать, даже если карта не загрузилась.
 */
export default function PointPicker({ point, onChange, pins, disabled = false }: {
  point: Point | null
  onChange: (point: Point | null) => void
  /** Опубликованные мойки рядом — чтобы не поставить точку на соседа. */
  pins: MapPin[]
  disabled?: boolean
}) {
  const [latitude, setLatitude] = useState(() => (point ? format(point.latitude) : ''))
  const [longitude, setLongitude] = useState(() => (point ? format(point.longitude) : ''))
  // Карта ставит камеру только при создании: после ручного ввода пересоздаём её с центром в новой точке.
  const [view, setView] = useState(() => ({ key: 0, center: point ?? undefined }))
  const typed = useRef(false)
  const latitudeError = latitude.trim() && parseCoordinate(latitude, 90) === null ? 'Широта — число от −90 до 90' : undefined
  const longitudeError = longitude.trim() && parseCoordinate(longitude, 180) === null ? 'Долгота — число от −180 до 180' : undefined

  function pick(next: Point) {
    if (disabled) return
    typed.current = false
    setLatitude(format(next.latitude))
    setLongitude(format(next.longitude))
    onChange(next)
  }

  function type(nextLatitude: string, nextLongitude: string) {
    setLatitude(nextLatitude)
    setLongitude(nextLongitude)
    const lat = parseCoordinate(nextLatitude, 90)
    const lng = parseCoordinate(nextLongitude, 180)
    const next = lat !== null && lng !== null ? { latitude: lat, longitude: lng } : null
    onChange(next)
    return next
  }

  function typeCoordinate(field: 'latitude' | 'longitude', value: string) {
    const pair = parsePair(value)
    if (!pair) {
      typed.current = true
      if (field === 'latitude') type(value, longitude)
      else type(latitude, value)
      return
    }
    // Вставили пару координат целиком: раскладываем по полям и сразу показываем точку на карте.
    const next = type(pair[0], pair[1])
    typed.current = false
    if (next) setView((current) => ({ key: current.key + 1, center: next }))
  }

  function recenter(event: FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    if (!typed.current || !point) return
    typed.current = false
    setView((current) => ({ key: current.key + 1, center: point }))
  }

  return (
    <div className="admin-picker">
      {mapsKey ? (
        <div className="admin-map">
          <YandexMap key={view.key} pins={pins} picked={point} onPick={pick} center={view.center} />
          {!point && <span className="admin-map-hint">Нажмите на карту, чтобы поставить точку мойки</span>}
        </div>
      ) : (
        <div className="admin-map admin-map-off">
          <MapIcon size={26} />
          <strong>Карта недоступна</strong>
          <span>Введите координаты точки вручную.</span>
        </div>
      )}
      <div className="admin-coordinates" onBlur={recenter}>
        <Field label="Широта" name="latitude" value={latitude} onChange={(event) => typeCoordinate('latitude', event.target.value)}
          inputMode="decimal" autoComplete="off" disabled={disabled} error={latitudeError} />
        <Field label="Долгота" name="longitude" value={longitude} onChange={(event) => typeCoordinate('longitude', event.target.value)}
          inputMode="decimal" autoComplete="off" disabled={disabled} error={longitudeError} />
      </div>
      <p className="admin-picker-status">
        <span>{point ? `Точка: ${pointText(point)}` : 'Точка не выбрана'}</span>
        {point && <a className="text-link" href={`https://yandex.ru/maps/?pt=${point.longitude},${point.latitude}&z=17`} target="_blank" rel="noopener noreferrer">Проверить в Яндекс Картах</a>}
      </p>
      <p className="admin-field-hint">Координаты можно вставить из Яндекс Карт целиком, например «55.751244, 37.618423».</p>
    </div>
  )
}
