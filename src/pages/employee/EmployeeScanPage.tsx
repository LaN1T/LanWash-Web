import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import type { ClientCard } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import ArrowLeft from '../../components/icons/ArrowLeft'
import Keyboard from '../../components/icons/Keyboard'
import QrScanner from '../../components/icons/QrScanner'
import Search from '../../components/icons/Search'
import { Button, EmptyState, ErrorMessage, Field, useToast } from '../../components/ui'
import { useAction } from '../../hooks/useAction'
import { useNow } from '../../hooks/useNow'
import { isPayableNow, nearestToday } from '../../domain/loyalty'
import { CLIENT_NOT_FOUND, parseScanCode, SCANNER_INVALID, withClientCard } from './cashier'
import { ArrivalDialog, PaymentDialog } from './CashierDialogs'
import QrCamera from './QrCamera'
import WalkInDialog from './WalkInDialog'
import '../../styles/employee.css'

type WalkIn = { clientId: string; pass: string | null }

/**
 * Сканер QR кассы (ScannerScreen и scanCode в Android): QR записи открывает приём оплаты, личный QR клиента —
 * его сегодняшнюю запись или визит без записи. Код можно ввести вручную или ручным сканером кассы.
 */
export default function EmployeeScanPage() {
  const { snapshot, currentUser, refresh } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const now = useNow()
  const lookup = useAction()
  const pay = useAction()
  const arrivalAction = useAction()
  const walkInAction = useAction()
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState('')
  const [checking, setChecking] = useState(false)
  const [pendingBooking, setPendingBooking] = useState<string | null>(null)
  const [card, setCard] = useState<ClientCard | null>(null)
  const [paymentId, setPaymentId] = useState<string | null>(null)
  const [arrival, setArrival] = useState<boolean | null>(null)
  const [walkIn, setWalkIn] = useState<WalkIn | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const handling = useRef(false)
  const washId = currentUser.washId ?? ''
  const data = useMemo(() => withClientCard(snapshot, card), [snapshot, card])
  const dialogOpen = paymentId !== null || walkIn !== null
  const busy = dialogOpen || lookup.loading || checking || pendingBooking !== null
  const blocked = useRef(busy)

  useEffect(() => { blocked.current = busy }, [busy])

  // QR записи, которой ещё нет в снимке (клиент записался только что): снимок обновлён — проверяем ещё раз.
  useEffect(() => {
    if (!pendingBooking) return
    const found = snapshot.appointments.find((item) => item.id === pendingBooking && item.washId === washId && isPayableNow(item, Date.now()))
    setPendingBooking(null)
    if (found) {
      blocked.current = true
      pay.setError('')
      setPaymentId(found.id)
    } else setNotice(SCANNER_INVALID)
  }, [pendingBooking, snapshot, washId, pay.setError])

  // Ручной сканер кассы печатает код как клавиатура: если поле не в фокусе, первый же символ переводит фокус в поле.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (blocked.current || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return
      const active = document.activeElement
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement ||
        (active instanceof HTMLElement && active.isContentEditable)) return
      input.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    // На кассе с мышью поле сразу готово к ручному сканеру; на телефоне клавиатура не закрывает камеру.
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  if (!washId) {
    return (
      <div className="page">
        <Link to="/employee" className="back-link"><ArrowLeft size={20} />Сегодня</Link>
        <EmptyState icon={<QrScanner size={30} />} title="Сотрудник не привязан к мойке">Попросите владельца назначить вас на мойку в LanWash Бизнес.</EmptyState>
      </div>
    )
  }

  function openPayment(id: string) {
    // Лист открывается сразу: коды, которые камера увидит до перерисовки, уже не обрабатываются.
    blocked.current = true
    pay.setError('')
    setPaymentId(id)
  }

  function closeAll() {
    setPaymentId(null)
    setArrival(null)
    setWalkIn(null)
    setCard(null)
  }

  /** Клиент найден по QR: его сегодняшняя запись в этой мойке или визит без записи. */
  function openClient(found: ClientCard, pass: string | null) {
    const client = found.users[0]
    if (!client) {
      setNotice(CLIENT_NOT_FOUND)
      return
    }
    const booking = nearestToday(withClientCard(snapshot, found).appointments, washId, client.id, Date.now())
    setCard(found)
    if (booking) openPayment(booking.id)
    else {
      blocked.current = true
      walkInAction.setError('')
      setWalkIn({ clientId: client.id, pass })
    }
  }

  /** Возвращает false, если код не принят (неизвестный формат, чужая запись или ошибка сервера). */
  async function handleCode(raw: string) {
    // Пока открыт лист оплаты или визита, камера продолжает видеть код — новые коды не обрабатываются.
    if (handling.current || blocked.current) return false
    handling.current = true
    setNotice('')
    lookup.setError('')
    try {
      const target = parseScanCode(raw)
      const at = Date.now()
      if (target.kind === 'booking') {
        // Запись этой мойки на сегодня или на будущий день: клиент мог перепутать дату и приехать раньше.
        const booking = snapshot.appointments.find((item) => item.id === target.appointmentId && item.washId === washId && isPayableNow(item, at))
        if (booking) {
          openPayment(booking.id)
          return true
        }
        setChecking(true)
        await refresh()
        setChecking(false)
        setPendingBooking(target.appointmentId)
        return true
      }
      if (target.kind === 'pass') {
        let found = null as ClientCard | null
        if (!(await lookup.run(async () => { found = await api.resolveClientPass(target.code) }, { refresh: false })) || !found) return false
        openClient(found, target.code)
        return true
      }
      if (target.kind === 'client') {
        const booking = nearestToday(snapshot.appointments, washId, target.clientId, at)
        if (booking) {
          openPayment(booking.id)
          return true
        }
        let found = null as ClientCard | null
        if (!(await lookup.run(async () => { found = await api.legacyClient(target.clientId) }, { refresh: false })) || !found) return false
        openClient(found, null)
        return true
      }
      setNotice(SCANNER_INVALID)
      return false
    } finally {
      handling.current = false
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const value = code.trim()
    if (!value) return
    if (await handleCode(value)) setCode('')
    // Неверный код выделен: следующий скан или ввод заменит его.
    else input.current?.select()
  }

  const payment = paymentId ? data.appointments.find((item) => item.id === paymentId) : undefined
  const walkInClient = walkIn ? data.users.find((user) => user.id === walkIn.clientId) : undefined
  const error = notice || lookup.error

  return (
    <div className="page employee-scan">
      <Link to="/employee" className="back-link"><ArrowLeft size={20} />Сегодня</Link>
      <header className="page-header">
        <h1>Сканер QR</h1>
        <p>Наведите на QR в телефоне клиента — подойдёт QR записи или личный</p>
      </header>

      <div className="employee-scan-layout">
        <div className="employee-scan-camera">
          <QrCamera paused={busy} message={lookup.loading ? 'Ищем клиента…' : checking ? 'Ищем запись…' : undefined}
            onCode={(value) => { void handleCode(value) }} />
          <ErrorMessage>{error}</ErrorMessage>
        </div>
        <section className="surface employee-manual">
          <h2>Не сканируется? Введите код</h2>
          <form onSubmit={submit}>
            <Field ref={input} label="Ввести код вручную" name="code" value={code} icon={<Keyboard size={20} />}
              onChange={(event) => setCode(event.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off"
              spellCheck={false} enterKeyHint="search" placeholder="lanwash:…" />
            <Button type="submit" loading={lookup.loading || checking} disabled={!code.trim() || dialogOpen}><Search size={19} />Найти</Button>
          </form>
          <p className="employee-hint">Подойдёт и ручной сканер кассы: он введёт код в это поле сам.</p>
        </section>
      </div>

      {payment && arrival === null && (
        <PaymentDialog key={payment.id} snapshot={data} appointment={payment} now={now} loading={pay.loading} error={pay.error}
          onClose={closeAll}
          onArrival={(arrived) => { arrivalAction.setError(''); setArrival(arrived) }}
          onConfirm={async (channel, quote) => {
            if (await pay.run(() => api.completeAppointment(payment.id, channel, quote))) {
              closeAll()
              toast('Оплата принята, бонусы начислены')
              navigate('/employee')
            }
          }} />
      )}
      {payment && arrival !== null && (
        <ArrivalDialog snapshot={data} appointment={payment} arrived={arrival} now={now} loading={arrivalAction.loading}
          error={arrivalAction.error} onClose={() => setArrival(null)}
          onConfirm={async () => {
            if (await arrivalAction.run(() => api.setArrived(payment.id, arrival))) {
              setArrival(null)
              toast(arrival ? 'Заезд отмечен' : 'Отметка заезда снята')
            }
          }} />
      )}
      {walkIn && walkInClient && (
        <WalkInDialog snapshot={data} washId={washId} client={walkInClient} now={now} loading={walkInAction.loading}
          error={walkInAction.error} onClose={closeAll}
          onConfirm={async (visit) => {
            const client = walkIn.pass ? { pass: walkIn.pass } : { clientId: walkIn.clientId }
            if (await walkInAction.run(() => api.completeWalkIn(client, visit.serviceIds, visit.bonusSpend, visit.channel, visit.subscriptionId))) {
              closeAll()
              toast('Визит проведён')
              navigate('/employee')
            }
          }} />
      )}
    </div>
  )
}
