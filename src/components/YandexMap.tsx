import { useEffect, useRef, useState } from 'react'
import { Crosshair } from './Icon'
import type { Wash } from '../api/types'
import { mediaUrl } from '../api/media'

declare global {
  interface Window { ymaps3?: any }
}

let loader: Promise<void> | null = null

function loadYandexMaps(key: string) {
  if (window.ymaps3) return Promise.resolve()
  if (loader) return loader
  loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://api-maps.yandex.ru/v3/?apikey=${encodeURIComponent(key)}&lang=ru_RU`
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Не удалось загрузить Яндекс Карты'))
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
  root.querySelectorAll<HTMLElement>('[class*="gotoymap"]').forEach((element) => {
    element.style.display = 'none'
  })
}

function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export default function YandexMap({ washes, onSelect }: { washes: Wash[]; onSelect: (washId: string) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const scheme = useRef<any>(null)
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
    loadYandexMaps(key).then(async () => {
      await window.ymaps3.ready
      if (cancelled || !container.current) return
      const { YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer, YMapMarker } = window.ymaps3
      const center = washes[0] ? [washes[0].longitude, washes[0].latitude] : [37.6176, 55.7558]
      const theme = currentTheme()
      scheme.current = new YMapDefaultSchemeLayer({ theme })
      map.current = new YMap(container.current, {
        location: { center, zoom: washes[0] ? 12 : 10 },
        theme,
      }, [
        scheme.current,
        new YMapDefaultFeaturesLayer({ zIndex: 1800 }),
      ])
      hideServiceLinks(container.current)
      observer = new MutationObserver(() => { if (container.current) hideServiceLinks(container.current) })
      observer.observe(container.current, { childList: true, subtree: true })
      washes.slice(0, 50).forEach((wash) => {
        const content = document.createElement('div')
        content.className = 'custom-wash-pin'
        content.title = `${wash.name}, ${wash.address}`
        const image = document.createElement('img')
        image.src = mediaUrl(wash.logoPath) || '/favicon.png'
        image.alt = ''
        content.appendChild(image)
        const marker = new YMapMarker({
          coordinates: [wash.longitude, wash.latitude],
          zIndex: 1000,
          onClick: (event: MouseEvent) => {
            event.preventDefault()
            event.stopPropagation()
            onSelect(wash.id)
          },
        }, content)
        map.current.addChild(marker)
      })
    }).catch(() => { if (!cancelled) setError(true) })
    return () => {
      cancelled = true
      observer?.disconnect()
      map.current?.destroy()
      map.current = null
      scheme.current = null
      userMarker.current = null
    }
  }, [key, washes, onSelect])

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
      const point = [coords.longitude, coords.latitude]
      if (userMarker.current) map.current.removeChild(userMarker.current)
      const content = document.createElement('div')
      content.className = 'custom-user-marker'
      content.title = 'Вы здесь'
      userMarker.current = new window.ymaps3.YMapMarker({ coordinates: point, zIndex: 1100 }, content)
      map.current.addChild(userMarker.current)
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
