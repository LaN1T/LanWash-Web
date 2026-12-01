import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Wash } from '../../api/types'
import { api } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import AddAPhoto from '../../components/icons/AddAPhoto'
import ArrowForward from '../../components/icons/ArrowForward'
import ArrowLeft from '../../components/icons/ArrowLeft'
import Check from '../../components/icons/Check'
import ImageIcon from '../../components/icons/ImageIcon'
import Info from '../../components/icons/Info'
import Phone from '../../components/icons/Phone'
import Send from '../../components/icons/Send'
import Trash2 from '../../components/icons/Trash2'
import UserRound from '../../components/icons/UserRound'
import X from '../../components/icons/X'
import { Button, ConfirmDialog, ErrorMessage, Field, useToast } from '../../components/ui'
import PhoneField from '../../components/PhoneField'
import { textLength } from '../../domain/validation'
import { defaultRules } from '../../domain/loyalty'
import { useAction } from '../../hooks/useAction'
import { useObjectUrl } from '../../hooks/useObjectUrl'
import WashDetailsView from '../../components/client/WashDetailsView'
import { rememberApplication, savedApplicationIds } from '../../utils/applications'
import { duration } from '../../utils/format'
import { phoneDigits, phoneText } from '../../utils/phone'
import { AddPhotoTile, BlobImage, Chip, HintedField, imageTypeError, isAcceptedImage, MissingHint, Note, NumberField, PickImageButton, Segmented, Stepper, TextArea } from './form'
import GuestFrame from './GuestFrame'
import ImageCropDialog from './ImageCropDialog'
import { useLeaveWarning } from './leave'
import { useMediaUploads } from './uploads'
import '../../styles/business.css'

// Анкета подключения мойки — шаги и правила WashApplicationForm.kt и анкеты на lanwash.ru. Гость подаёт заявку
// на новую сеть, вошедший владелец — мойку в свою сеть: контакты у него уже есть, сервер берёт их из сессии.
// Границы полей — как на сервере (app/applications.go), чтобы заявка не вернулась с ошибкой.

type ServiceDraft = { key: number; extra: boolean; name: string; price: string; duration: string; description: string }
type Photo = { key: number; file: File }

const MAX_PHOTOS = 10
const MAX_SERVICES = 50
const DURATIONS = [10, 15, 30, 40, 60, 90, 120]

const length = (value: string) => textLength(value.trim())
const inRange = (value: string, min: number, max: number) => value !== '' && Number(value) >= min && Number(value) <= max
const priceValid = (value: string) => inRange(value, 1, 100_000)
const durationValid = (value: string) => inRange(value, 5, 480)
const serviceValid = (service: ServiceDraft) =>
  length(service.name) >= 2 && length(service.name) <= 60 && priceValid(service.price) && durationValid(service.duration)

