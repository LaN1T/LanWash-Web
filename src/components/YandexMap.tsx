import { useEffect, useRef, useState } from 'react'
import Crosshair from './icons/Crosshair'
import { mediaUrl } from '../api/media'

// У JS API 3 Яндекс Карт нет пакета типов: API подключается скриптом, объекты карты — any.
declare global {
  interface Window { ymaps3?: any }
}

export type MapPin = { id: string; latitude: number; longitude: number; title: string; logoPath?: string | null }
type LngLat = [number, number]

let loader: Promise<void> | null = null

function loadYandexMaps(key: string) {
  if (window.ymaps3) return Promise.resolve()
  if (loader) return loader
  loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://api-maps.yandex.ru/v3/?apikey=${encodeURIComponent(key)}&lang=ru_RU`
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loader = null
      script.remove()
      reject(new Error('Не удалось загрузить Яндекс Карты'))
    }
    document.head.appendChild(script)
  })
  return loader
}

function hideServiceLinks(root: HTMLElement) {
  const labels = new Set(['Как добраться', 'Доехать на такси', 'Создать свою карту', 'Открыть в Яндекс Картах', 'Открыть Яндекс Карты'])
  root.querySelectorAll<HTMLElement>('a, button').forEach((element) => {
    const label = element.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    if (labels.has(label)) element.style.display = 'none'
  })
}

function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function pinElement(pin: MapPin) {
  const content = document.createElement('div')
  content.className = 'custom-wash-pin'
  const image = document.createElement('img')
  image.alt = ''
  content.appendChild(image)
  updatePinElement(content, pin)
  return content
}

function updatePinElement(content: HTMLElement, pin: MapPin) {
  content.title = pin.title
  const image = content.firstElementChild as HTMLImageElement
  const src = mediaUrl(pin.logoPath ?? null) || '/favicon.png'
  if (image.getAttribute('src') !== src) image.src = src
}

type Props = {
  pins: MapPin[]
  onSelect?: (id: string) => void
  /** Режим выбора точки: клик по карте ставит метку, её можно перетащить. */
  picked?: { latitude: number; longitude: number } | null
  onPick?: (point: { latitude: number; longitude: number }) => void
  /** Начальный центр, если меток нет. */
  center?: { latitude: number; longitude: number }
  /** Текст, если карта не загрузилась. */
  unavailableText?: string
  /** Выбранная метка: подсвечивается, камера плавно переходит к ней (как в Android). */
  selectedId?: string | null
  /** «Моё местоположение» нашло точку — для расстояний до моек. */
  onLocate?: (point: { latitude: number; longitude: number }) => void
}

/**
 * Карта создаётся один раз. Метки обновляются отдельно: опрос сервера, поиск и фильтры не пересоздают карту
 * и не сбрасывают камеру. Камера ставится по первым меткам один раз; дальше её двигает только пользователь.
 */
