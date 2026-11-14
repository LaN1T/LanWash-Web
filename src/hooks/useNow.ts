import { useEffect, useState } from 'react'

/**
 * Текущее время для «через 25 мин», свободных постов и сроков бонусов. Экраны показывают время с точностью
 * до минуты, поэтому значение меняется на границе минуты, а не каждую секунду, и только пока вкладка видна.
 */
export function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let timer = 0
    const tick = () => {
      window.clearTimeout(timer)
      const current = Date.now()
      setNow(current)
      if (document.visibilityState === 'visible') timer = window.setTimeout(tick, 60_000 - (current % 60_000) + 50)
    }
    const onVisibility = () => { if (document.visibilityState === 'visible') tick(); else window.clearTimeout(timer) }
    timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])
  return now
}