export default function ApplyPage() {
  const { currentUser, snapshot } = useAuth()
  const owner = currentUser?.role === 'OWNER'
  const ownerId = currentUser?.ownerId ?? currentUser?.id ?? ''
  const loyaltyRules = snapshot?.rules.find((rule) => rule.ownerId === ownerId) ?? defaultRules(ownerId)
  const navigate = useNavigate()
  const toast = useToast()
  const { run, loading, error } = useAction()
  const { upload, submit } = useMediaUploads()
  const nextKey = useRef(1)
  const newService = (): ServiceDraft => ({ key: nextKey.current++, extra: false, name: '', price: '', duration: '40', description: '' })

  const [step, setStep] = useState(0)
  const [washName, setWashName] = useState('')
  const [address, setAddress] = useState('')
  const [washPhone, setWashPhone] = useState('')
  const [posts, setPosts] = useState(2)
  const [description, setDescription] = useState('')
  const [services, setServices] = useState<ServiceDraft[]>(() => [newService()])
  const [logo, setLogo] = useState<Blob | null>(null)
  const [cover, setCover] = useState<Blob | null>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [cropping, setCropping] = useState<{ file: File; wide: boolean } | null>(null)
  const [pictureError, setPictureError] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [terms, setTerms] = useState(false)
  const [exitAsked, setExitAsked] = useState(false)
  const [sent, setSent] = useState(false)

  const steps = ['Мойка', 'Услуги и цены', 'Оформление и фото', owner ? 'Проверка' : 'Контакты и проверка']
  const last = steps.length - 1
  const dirty = !sent && (washName.trim() !== '' || address.trim() !== '' || washPhone !== '')
  const hasSaved = savedApplicationIds().length > 0
  const exit = owner ? { to: '/owner/washes', label: 'Мойки' } : hasSaved ? { to: '/business/applications', label: 'Мои заявки' } : { to: '/business', label: 'Вход' }
  useLeaveWarning(dirty)

  useEffect(() => { window.scrollTo({ top: 0 }) }, [step, sent])

  const missingFor = (index: number) => {
    const missing: string[] = []
    if (index === 0) {
      if (length(washName) < 2 || length(washName) > 80) missing.push('название мойки')
      if (length(address) < 5 || length(address) > 160) missing.push('адрес')
      if (washPhone.length !== 10) missing.push('телефон мойки')
    } else if (index === 1) {
      if (!services.some((service) => !service.extra && serviceValid(service))) missing.push('основная услуга')
      if (services.some((service) => !serviceValid(service))) missing.push('название, цена или длительность у услуги')
    } else if (index === 3 && !owner) {
      if (length(name) < 2 || length(name) > 60) missing.push('имя')
      if (phone.length !== 10) missing.push('телефон')
      if (!consent) missing.push('согласие на обработку данных')
      if (!terms) missing.push('принятие пользовательского соглашения')
    }
    return missing
  }
  const missing = missingFor(step)
  const firstInvalidStep = steps.findIndex((_, index) => missingFor(index).length > 0)

  const updateService = (key: number, patch: Partial<ServiceDraft>) =>
    setServices((list) => list.map((service) => (service.key === key ? { ...service, ...patch } : service)))

  function pickSingle(files: File[], wide: boolean) {
    setPictureError('')
    const file = files[0]
    if (!isAcceptedImage(file)) setPictureError(imageTypeError)
    else setCropping({ file, wide })
  }

  function addPhotos(files: File[]) {
    setPictureError('')
    const accepted = files.filter(isAcceptedImage)
    const room = MAX_PHOTOS - photos.length
    if (accepted.length < files.length) setPictureError(imageTypeError)
    else if (accepted.length > room) setPictureError(`Можно добавить не больше ${MAX_PHOTOS} фото`)
    setPhotos((list) => [...list, ...accepted.slice(0, room).map((file) => ({ key: nextKey.current++, file }))])
  }

  function leave() {
    if (dirty) setExitAsked(true)
    else navigate(exit.to)
  }

  function back() {
    if (step > 0) setStep(step - 1)
    else leave()
  }

  async function send() {
    if (firstInvalidStep >= 0) {
      setStep(firstInvalidStep)
      return
    }
    const done = await run(() => submit(async () => {
      const logoMediaId = logo ? await upload('logo', logo) : undefined
      const coverMediaId = cover ? await upload('cover', cover) : undefined
      const photoMediaIds: string[] = []
      for (const photo of photos) photoMediaIds.push(await upload('application', photo.file))
      const created = await api.submitWashApplication({
        contactName: owner ? '' : name.trim(),
        phone: owner ? '' : `+7${phone}`,
        washName: washName.trim(),
        address: address.trim(),
        contactPhone: `+7${washPhone}`,
        posts,
        services: services.map((service) => ({
          name: service.name.trim(),
          price: Number(service.price),
          description: service.description.trim(),
          extra: service.extra,
          durationMinutes: Number(service.duration),
        })),
        logoMediaId,
        coverMediaId,
        photoMediaIds,
        description: description.trim(),
      })
      // Ключ получения пароля приходит только в этом ответе: он нужен, чтобы после одобрения один раз получить пароль.
      rememberApplication(created.id, created.claimToken)
    }), { refresh: owner })
    if (!done) return
    setSent(true)
    if (owner) toast('Заявка отправлена на модерацию')
  }

  function reset() {
    setStep(0)
    setWashName('')
    setAddress('')
    setWashPhone('')
    setPosts(2)
    setDescription('')
    setServices([newService()])
    setLogo(null)
    setCover(null)
    setPhotos([])
    setConsent(false)
    setTerms(false)
    setSent(false)
  }

  const applicationsPath = owner ? '/owner/applications' : '/business/applications'
  const content = sent ? (
    <div className="page apply-sent">
      <span className="success-check"><Check size={52} /></span>
      <h1>Заявка отправлена</h1>
      <p>{owner
        ? 'Администратор проверит адрес, фото и услуги. После одобрения мойка появится в вашей сети.'
        : 'Администратор проверит адрес, фото и услуги. Решение появится в «Моих заявках» в этом браузере — там же после одобрения можно один раз получить временный пароль владельца.'}</p>
      <div className="success-actions">
        <Button onClick={() => navigate(applicationsPath)}>Мои заявки</Button>
        {owner
          ? <Button variant="secondary" onClick={() => navigate('/owner/washes')}>К мойкам</Button>
          : <Button variant="secondary" onClick={reset}>Подключить ещё мойку</Button>}
      </div>
    </div>
  ) : (
    <div className="page apply-page">
      <button type="button" className="back-link text-action" onClick={back} disabled={loading}><ArrowLeft size={20} />{step > 0 ? 'Назад' : exit.label}</button>
      <header className="page-header">
        <h1>{owner ? 'Новая мойка' : 'Подключить мойку'}</h1>
        <p>Шаг {step + 1} из {steps.length} · {steps[step]}</p>
        <div className="booking-progress" aria-hidden="true">{steps.map((title, index) => <i key={title} className={index <= step ? 'active' : ''} />)}</div>
      </header>

      {step === 0 && (
        <div className="apply-stack">
          <HintedField label="Название мойки" value={washName} maxLength={80} disabled={loading} autoComplete="organization"
            hint="Так мойку увидят клиенты на карте" placeholder="Например, Чистый кузов" onChange={(event) => setWashName(event.target.value)} />
          <TextArea label="Адрес" value={address} maxLength={160} rows={2} disabled={loading} autoComplete="street-address"
            hint="Точку на карте уточнит администратор при проверке" placeholder="Город, улица и дом" onChange={(event) => setAddress(event.target.value)} />
          <div className="hinted-field">
            <PhoneField label="Телефон мойки" name="washPhone" value={washPhone} onChange={setWashPhone} disabled={loading} autoComplete="tel" eagerPrefix />
            <span className="form-hint">Клиенты смогут позвонить на этот номер</span>
          </div>
          <div className="surface stepper-card">
            <span><strong>Количество постов</strong><small>Сколько машин моете одновременно</small></span>
            <Stepper label="Количество постов" value={posts} min={1} max={20} onChange={setPosts} disabled={loading} />
          </div>
          <TextArea label="Описание мойки (необязательно)" value={description} maxLength={500} disabled={loading}
            hint={`Необязательно · ${textLength(description)}/500`} placeholder="Тип мойки, график и особенности обслуживания" onChange={(event) => setDescription(event.target.value)} />
        </div>
      )}

      {step === 1 && (
        <div className="apply-stack">
          <p className="muted">Клиент выбирает одну основную услугу и сколько угодно дополнительных.</p>
          {services.map((service, index) => (
            <ServiceEditor key={service.key} index={index} service={service} disabled={loading}
              onChange={(patch) => updateService(service.key, patch)}
              onRemove={services.length > 1 ? () => setServices((list) => list.filter((item) => item.key !== service.key)) : undefined} />
          ))}
          <Button variant="outline" type="button" disabled={loading || services.length >= MAX_SERVICES}
            onClick={() => setServices((list) => [...list, newService()])}>Добавить услугу</Button>
        </div>
      )}

      {step === 2 && (
        <div className="apply-stack">
          <section>
            <h2 className="apply-subtitle">Логотип мойки</h2>
            <div className="surface brand-card">
              <div className="brand-card-row">
                <span className="apply-logo">{logo ? <BlobImage blob={logo} alt="Логотип мойки" /> : ([...washName.trim()][0] ?? 'LW').toUpperCase()}</span>
                {logo ? (
                  <span className="pin-hint">
                    <span className="logo-pin-preview" aria-hidden="true"><span><BlobImage blob={logo} alt="" /></span></span>
                    <small>Так будет выглядеть пин на карте</small>
                  </span>
                ) : <small className="muted">Кадрируем по кругу — так логотип появится на пине карты.</small>}
              </div>
              <div className="button-row">
                <PickImageButton label={logo ? 'Заменить логотип' : 'Добавить логотип'} icon={<AddAPhoto size={19} />} disabled={loading}
                  onFiles={(files) => pickSingle(files, false)} />
                {logo && <Button variant="danger" type="button" disabled={loading} onClick={() => setLogo(null)}>Убрать фото</Button>}
              </div>
            </div>
          </section>
          <section>
            <h2 className="apply-subtitle">Фото шапки (необязательно)</h2>
            <div className="cover-box">
              {cover ? <BlobImage blob={cover} alt="Фото шапки" /> : <span><ImageIcon size={34} />Фото мойки снаружи, 16:9</span>}
            </div>
            <div className="button-row">
              <PickImageButton label={cover ? 'Заменить фото шапки' : 'Добавить фото шапки'} icon={<AddAPhoto size={19} />} disabled={loading}
                onFiles={(files) => pickSingle(files, true)} />
              {cover && <Button variant="danger" type="button" disabled={loading} onClick={() => setCover(null)}>Убрать фото</Button>}
            </div>
          </section>
          <section>
            <h2 className="apply-subtitle">Фото мойки для модерации</h2>
            <p className="muted">Пост изнутри и вывеска с адресом — так проверка пройдёт быстрее. Клиенты эти фото не увидят.</p>
            <div className="photo-grid">
              {photos.map((photo, index) => (
                <span className="photo-thumb" key={photo.key}>
                  <BlobImage blob={photo.file} alt={`Фото ${index + 1}`} />
                  <button type="button" className="icon-button" aria-label={`Убрать фото ${index + 1}`} disabled={loading}
                    onClick={() => setPhotos((list) => list.filter((item) => item.key !== photo.key))}><X size={18} /></button>
                </span>
              ))}
              {photos.length < MAX_PHOTOS && <AddPhotoTile disabled={loading} onFiles={addPhotos} />}
            </div>
          </section>
          <ErrorMessage>{pictureError}</ErrorMessage>
        </div>
      )}

      {step === 3 && (
        <div className="apply-stack">
          {!owner && (
            <section className="apply-stack">
              <h2 className="apply-subtitle">Как с вами связаться</h2>
              <div className="form-grid">
                <Field label="Ваше имя" name="contactName" value={name} maxLength={60} autoComplete="name" disabled={loading}
                  icon={<UserRound size={20} />} onChange={(event) => setName(event.target.value)} />
                <Field label="Телефон" name="contactPhone" value={phoneText(phone)} inputMode="tel" autoComplete="tel" disabled={loading}
                  placeholder="+7 (___) ___-__-__" icon={<Phone size={20} />} onChange={(event) => setPhone(phoneDigits(event.target.value))} />
              </div>
              <p className="form-hint">После одобрения будет создан аккаунт владельца: логин — указанный телефон. Временный пароль можно один раз получить в этой заявке, в этом браузере, в течение 7 дней.</p>
            </section>
          )}
          <section className="apply-final-preview">
            <h2 className="apply-subtitle">Так мойку увидят клиенты</h2>
            <ApplicationPreview washName={washName} address={address} description={description} posts={posts}
              services={services} logo={logo} cover={cover} loyalty={loyaltyRules} contactPhone={washPhone ? `+7${washPhone}` : ''} onEdit={setStep} />
          </section>
          {photos.length === 0 && <Note tone="warning" icon={<Info size={20} />}>Без фото поста и вывески администратор может вернуть заявку.</Note>}
          {!owner && (
            <div className="apply-consents">
              <label className="consent">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} disabled={loading} />
                <span>Даю <a href="https://lanwash.ru/consent.html" target="_blank" rel="noopener noreferrer">согласие на обработку персональных данных</a></span>
              </label>
              <label className="consent">
                <input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} disabled={loading} />
                <span>Принимаю <a href="https://lanwash.ru/terms.html" target="_blank" rel="noopener noreferrer">пользовательское соглашение</a></span>
              </label>
            </div>
          )}
        </div>
      )}

      <div className="apply-footer">
        <ErrorMessage>{step === last ? error : ''}</ErrorMessage>
        {step < last ? (
          <Button type="button" disabled={missing.length > 0 || loading} onClick={() => setStep(step + 1)}>
            Далее: {steps[step + 1].toLowerCase()}<ArrowForward size={19} />
          </Button>
        ) : (
          <Button type="button" disabled={missing.length > 0} loading={loading} onClick={() => void send()}>
            {!loading && <Send size={19} />}Отправить заявку
          </Button>
        )}
        <MissingHint missing={missing} />
      </div>

      {cropping && (
        <ImageCropDialog file={cropping.file} wide={cropping.wide} onClose={() => setCropping(null)}
          onDone={(result) => {
            if (cropping.wide) setCover(result)
            else setLogo(result)
            setCropping(null)
          }} />
      )}
      {exitAsked && (
        <ConfirmDialog title="Выйти из анкеты?" confirm="Выйти" danger onClose={() => setExitAsked(false)}
          onConfirm={() => { setExitAsked(false); navigate(exit.to) }}>
          <p>Заполненное не сохранится.</p>
        </ConfirmDialog>
      )}
    </div>
  )

  return owner ? content : <GuestFrame>{content}</GuestFrame>
}