export default function YandexMap({ pins, onSelect, picked, onPick, center, unavailableText, selectedId, onLocate }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const scheme = useRef<any>(null)
  const userMarker = useRef<any>(null)
  const pickMarker = useRef<any>(null)
  const markers = useRef(new Map<string, { marker: any; element: HTMLElement; pin: MapPin }>())
  const positioned = useRef(false)
  const select = useRef(onSelect)
  const pick = useRef(onPick)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const key = import.meta.env.VITE_YANDEX_MAPS_API_KEY?.trim()
  select.current = onSelect
  pick.current = onPick

  useEffect(() => {
    if (!key || !container.current) {
      setError(!key)
      return
    }
    let cancelled = false
    let observer: MutationObserver | null = null
    let frame = 0
    const markerStore = markers.current
    setError(false)
    loadYandexMaps(key).then(async () => {
      await window.ymaps3.ready
      if (cancelled || !container.current) return
      const { YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer, YMapListener } = window.ymaps3
      const theme = currentTheme()
      const start = center ? [center.longitude, center.latitude] : [37.6176, 55.7558]
      scheme.current = new YMapDefaultSchemeLayer({ theme })
      map.current = new YMap(container.current, { location: { center: start, zoom: center ? 12 : 10 }, theme }, [
        scheme.current,
        new YMapDefaultFeaturesLayer({ zIndex: 1800 }),
      ])
      map.current.addChild(new YMapListener({
        layer: 'any',
        onClick: (_object: unknown, event: { coordinates: LngLat }) => {
          if (pick.current && event?.coordinates) pick.current({ longitude: event.coordinates[0], latitude: event.coordinates[1] })
        },
      }))
      const root = container.current
      hideServiceLinks(root)
      // Ссылки сервиса Карты добавляют позже; проверяем не чаще одного раза за кадр.
      observer = new MutationObserver(() => {
        if (frame) return
        frame = requestAnimationFrame(() => { frame = 0; hideServiceLinks(root) })
      })
      observer.observe(root, { childList: true, subtree: true })
      setReady(true)
    }).catch(() => { if (!cancelled) setError(true) })
    return () => {
      cancelled = true
      observer?.disconnect()
      cancelAnimationFrame(frame)
      map.current?.destroy()
      map.current = null
      scheme.current = null
      userMarker.current = null
      pickMarker.current = null
      markerStore.clear()
      positioned.current = false
      setReady(false)
    }
    // Карта создаётся один раз на ключ: центр нужен только при создании.
  }, [key])

  // Метки: добавляем новые, убираем исчезнувшие, у оставшихся меняем только изменившееся.
  useEffect(() => {
    if (!ready || !map.current) return
    const { YMapMarker } = window.ymaps3
    const visible = pins.slice(0, 200)
    const ids = new Set(visible.map((pin) => pin.id))
    for (const [id, entry] of markers.current) {
      if (!ids.has(id)) {
        map.current.removeChild(entry.marker)
        markers.current.delete(id)
      }
    }
    for (const pin of visible) {
      const entry = markers.current.get(pin.id)
      if (!entry) {
        const element = pinElement(pin)
        const marker = new YMapMarker({
          coordinates: [pin.longitude, pin.latitude],
          zIndex: 1000,
          onClick: (event: MouseEvent) => {
            event?.preventDefault?.()
            event?.stopPropagation?.()
            select.current?.(pin.id)
          },
        }, element)
        map.current.addChild(marker)
        markers.current.set(pin.id, { marker, element, pin })
        continue
      }
      if (entry.pin.latitude !== pin.latitude || entry.pin.longitude !== pin.longitude) entry.marker.update({ coordinates: [pin.longitude, pin.latitude] })
      if (entry.pin.title !== pin.title || entry.pin.logoPath !== pin.logoPath) updatePinElement(entry.element, pin)
      entry.pin = pin
    }
    if (!positioned.current && visible.length > 0 && !center) {
      positioned.current = true
      map.current.setLocation({ center: [visible[0].longitude, visible[0].latitude], zoom: 12 })
    }
  }, [ready, pins, center])

  // Выбранная мойка: подсветка метки и переход камеры к ней. Камера двигается только при смене выбора, а не при опросе.
  useEffect(() => {
    if (!ready || !map.current) return
    for (const [id, entry] of markers.current) entry.element.classList.toggle('selected', id === selectedId)
  }, [ready, pins, selectedId])
  useEffect(() => {
    if (!ready || !map.current || !selectedId) return
    const entry = markers.current.get(selectedId)
    if (!entry) return
    map.current.setLocation({ center: [entry.pin.longitude, entry.pin.latitude], zoom: Math.max(map.current.zoom ?? 14, 14), duration: 300 })
  }, [ready, selectedId])

  // Точка, выбранная администратором: перетаскиваемая метка.
  useEffect(() => {
    if (!ready || !map.current) return
    if (!picked) {
      if (pickMarker.current) map.current.removeChild(pickMarker.current)
      pickMarker.current = null
      return
    }
    const coordinates: LngLat = [picked.longitude, picked.latitude]
    if (pickMarker.current) {
      pickMarker.current.update({ coordinates })
      return
    }
    const element = document.createElement('div')
    element.className = 'custom-pick-marker'
    element.title = 'Точка мойки'
    pickMarker.current = new window.ymaps3.YMapMarker({
      coordinates,
      zIndex: 1200,
      draggable: true,
      onDragEnd: (next: LngLat) => pick.current?.({ longitude: next[0], latitude: next[1] }),
    }, element)
    map.current.addChild(pickMarker.current)
    map.current.setLocation({ center: coordinates, zoom: Math.max(map.current.zoom ?? 15, 15), duration: 200 })
  }, [ready, picked])

  useEffect(() => {
    const update = () => {
      const theme = currentTheme()
      scheme.current?.update({ theme })
      map.current?.update({ theme })
    }
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    update()
    return () => observer.disconnect()
  }, [])

  function locate() {
    if (!map.current || !navigator.geolocation) {
      setLocationError('Геолокация не поддерживается этим браузером')
      return
    }
    setLocating(true)
    setLocationError('')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocating(false)
      if (!map.current) return
      const point: LngLat = [coords.longitude, coords.latitude]
      onLocate?.({ latitude: coords.latitude, longitude: coords.longitude })
      if (userMarker.current) {
        userMarker.current.update({ coordinates: point })
      } else {
        const content = document.createElement('div')
        content.className = 'custom-user-marker'
        content.title = 'Вы здесь'
        userMarker.current = new window.ymaps3.YMapMarker({ coordinates: point, zIndex: 1100 }, content)
        map.current.addChild(userMarker.current)
      }
      map.current.setLocation({ center: point, zoom: 15, duration: 250 })
    }, () => {
      setLocating(false)
      setLocationError('Не удалось определить местоположение. Разрешите геолокацию в браузере.')
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 })
  }

  function zoom(delta: number) {
    if (map.current) map.current.setLocation({ zoom: map.current.zoom + delta, duration: 200 })
  }

  return (
    <div className="yandex-map">
      <div className="yandex-map-canvas" ref={container} />
      <div className="custom-map-controls">
        <button type="button" onClick={() => zoom(1)} aria-label="Приблизить">+</button>
        <button type="button" onClick={() => zoom(-1)} aria-label="Отдалить">−</button>
        <span />
        <button type="button" onClick={locate} disabled={locating} aria-label="Моё местоположение"><Crosshair size={21} className={locating ? 'spin' : ''} /></button>
      </div>
      {locationError && <span className="location-error">{locationError}</span>}
      {error && <div className="map-unavailable">{unavailableText ?? 'Не удалось загрузить интерактивную карту. Откройте список моек.'}</div>}
    </div>
  )
}
