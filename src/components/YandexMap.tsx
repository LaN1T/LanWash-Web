import { useEffect, useRef, useState } from 'react'
import { Crosshair } from './Icon'
import type { Wash } from '../api/types'
import { mediaUrl } from '../api/media'

declare global {
  interface Window { ymaps?: any }
}

let loader: Promise<void> | null = null

function loadYandexMaps(key: string) {
  if (window.ymaps) return Promise.resolve()
  if (loader) return loader
  loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(key)}&lang=ru_RU`
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Не удалось загрузить Яндекс Карты'))
    document.head.appendChild(script)
  })
  return loader
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
}

function hideServiceLinks(root: HTMLElement) {
  const labels = new Set(['Как добраться', 'Доехать на такси', 'Создать свою карту', 'Открыть в Яндекс Картах'])
  root.querySelectorAll<HTMLElement>('a, button').forEach((element) => {
    const label = element.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    if (labels.has(label)) element.style.display = 'none'
  })
  root.querySelectorAll<HTMLElement>('[class*="gotoymap"]').forEach((element) => {
    element.style.display = 'none'
  })
}

export default function YandexMap({ washes, onSelect }: { washes: Wash[]; onSelect: (washId: string) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const userMarker = useRef<any>(null)
  const [error, setError] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const key = import.meta.env.VITE_YANDEX_MAPS_API_KEY?.trim()

  useEffect(() => {
    if (!key || !container.current) {
      setError(!key)
      return
    }
    let cancelled = false
    let observer: MutationObserver | null = null
    setError(false)
    loadYandexMaps(key).then(() => {
      window.ymaps.ready(() => {
        if (cancelled || !container.current) return
        const center = washes[0] ? [washes[0].latitude, washes[0].longitude] : [55.7558, 37.6176]
        map.current = new window.ymaps.Map(container.current, {
          center,
          zoom: washes[0] ? 12 : 10,
          controls: [],
        })
        map.current.options.set('theme', document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
        ;['routeControl', 'mapTools', 'trafficControl', 'searchControl', 'typeSelector', 'fullscreenControl'].forEach((control) => {
          try { map.current.controls.remove(control) } catch { /* Элемента нет в текущем наборе контролов. */ }
        })
        hideServiceLinks(container.current)
        observer = new MutationObserver(() => { if (container.current) hideServiceLinks(container.current) })
        observer.observe(container.current, { childList: true, subtree: true })
        washes.slice(0, 50).forEach((wash) => {
          const logo = escapeHtml(mediaUrl(wash.logoPath) || '/favicon.png')
          const layout = window.ymaps.templateLayoutFactory.createClass(`<div class="custom-wash-pin"><img src="${logo}" alt=""></div>`)
          const marker = new window.ymaps.Placemark(
            [wash.latitude, wash.longitude],
            { hintContent: wash.name, balloonContent: `<strong>${escapeHtml(wash.name)}</strong><br>${escapeHtml(wash.address)}` },
            {
              iconLayout: layout,
              iconOffset: [-24, -56],
              iconShape: { type: 'Rectangle', coordinates: [[0, 0], [48, 60]] },
              interactiveZIndex: true,
              zIndex: 1000,
            },
          )
          marker.events.add('click', (event: any) => {
            event.preventDefault()
            event.stopPropagation()
            onSelect(wash.id)
          })
          map.current.geoObjects.add(marker)
        })
      })
    }).catch(() => { if (!cancelled) setError(true) })
    return () => {
      cancelled = true
      observer?.disconnect()
      map.current?.destroy()
      map.current = null
      userMarker.current = null
    }
  }, [key, washes, onSelect])

  useEffect(() => {
    const update = () => map.current?.options.set('theme', document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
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
      const point = [coords.latitude, coords.longitude]
      if (userMarker.current) map.current.geoObjects.remove(userMarker.current)
      userMarker.current = new window.ymaps.Placemark(point, { hintContent: 'Вы здесь' }, {
        iconLayout: 'default#image',
        iconImageHref: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><circle cx="15" cy="15" r="10" fill="#e53935" stroke="white" stroke-width="5"/></svg>'),
        iconImageSize: [30, 30],
        iconImageOffset: [-15, -15],
      })
      map.current.geoObjects.add(userMarker.current)
      map.current.setCenter(point, 15, { duration: 250 })
    }, () => {
      setLocating(false)
      setLocationError('Не удалось определить местоположение. Разрешите геолокацию в браузере.')
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 })
  }

  function zoom(delta: number) {
    if (map.current) map.current.setZoom(map.current.getZoom() + delta, { duration: 200 })
  }

  return (
    <div className="yandex-map">
      <div className="yandex-map-canvas" ref={container} />
      <div className="custom-map-controls">
        <button onClick={() => zoom(1)} aria-label="Приблизить">+</button>
        <button onClick={() => zoom(-1)} aria-label="Отдалить">−</button>
        <span />
        <button onClick={locate} disabled={locating} aria-label="Моё местоположение"><Crosshair size={21} className={locating ? 'spin' : ''} /></button>
      </div>
      {locationError && <span className="location-error">{locationError}</span>}
      {error && <div className="map-unavailable">Не удалось загрузить интерактивную карту. Откройте список моек.</div>}
    </div>
  )
}