function ServiceEditor({ index, service, disabled, onChange, onRemove }: {
  index: number
  service: ServiceDraft
  disabled: boolean
  onChange: (patch: Partial<ServiceDraft>) => void
  onRemove?: () => void
}) {
  const nameBad = service.name.trim() !== '' && length(service.name) < 2
  const priceBad = service.price !== '' && !priceValid(service.price)
  const durationBad = service.duration !== '' && !durationValid(service.duration)
  return (
    <fieldset className="surface service-editor">
      <legend className="visually-hidden">Услуга {index + 1}</legend>
      <div className="service-editor-head">
        <h3>Услуга {index + 1}</h3>
        {onRemove && <button type="button" className="icon-button subtle" aria-label={`Убрать услугу ${index + 1}`} disabled={disabled} onClick={onRemove}><Trash2 size={20} /></button>}
      </div>
      <Segmented label="Тип услуги" value={service.extra} disabled={disabled} onChange={(extra) => onChange({ extra })}
        options={[{ value: false, title: 'Основная' }, { value: true, title: 'Дополнительная' }]} />
      <HintedField label="Услуга" value={service.name} maxLength={60} disabled={disabled}
        error={nameBad ? 'От 2 до 60 символов' : undefined} placeholder="Например, Комплексная мойка" onChange={(event) => onChange({ name: event.target.value })} />
      <NumberField label="Цена" value={service.price} digits={6} suffix="₽" disabled={disabled}
        error={priceBad ? 'От 1 до 100 000 ₽' : undefined} onValue={(price) => onChange({ price })} />
      <div className="field">
        <span className="field-label">Длительность</span>
        <div className="chip-row">
          {DURATIONS.map((minutes) => (
            <Chip key={minutes} selected={service.duration === String(minutes)} disabled={disabled}
              onClick={() => onChange({ duration: String(minutes) })}>{duration(minutes)}</Chip>
          ))}
        </div>
      </div>
      <NumberField label="Своя длительность" value={service.duration} digits={3} suffix="мин" disabled={disabled}
        error={durationBad ? 'От 5 до 480 минут' : undefined} onValue={(minutes) => onChange({ duration: minutes })} />
      <TextArea label="Описание (необязательно)" value={service.description} maxLength={120} rows={2} disabled={disabled}
        hint={`Необязательно · ${textLength(service.description)}/120`} placeholder="Что входит в услугу" onChange={(event) => onChange({ description: event.target.value })} />
    </fieldset>
  )
}

