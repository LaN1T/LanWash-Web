import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../api/client'
import type { WashApplication } from '../../api/types'
import { useAction } from '../../hooks/useAction'
import { Button, Dialog, ErrorMessage, Field, useToast } from '../../components/ui'
import Check from '../../components/icons/Check'
import LocalCarWash from '../../components/icons/LocalCarWash'
import Storefront from '../../components/icons/Storefront'
import UserRound from '../../components/icons/UserRound'
import { digits, lengthWithin, limitText, TextAreaField } from './parts'

/** Модератор исправляет заявку до решения, если заявитель ошибся: лимиты — как на сервере. */
export function EditApplicationDialog({ application, onClose }: { application: WashApplication; onClose: () => void }) {
  const toast = useToast()
  const { run, loading, error } = useAction()
  const [contact, setContact] = useState(application.contactName)
  const [name, setName] = useState(application.washName)
  const [address, setAddress] = useState(application.address)
  const [posts, setPosts] = useState(String(application.posts))
  const [description, setDescription] = useState(application.description)
  const postCount = Number(posts)
  const errors = {
    contact: lengthWithin(contact, 2, 60) ? undefined : 'Введите имя от 2 до 60 символов',
    name: lengthWithin(name, 2, 80) ? undefined : 'Название должно содержать от 2 до 80 символов',
    address: lengthWithin(address, 5, 160) ? undefined : 'Адрес должен содержать от 5 до 160 символов',
    posts: posts && postCount >= 1 && postCount <= 20 ? undefined : 'Укажите от 1 до 20 постов',
  }
  const valid = !errors.contact && !errors.name && !errors.address && !errors.posts
  const changed = contact.trim() !== application.contactName || name.trim() !== application.washName || address.trim() !== application.address ||
    postCount !== application.posts || description.trim() !== application.description

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!valid || !changed) return
    const fields = { contactName: contact.trim(), washName: name.trim(), address: address.trim(), posts: postCount, description: description.trim() }
    if (await run(() => api.updateWashApplication(application.id, fields))) {
      toast('Сохранено')
      onClose()
    }
  }

  return (
    <Dialog title="Исправить заявку" description={application.washName} onClose={onClose} locked={loading} wide>
      <form className="admin-form" onSubmit={save} noValidate>
        <Field label="Контактное лицо" name="contactName" value={contact} onChange={(event) => setContact(limitText(event.target.value, 60))}
          icon={<UserRound size={20} />} autoComplete="off" disabled={loading} error={errors.contact} />
        <Field label="Название мойки" name="washName" value={name} onChange={(event) => setName(limitText(event.target.value, 80))}
          icon={<Storefront size={20} />} autoComplete="off" disabled={loading} error={errors.name} />
        <TextAreaField label="Адрес" name="address" value={address} max={160} rows={2} onChange={(event) => setAddress(limitText(event.target.value, 160))}
          disabled={loading} error={errors.address} />
        <Field label="Количество постов" name="posts" value={posts} onChange={(event) => setPosts(digits(event.target.value, 2))}
          icon={<LocalCarWash size={20} />} inputMode="numeric" autoComplete="off" disabled={loading} error={errors.posts} />
        <TextAreaField label="Описание мойки (необязательно)" name="description" value={description} max={500} rows={3}
          onChange={(event) => setDescription(limitText(event.target.value, 500))} disabled={loading} />
        <ErrorMessage>{error}</ErrorMessage>
        <div className="dialog-actions">
          <Button variant="ghost" type="button" onClick={onClose} disabled={loading}>Отмена</Button>
          <Button type="submit" loading={loading} disabled={!valid || !changed}>Сохранить</Button>
        </div>
      </form>
    </Dialog>
  )
}

const presetReasons = ['Проверьте ИНН и данные владельца', 'Адрес не найден', 'Нет фото поста', 'Мойка уже есть на карте']

/** Отклонение с обязательной причиной: заявитель увидит её в своей заявке. */
export function RejectDialog({ application, onClose, onRejected }: { application: WashApplication; onClose: () => void; onRejected: () => void }) {
  const { run, loading, error } = useAction()
  const [reasons, setReasons] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const text = [...reasons, comment.trim()].filter(Boolean).join('. ')

  function toggle(reason: string) {
    setReasons((current) => (current.includes(reason) ? current.filter((item) => item !== reason) : [...current, reason]))
  }

  async function reject(event: FormEvent) {
    event.preventDefault()
    if (text.length < 3) return
    if (await run(() => api.decideWashApplication(application.id, { approve: false, reason: text }))) onRejected()
  }

  return (
    <Dialog title="Отклонить заявку" description={`Владелец мойки «${application.washName}» увидит причину и сможет подать заявку заново.`}
      onClose={onClose} locked={loading} wide>
      <form className="admin-form" onSubmit={reject}>
        <div className="admin-chips" role="group" aria-label="Причина отклонения">
          {presetReasons.map((reason) => {
            const selected = reasons.includes(reason)
            return (
              <button type="button" key={reason} className={`admin-chip ${selected ? 'selected' : ''}`} aria-pressed={selected}
                onClick={() => toggle(reason)} disabled={loading}>
                {selected && <Check size={16} />}{reason}
              </button>
            )
          })}
        </div>
        <TextAreaField label="Комментарий владельцу (необязательно)" name="comment" value={comment} max={200} rows={2}
          onChange={(event) => setComment(limitText(event.target.value, 200))} disabled={loading} />
        {text.length >= 3
          ? <p className="admin-reason-preview"><span>Владелец увидит:</span> {text}</p>
          : <p className="admin-field-hint">Выберите причину или напишите комментарий.</p>}
        <ErrorMessage>{error}</ErrorMessage>
        <div className="dialog-actions">
          <Button variant="ghost" type="button" onClick={onClose} disabled={loading}>Отмена</Button>
          <Button variant="danger" type="submit" loading={loading} disabled={text.length < 3}>Отклонить заявку</Button>
        </div>
      </form>
    </Dialog>
  )
}
