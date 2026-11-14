import { useState } from 'react'
import { api } from '../../api/client'
import { mediaUrl } from '../../api/media'
import type { Wash } from '../../api/types'
import AddAPhoto from '../../components/icons/AddAPhoto'
import Droplets from '../../components/icons/Droplets'
import ImageIcon from '../../components/icons/ImageIcon'
import { Button, Dialog, ErrorMessage, Field, useToast } from '../../components/ui'
import { isValidWashHours, textLength } from '../../domain/validation'
import { useAction } from '../../hooks/useAction'
import { BlobImage, imageTypeError, isAcceptedImage, PickImageButton, TextArea, Toggle } from '../business/form'
import ImageCropDialog from '../business/ImageCropDialog'
import { useMediaUploads } from '../business/uploads'

// Профиль мойки — как EditWashProfileSheet в Android: шапка, логотип, время работы и описание.
// Новые фото уходят на сервер только при сохранении. Удаление шапки — отдельный запрос после сохранения профиля.

const ROUND_CLOCK = 'Круглосуточно'
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/

function initialHours(hours: string) {
  const [from = '', to = ''] = hours.split('–')
  return { from: timePattern.test(from) ? from : '08:00', to: timePattern.test(to) ? to : '22:00' }
}

export default function WashProfileDialog({ wash, onClose }: { wash: Wash; onClose: () => void }) {
  const toast = useToast()
  const { run, loading, error } = useAction()
  const { upload, submit } = useMediaUploads()
  const [description, setDescription] = useState(wash.description)
  const [roundClock, setRoundClock] = useState(wash.hours === ROUND_CLOCK)
  const [from, setFrom] = useState(() => initialHours(wash.hours).from)
  const [to, setTo] = useState(() => initialHours(wash.hours).to)
  const [logo, setLogo] = useState<Blob | null>(null)
  const [cover, setCover] = useState<Blob | null>(null)
  const [coverRemoved, setCoverRemoved] = useState(false)
  const [cropping, setCropping] = useState<{ file: File; wide: boolean } | null>(null)
  const [pictureError, setPictureError] = useState('')

  const hours = roundClock ? ROUND_CLOCK : `${from}–${to}`
  const hoursValid = isValidWashHours(hours)
  const currentCover = coverRemoved ? null : mediaUrl(wash.coverPath)
  const currentLogo = mediaUrl(wash.logoPath)
  const hasCover = Boolean(cover) || Boolean(currentCover)
  const changed = description.trim() !== wash.description || hours !== wash.hours || Boolean(logo) || Boolean(cover) || (coverRemoved && Boolean(wash.coverPath))

  function pick(files: File[], wide: boolean) {
    setPictureError('')
    if (!isAcceptedImage(files[0])) setPictureError(imageTypeError)
    else setCropping({ file: files[0], wide })
  }

  async function save() {
    const saved = await run(() => submit(async () => {
      const coverMediaId = cover ? await upload('cover', cover) : undefined
      const logoMediaId = logo ? await upload('logo', logo) : undefined
      await api.updateWashProfile(wash.id, description.trim(), hours, coverMediaId, logoMediaId)
      if (coverRemoved && !cover && wash.coverPath) await api.removeWashCover(wash.id)
    }))
    if (!saved) return
    toast('Сохранено')
    onClose()
  }

  // Пока фото кадрируется, вместо профиля открыт диалог кадрирования: Esc закрывает только его, введённое сохраняется.
  if (cropping) {
    return (
      <ImageCropDialog file={cropping.file} wide={cropping.wide} onClose={() => setCropping(null)}
        onDone={(result) => {
          if (cropping.wide) {
            setCover(result)
            setCoverRemoved(false)
          } else setLogo(result)
          setCropping(null)
        }} />
    )
  }

  return (
    <Dialog title="Редактировать профиль" description={wash.name} onClose={onClose} locked={loading} wide>
      <form className="dialog-form" onSubmit={(event) => { event.preventDefault(); if (changed && hoursValid) void save() }}>
        <h3 className="dialog-subtitle">Фото шапки (необязательно)</h3>
        <div className="cover-box">
          {cover ? <BlobImage blob={cover} alt="Новое фото шапки" /> : currentCover ? <img src={currentCover} alt="Фото шапки" /> : <span><ImageIcon size={34} />Фото мойки снаружи, 16:9</span>}
        </div>
        <div className="button-row">
          <PickImageButton label={hasCover ? 'Заменить фото шапки' : 'Добавить фото шапки'} icon={<AddAPhoto size={19} />} disabled={loading}
            onFiles={(files) => pick(files, true)} />
          {hasCover && (
            <Button variant="danger" type="button" disabled={loading} onClick={() => { setCover(null); setCoverRemoved(true) }}>Убрать фото</Button>
          )}
        </div>

        <h3 className="dialog-subtitle">Логотип мойки</h3>
        <div className="brand-card-row">
          <span className="apply-logo small">
            {logo ? <BlobImage blob={logo} alt="Новый логотип" /> : currentLogo ? <img src={currentLogo} alt="Логотип" /> : <Droplets size={26} />}
          </span>
          <PickImageButton label={logo || currentLogo ? 'Заменить логотип' : 'Добавить логотип'} disabled={loading} onFiles={(files) => pick(files, false)} />
        </div>
        <ErrorMessage>{pictureError}</ErrorMessage>

        <h3 className="dialog-subtitle">Время работы</h3>
        <div className="surface-soft-box">
          <Toggle label="Круглосуточно" checked={roundClock} onChange={setRoundClock} disabled={loading} />
        </div>
        {!roundClock && (
          <div className="form-grid">
            <Field label="с (ЧЧ:ММ)" name="hoursFrom" type="time" value={from} disabled={loading} onChange={(event) => setFrom(event.target.value)} />
            <Field label="до (ЧЧ:ММ)" name="hoursTo" type="time" value={to} disabled={loading} onChange={(event) => setTo(event.target.value)} />
          </div>
        )}
        {!hoursValid && <p className="field-support" role="alert">Введите время в формате ЧЧ:ММ, начало раньше конца</p>}

        <TextArea label="Описание мойки (необязательно)" value={description} maxLength={500} disabled={loading}
          hint={`${textLength(description)}/500`} onChange={(event) => setDescription(event.target.value)} />
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={!changed || !hoursValid}>Сохранить</Button>
      </form>
    </Dialog>
  )
}