function ApplicationPreview({ washName, address, description, posts, services, logo, cover, loyalty, contactPhone, onEdit }: {
  washName: string
  address: string
  description: string
  posts: number
  services: ServiceDraft[]
  logo: Blob | null
  cover: Blob | null
  loyalty: { ownerId: string; cashbackPercent: number; maxSpendPercent: number; validityDays: number }
  contactPhone: string
  onEdit: (step: number) => void
}) {
  const logoUrl = useObjectUrl(logo)
  const coverUrl = useObjectUrl(cover)
  const wash: Wash = {
    id: 'application-preview', ownerId: loyalty.ownerId, name: washName.trim(), address: address.trim(),
    latitude: 0, longitude: 0, posts, freePosts: posts, rating: 0, reviewCount: 0, distanceKm: 0,
    hours: '08:00–22:00', contactPhone, published: false, open: true, logoPath: null,
    description, coverPath: null,
  }
  return (
    <>
      <div className="application-preview-client">
        <WashDetailsView wash={wash} rules={loyalty} bonus={0} free={posts} preview titleAs="h3" logoUrl={logoUrl} coverUrl={coverUrl}
          services={services.map((service) => ({
            id: String(service.key), washId: wash.id, name: service.name.trim(), description: service.description.trim(),
            durationMinutes: Number(service.duration), price: Number(service.price), extra: service.extra, enabled: true,
          }))} />
      </div>
      <div className="application-preview-edit">
        <Button variant="outline" type="button" onClick={() => onEdit(0)}>Изменить мойку</Button>
        <Button variant="outline" type="button" onClick={() => onEdit(1)}>Изменить услуги</Button>
        <Button variant="outline" type="button" onClick={() => onEdit(2)}>Изменить оформление</Button>
      </div>
    </>
  )
}
