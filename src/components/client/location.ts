import { useCallback, useEffect, useSyncExternalStore } from 'react'
import type { Wash } from '../../api/types'

// Расстояния до моек считаются на устройстве, как GeoMath.kt в Android: сервер не знает, где клиент.
// Местоположение живёт только в памяти страницы — в хранилище и на сервер оно не попадает.

type Point = { latitude: number; longitude: number }

let lastKnown: Point | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Местоположение, найденное кнопкой «Моё местоположение» на карте. */
export function rememberLocation(point: Point) {
  update(point)
}

function update(point: Point) {
  lastKnown = point
  listeners.forEach((listener) => listener())
}

export function distanceKm(from: Point, to: Point) {
  const radians = (value: number) => (value * Math.PI) / 180
  const dLat = radians(to.latitude - from.latitude)
  const dLon = radians(to.longitude - from.longitude)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(dLon / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(a))
}

/** Расстояние до мойки: от последнего известного местоположения, без него — то, что прислал сервер. */
export function washDistanceKm(wash: Wash, location: Point | null) {
  return location ? distanceKm(location, wash) : wash.distanceKm
}

/** Расстояние для подписи: без геолокации подписи нет. */
export function shownDistanceKm(wash: Wash, location: Point | null) {
  return location || wash.distanceKm > 0 ? washDistanceKm(wash, location) : null
}

function locate(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) {
      resolve(false)
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { update({ latitude: coords.latitude, longitude: coords.longitude }); resolve(true) },
      () => resolve(false),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    )
  })
}

/**
 * Последнее известное местоположение. Разрешение спрашиваем только по действию пользователя (фильтр «Рядом»);
 * если оно уже выдано, местоположение обновляется при открытии экрана без вопросов.
 */
export function useUserLocation() {
  const location = useSyncExternalStore(subscribe, () => lastKnown)

  useEffect(() => {
    let cancelled = false
    navigator.permissions?.query({ name: 'geolocation' })
      .then((status) => { if (!cancelled && status.state === 'granted') void locate() })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [])

  const request = useCallback(() => locate(), [])
  return { location, request }
}
