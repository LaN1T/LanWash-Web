import { useState } from 'react'
import { api } from '../../api/client'
import type { Service } from '../../api/types'
import Info from '../../components/icons/Info'
import { Button, Dialog, ErrorMessage, useToast } from '../../components/ui'
import { textLength } from '../../domain/validation'
import { useAction } from '../../hooks/useAction'
import { HintedField, MissingHint, Note, NumberField, Segmented, TextArea, Toggle } from '../business/form'

// Услуга мойки — как ServiceSheet в Android. Границы — как на сервере (app/business.go: ServiceInput.validate).

const inRange = (value: string, min: number, max: number) => value !== '' && Number(value) >= min && Number(value) <= max

export default function ServiceDialog({ washId, service, onClose }: { washId: string; service: Service | null; onClose: () => void }) {
  const toast = useToast()
  const { run, loading, error } = useAction()
  const [extra, setExtra] = useState(service?.extra ?? false)
  const [name, setName] = useState(service?.name ?? '')
  const [price, setPrice] = useState(service ? String(service.price) : '')
  const [duration, setDuration] = useState(service ? String(service.durationMinutes) : '40')
  const [description, setDescription] = useState(service?.description ?? '')
  const [enabled, setEnabled] = useState(service?.enabled ?? true)

  const missing: string[] = []
  if (textLength(name.trim()) < 2 || textLength(name.trim()) > 60) missing.push('название')
  if (!inRange(price, 1, 100_000)) missing.push('цена')
  if (!inRange(duration, 5, 480)) missing.push('длительность')

  async function save() {
    const fields = { name: name.trim(), description: description.trim(), price: Number(price), durationMinutes: Number(duration), extra }
    const saved = await run(() => (service ? api.updateService(service.id, { ...fields, enabled }) : api.addService(washId, fields)))
    if (!saved) return
    toast(service ? 'Сохранено' : 'Услуга добавлена')
    onClose()
  }

  return (
    <Dialog title={service?.name ?? 'Добавить услугу'} onClose={onClose} locked={loading}>
      <form className="dialog-form" onSubmit={(event) => { event.preventDefault(); if (!missing.length) void save() }}>
        <Segmented label="Тип услуги" value={extra} disabled={loading} onChange={setExtra}
          options={[{ value: false, title: 'Основная' }, { value: true, title: 'Дополнительная' }]} />
        <HintedField label="Услуга" value={name} maxLength={60} disabled={loading} onChange={(event) => setName(event.target.value)} />
        <div className="form-grid">
          <NumberField label="Цена" value={price} onValue={setPrice} digits={6} suffix="₽" hint="От 1 до 100 000 ₽" disabled={loading}
            error={price !== '' && !inRange(price, 1, 100_000) ? 'От 1 до 100 000 ₽' : undefined} />
          <NumberField label="Длительность" value={duration} onValue={setDuration} digits={3} suffix="мин" hint="От 5 до 480 минут" disabled={loading}
            error={duration !== '' && !inRange(duration, 5, 480) ? 'От 5 до 480 минут' : undefined} />
        </div>
        <TextArea label="Описание (необязательно)" value={description} maxLength={200} rows={2} disabled={loading}
          hint={`${textLength(description)}/200`} onChange={(event) => setDescription(event.target.value)} />
        {service && (
          <div className="surface-soft-box">
            <Toggle label="Доступна клиентам" description="Выключенную услугу клиенты не увидят, созданные записи сохранятся"
              checked={enabled} onChange={setEnabled} disabled={loading} />
          </div>
        )}
        <Note icon={<Info size={20} />}>Новая цена появится в следующих записях. Уже созданные записи сохранят свою цену.</Note>
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={missing.length > 0}>Сохранить</Button>
        <MissingHint missing={missing} />
      </form>
    </Dialog>
  )
}
