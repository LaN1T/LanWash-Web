import { useEffect, useState } from 'react'
import { Download, Share2, X } from './Icon'
import QRCode from 'qrcode'
import { Button } from './ui'

export default function QrDialog({ userId, name, payload, onClose }: { userId: string; name: string; payload?: string; onClose: () => void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    QRCode.toDataURL(payload ?? `lanwash:client:${userId}`, { width: 512, margin: 3, color: { dark: '#172033', light: '#ffffff' } }).then(setUrl)
  }, [userId, payload])

  function download() {
    const link = document.createElement('a')
    link.href = url
    link.download = 'lanwash-qr.png'
    link.click()
  }

  async function share() {
    setError('')
    try {
      const blob = await (await fetch(url)).blob()
      const file = new File([blob], 'lanwash-qr.png', { type: 'image/png' })
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: `LanWash: ${name}`, text: 'Мой QR для кассы LanWash', files: [file] })
      } else download()
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return
      setError('Не удалось поделиться. Скачайте QR как изображение.')
    }
  }

  return (
    <div className="modal-scrim" role="presentation" onClick={onClose}>
      <section className="qr-dialog" role="dialog" aria-modal="true" aria-label="Личный QR" onClick={(event) => event.stopPropagation()}>
        <button className="icon-button modal-close" onClick={onClose} aria-label="Закрыть"><X size={21} /></button>
        <h2>Ваш QR для кассы</h2>
        <p>Сотрудник отсканирует код, чтобы найти ваши бонусы и абонементы.</p>
        {url && <img src={url} alt="Личный QR клиента" />}
        <strong>{name}</strong>
        <div className="qr-actions"><Button variant="secondary" disabled={!url} onClick={download}><Download size={19} />Скачать PNG</Button><Button disabled={!url} onClick={share}><Share2 size={19} />Поделиться</Button></div>
        {error && <p className="qr-share-error">{error}</p>}
      </section>
    </div>
  )
}
