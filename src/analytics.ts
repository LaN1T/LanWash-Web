/*
 * Яндекс Метрика — только после согласия, как на lanwash.ru (тот же счётчик и тот же выбор в плашке).
 *
 * Без отметки «Разрешить» счётчик не загружается: ни tag.js, ни запросов к mc.yandex.ru, ни cookie _ym_*.
 * Вебвизор выключен, параметры визитов и электронная коммерция не передаются: в приложении есть телефоны, пароли,
 * QR для кассы и данные автомобилей, и ничего из этого не должно попасть в Метрику. Переходы по ссылкам тоже
 * не отслеживаются: скачивание QR — это ссылка с изображением кода. Что собирается, описано в политике
 * конфиденциальности (lanwash.ru/privacy.html, раздел «Cookie»); при изменении настроек обновите её.
 * После входа владельца, сотрудника или администратора сторонний скрипт не загружается вовсе.
 */
import { readStorage, writeStorage } from './utils/storage'

export type AnalyticsChoice = 'granted' | 'denied'

const counterId = 114175626
const tagUrl = `https://mc.yandex.ru/metrika/tag.js?id=${counterId}`
const choiceKey = 'lanwash.analytics-consent'
// Прежняя плашка («Понятно») сообщала только о cookie для работы сайта — согласием на Метрику она не была.
const legacyNoticeKey = 'lanwash.cookie-notice'
// Выбор действует 12 месяцев, затем спрашиваем снова. Столько же живёт cookie _ym_uid.
const choiceLifetime = 365 * 24 * 60 * 60 * 1000

type Ym = ((...args: unknown[]) => void) & { a?: unknown[]; l?: number }
declare global {
  interface Window {
    ym?: Ym
  }
}

export function readChoice(): AnalyticsChoice | null {
  try {
    const saved: unknown = JSON.parse(readStorage(choiceKey) || 'null')
    if (!saved || typeof saved !== 'object') return null
    const { value, at } = saved as { value?: unknown; at?: unknown }
    if (value !== 'granted' && value !== 'denied') return null
    if (typeof at !== 'number' || Date.now() - at > choiceLifetime) return null
    return value
  } catch {
    return null
  }
}

let started = false

export function saveChoice(value: AnalyticsChoice) {
  writeStorage(choiceKey, JSON.stringify({ value, at: Date.now() }))
  writeStorage(legacyNoticeKey, null)
  if (value === 'granted') {
    startMetrika()
    return
  }
  stopMetrika()
}

function publicAnalyticsPath(pathname: string) {
  return pathname === '/' || pathname === '/business' || pathname === '/business/apply' || pathname === '/business/applications'
}

/** Сторонний счётчик работает только на публичных страницах входа и подключения, не в приватных кабинетах. */
export function syncAnalytics(pathname: string) {
  if (publicAnalyticsPath(pathname) && readChoice() === 'granted') startMetrika()
  else stopMetrika()
}

export function initAnalytics() {
  writeStorage(legacyNoticeKey, null)
  syncAnalytics(window.location.pathname)
}

function stopMetrika() {
  clearMetrikaData()
  if (!started) return
  // Загруженный tag.js выключить нельзя — перезагружаем страницу уже без него.
  started = false
  window.location.reload()
}

function startMetrika() {
  if (started || !publicAnalyticsPath(window.location.pathname) || readChoice() !== 'granted') return
  started = true
  const ym: Ym =
    window.ym ||
    function () {
      // Как в официальном коде счётчика: вызовы копятся, пока не загрузится tag.js.
      ;(ym.a = ym.a || []).push(arguments)
    }
  ym.l = Date.now()
  window.ym = ym
  ym(counterId, 'init', {
    webvisor: false,
    // Карта кликов — координаты нажатий, без текста полей.
    clickmap: true,
    trackLinks: false,
    accurateTrackBounce: true,
    // Теги Яндекс Тег Менеджера не подключаются: в страницу не попадёт код из интерфейса Метрики.
    disableYtm: true,
  })
  const script = document.createElement('script')
  script.async = true
  script.src = tagUrl
  document.head.appendChild(script)
}

/**
 * Удаляет cookie и записи Метрики на домене приложения (список — yandex.ru/support/metrica/general/cookie-usage.html).
 * Вызывается при отказе и при каждом запуске без согласия.
 */
function clearMetrikaData() {
  const parts = window.location.hostname.split('.')
  const domains = ['']
  for (let i = 0; i < parts.length - 1; i++) domains.push(';domain=.' + parts.slice(i).join('.'))
  for (const item of document.cookie.split('; ')) {
    const name = item.split('=')[0]
    if (!name.startsWith('_ym') && name !== 'mdd') continue
    for (const domain of domains) document.cookie = `${name}=;path=/;max-age=0${domain}`
  }
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('_ym') || key.startsWith('ytm_') || key === 'zz') localStorage.removeItem(key)
    }
  } catch {
    // Хранилище недоступно — удалять нечего.
  }
}
