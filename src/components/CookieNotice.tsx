import { useEffect, useState } from 'react'
import { readChoice, saveChoice } from '../analytics'
import type { AnalyticsChoice } from '../analytics'

const openEvent = 'lanwash:cookie-settings'

/** Открыть выбор заново — кнопка «Cookie и аналитика» в профиле. */
export function openCookieSettings() {
  window.dispatchEvent(new Event(openEvent))
}

/** Необходимые cookie работают всегда, Яндекс Метрика — только после «Разрешить». */
export default function CookieNotice() {
  const [open, setOpen] = useState(() => readChoice() === null)
  const current = readChoice()

  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener(openEvent, show)
    return () => window.removeEventListener(openEvent, show)
  }, [])

  if (!open) return null

  function choose(value: AnalyticsChoice) {
    setOpen(false)
    saveChoice(value)
  }

  return (
    <aside className="cookie-notice" aria-labelledby="cookie-notice-title">
      <div>
        <strong id="cookie-notice-title">Cookie и Яндекс Метрика</strong>
        <p>
          Необходимые cookie держат вход и запоминают тему. Если разрешите, подключим Яндекс Метрику: она считает
          посещения и клики, но не записывает то, что вы вводите, и не видит ваши QR.{' '}
          <a href="https://lanwash.ru/privacy.html#cookies" target="_blank" rel="noopener noreferrer">Подробнее</a>
        </p>
        {current && <p className="cookie-current">Сейчас аналитика {current === 'granted' ? 'разрешена' : 'отключена'}.</p>}
      </div>
      <div className="cookie-actions">
        <button type="button" className="cookie-allow" onClick={() => choose('granted')}>Разрешить</button>
        <button type="button" className="cookie-deny" onClick={() => choose('denied')}>Отказаться</button>
      </div>
    </aside>
  )
}
