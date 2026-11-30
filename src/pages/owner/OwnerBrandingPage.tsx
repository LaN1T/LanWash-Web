import { useState } from 'react'
import { Link } from 'react-router-dom'
import { brandingDesigns, brandingFormats, brandingTemplate } from '../../branding'
import type { BrandingDesign, BrandingFormat } from '../../branding'
import ArrowLeft from '../../components/icons/ArrowLeft'
import Download from '../../components/icons/Download'
import Info from '../../components/icons/Info'
import QrCode from '../../components/icons/QrCode'
import '../../styles/owner.css'

export default function OwnerBrandingPage() {
  const [design, setDesign] = useState<BrandingDesign>('blue')
  const [format, setFormat] = useState<BrandingFormat>('a4-landscape')
  const template = brandingTemplate(design, format)

  return (
    <div className="page owner-page branding-page">
      <Link className="back-link" to="/owner"><ArrowLeft size={19} />Обзор</Link>
      <header className="page-header">
        <h1>Брендирование</h1>
        <p>Готовые листовки с QR на клиентское приложение LanWash</p>
      </header>

      <section className="surface branding-intro">
        <span className="branding-intro-icon"><QrCode size={28} /></span>
        <div>
          <h2>Выберите макет — остальное готово</h2>
          <p>Скачайте PDF и положите листовку у кассы. Клиент отсканирует код и попадёт на страницу LanWash в RuStore.</p>
        </div>
      </section>

      <div className="branding-workspace">
        <div className="branding-controls">
          <section className="branding-control-section">
            <h2>Формат</h2>
            <div className="segmented" role="group" aria-label="Формат листовки">
              {brandingFormats.map((option) => (
                <button key={option.id} type="button" className={format === option.id ? 'active' : ''}
                  aria-pressed={format === option.id} onClick={() => setFormat(option.id)}>{option.name}</button>
              ))}
            </div>
          </section>

          <section className="branding-control-section">
            <h2>Дизайн</h2>
            <div className="branding-designs" role="radiogroup" aria-label="Дизайн листовки">
              {brandingDesigns.map((option) => {
                const preview = brandingTemplate(option.id, format)
                const selected = design === option.id
                return (
                  <button key={option.id} type="button" role="radio" aria-checked={selected}
                    className={`branding-design ${selected ? 'selected' : ''}`} onClick={() => setDesign(option.id)}>
                    <img src={preview.preview} alt="" />
                    <span><strong>{option.name}</strong><small>{option.description}</small></span>
                  </button>
                )
              })}
            </div>
          </section>

          <div className="branding-print-note">
            <Info size={20} />
            <p>Печатайте в масштабе 100%, без обрезки. В PDF одна страница точного размера, QR остаётся чётким.</p>
          </div>
        </div>

        <section className="surface branding-preview-card" aria-live="polite">
          <div className={`branding-preview branding-preview-${format}`}>
            <img key={template.id} src={template.preview} alt={`${brandingDesigns.find((item) => item.id === design)?.name} макет листовки LanWash, ${template.paper.name}`} />
          </div>
          <div className="branding-preview-meta">
            <strong>{brandingDesigns.find((item) => item.id === design)?.name}</strong>
            <span>{template.paper.width} × {template.paper.height} мм · PDF</span>
          </div>
          <div className="branding-actions">
            <a className="button button-primary" href={template.pdf} download={template.downloadName}><Download size={19} />Скачать PDF</a>
            <a className="button button-secondary" href={template.pdf} target="_blank" rel="noopener noreferrer">Открыть для печати</a>
          </div>
        </section>
      </div>
    </div>
  )
}
