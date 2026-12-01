import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import Download from './icons/Download'
import Share2 from './icons/Share2'
import QRCode from 'qrcode'
import { Button, Dialog, ErrorMessage } from './ui'
import { useClientPass } from '../hooks/useClientPass'
import { clockTime } from '../domain/time'

/**
 * QR для кассы. Без `payload` — личный QR клиента на сегодня (`lanwash:pass:…` с сервера, меняется в полночь
 * по Москве). С `payload` — QR конкретной записи (`lanwash:booking:<id>`), он постоянный.
 */
export default function QrDialog({ name, payload, details, onClose }: { name: string; payload?: string; details?: ReactNode; onClose: () => void }) {
  const personal = !payload
  const { pass, error: passError, loading, reload } = useClientPass(personal)
  const code = payload ?? pass?.code ?? null
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setUrl('')
    if (!code) return
    let cancelled = false
    QRCode.toDataURL(code, { width: 512, margin: 3, errorCorrectionLevel: 'M', color: { dark: '#172033', light: '#ffffff' } })
      .then((next) => { if (!cancelled) setUrl(next) })
      .catch(() => { if (!cancelled) setError('Не удалось построить QR. Обновите страницу.') })
    return () => { cancelled = true }
  }, [code])

  function download() {
    const link = document.createElement('a')
    link.href = url
    link.download = 'lanwash-qr-booking.png'
    link.click()
  }

  async function share() {
    setError('')
    try {
      const blob = await (await fetch(url)).blob()
      const file = new File([blob], 'lanwash-qr-booking.png', { type: 'image/png' })
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: `LanWash: ${name}`, text: 'QR записи LanWash', files: [file] })
      } else download()
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return
      setError('Не удалось поделиться. Скачайте QR как изображение.')
    }
  }

  return (
    <Dialog className="client-screen" onClose={onClose} labelledBy="qr-title">
      <div className="qr-dialog-content">
        <h2 id="qr-title">{personal ? 'Ваш QR для кассы' : 'QR записи'}</h2>
        <p>{personal
          ? 'Сотрудник отсканирует код, чтобы найти ваши бонусы и абонементы. Код меняется каждый день в полночь по Москве.'
          : 'Покажите код на кассе: сотрудник откроет вашу запись и примет оплату.'}</p>
        {url ? <img src={url} alt={personal ? 'Личный QR клиента на сегодня' : 'QR записи'} width="512" height="512" /> : (
          <div className="qr-placeholder">{personal && passError ? 'Не удалось получить QR' : 'Загружаем QR…'}</div>
        )}
        <strong>{name}</strong>
        {details}
        {personal && pass && <small className="muted">Действует до {clockTime(pass.validUntil) === '00:00' ? 'полуночи' : clockTime(pass.validUntil)} по Москве</small>}
        {personal && passError && <><ErrorMessage>{passError}</ErrorMessage><Button variant="secondary" loading={loading} onClick={() => void reload()}>Повторить</Button></>}
        <ErrorMessage>{error}</ErrorMessage>
        {/* Личный QR не скачивается и не пересылается, как в Android: по нему касса видит бонусы и проводит визит,
            а сохранённая картинка завтра всё равно не подойдёт. QR записи можно переслать тому, кто повезёт машину. */}
        {!personal && <div className="qr-actions"><Button variant="secondary" disabled={!url} onClick={download}><Download size={19} />Скачать PNG</Button><Button disabled={!url} onClick={share}><Share2 size={19} />Поделиться</Button></div>}
      </div>
    </Dialog>
  )
}
