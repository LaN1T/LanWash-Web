import { useState } from 'react'
import { api } from '../../api/client'
import type { Employee, Wash } from '../../api/types'
import Badge from '../../components/icons/Badge'
import Key from '../../components/icons/Key'
import Phone from '../../components/icons/Phone'
import { Button, Dialog, ErrorMessage, Field } from '../../components/ui'
import { textLength } from '../../domain/validation'
import { useAction } from '../../hooks/useAction'
import { phoneDigits, phoneText } from '../../utils/phone'
import CredentialCard from '../business/CredentialCard'
import { Chip, MissingHint, Note } from '../business/form'

// Сотрудник мойки — как EmployeeSheet в Android. Пароль придумывает сервер и возвращает в ответе;
// владелец видит его в снимке, пока сотрудник не сменит пароль. Границы — как AddEmployee в app/business.go.

const POSITIONS = ['Кассир', 'Оператор', 'Управляющий']

export function AddEmployeeDialog({ wash, onClose, onCreated }: { wash: Wash; onClose: () => void; onCreated: (employee: Employee) => void }) {
  const { run, loading, error } = useAction()
  const [name, setName] = useState('')
  const [position, setPosition] = useState('')
  const [phone, setPhone] = useState('')

  const missing: string[] = []
  if (textLength(name.trim()) < 2) missing.push('имя')
  if (!position.trim()) missing.push('должность')
  if (phone.length !== 10) missing.push('телефон')

  async function create() {
    const result: { employee?: Employee } = {}
    const done = await run(async () => { result.employee = await api.addEmployee(wash.id, name.trim(), position.trim(), `+7${phone}`) })
    if (done && result.employee) onCreated(result.employee)
  }

  return (
    <Dialog title="Добавить сотрудника" description={`${wash.name}. Сотрудник видит записи и заявки только назначенной ему мойки.`} onClose={onClose} locked={loading}>
      <form className="dialog-form" onSubmit={(event) => { event.preventDefault(); if (!missing.length) void create() }}>
        <Field label="Имя сотрудника" name="employeeName" value={name} maxLength={60} autoComplete="off" disabled={loading}
          icon={<Badge size={20} />} onChange={(event) => setName(event.target.value)} />
        <div className="hinted-field">
          <Field label="Должность" name="employeePosition" value={position} maxLength={40} autoComplete="off" disabled={loading}
            onChange={(event) => setPosition(event.target.value)} />
          <div className="chip-row" role="group" aria-label="Выбрать должность">
            {POSITIONS.map((option) => <Chip key={option} selected={position === option} disabled={loading} onClick={() => setPosition(option)}>{option}</Chip>)}
          </div>
        </div>
        <Field label="Телефон" name="employeePhone" value={phoneText(phone)} inputMode="tel" autoComplete="off" placeholder="+7 (___) ___-__-__"
          icon={<Phone size={20} />} disabled={loading} onChange={(event) => setPhone(phoneDigits(event.target.value))} />
        <Note icon={<Key size={20} />}>Пароль придумает приложение — вы увидите его сразу после создания.</Note>
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={missing.length > 0}>Создать аккаунт</Button>
        <MissingHint missing={missing} />
      </form>
    </Dialog>
  )
}

export function EmployeeCreatedDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  return (
    <Dialog title="Аккаунт сотрудника создан"
      description="Передайте сотруднику логин и пароль для входа в LanWash Бизнес. Пароль виден здесь, пока сотрудник не сменит его в профиле."
      onClose={onClose}>
      {employee.temporaryPassword
        ? <CredentialCard title="Вход в LanWash Бизнес" phone={employee.phone} password={employee.temporaryPassword} />
        : <Note icon={<Key size={20} />}>Сотрудник сменил выданный пароль</Note>}
      <div className="dialog-actions"><Button onClick={onClose}>Готово</Button></div>
    </Dialog>
  )
}
