import { useMemo, useState } from 'react'
import { api } from '../../api/client'
import type { OperationType, WalletOperation } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import Download from '../../components/icons/Download'
import History from '../../components/icons/History'
import List from '../../components/icons/List'
import { Button, EmptyState, ErrorMessage, useToast } from '../../components/ui'
import { dayKey, relativeDay } from '../../domain/time'
import { useAction } from '../../hooks/useAction'
import { useNow } from '../../hooks/useNow'
import { BackLink, OperationRow, operationText, ownerIdOf } from './OwnerCommon'

// Журнал операций сети — как OwnerJournal в Android: фильтр по типу, группы по дням, «Показать раньше»
// (история старше снимка, OlderHistory.kt) и экспорт CSV.

const FILTERS: OperationType[] = ['PAYMENT', 'CASHBACK', 'SPEND', 'EXPIRED']
const yearFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', year: 'numeric' })

type Older = { items: WalletOperation[]; cursor: number | null; exhausted: boolean; loading: boolean; error: string }

export default function OwnerJournalPage() {
  const { snapshot, currentUser } = useSession()
  const ownerId = ownerIdOf(currentUser)
  const now = useNow()
  const toast = useToast()
  const csv = useAction()
  const [filter, setFilter] = useState<OperationType | null>(null)
  const [older, setOlder] = useState<Older>({ items: [], cursor: null, exhausted: false, loading: false, error: '' })

  const all = useMemo(() => {
    const byId = new Map<string, WalletOperation>()
    for (const operation of [...snapshot.operations, ...older.items]) {
      if (operation.ownerId === ownerId && !byId.has(operation.id)) byId.set(operation.id, operation)
    }
    return [...byId.values()].sort((a, b) => b.createdAt - a.createdAt)
  }, [snapshot, older.items, ownerId])
  const operations = useMemo(() => (filter ? all.filter((operation) => operation.type === filter) : all), [all, filter])

  const groups = useMemo(() => {
    const result: { key: string; title: string; items: WalletOperation[] }[] = []
    const thisYear = yearFormat.format(now)
    for (const operation of operations) {
      const key = dayKey(operation.createdAt)
      const last = result[result.length - 1]
      if (last?.key === key) last.items.push(operation)
      else {
        const year = yearFormat.format(operation.createdAt)
        result.push({ key, title: `${relativeDay(operation.createdAt, now)}${year !== thisYear ? ` ${year}` : ''}`, items: [operation] })
      }
    }
    return result
  }, [operations, now])

  /** Следующая страница истории: первая — от самой старой операции на экране, граница включается (+1 мс), дубли убираются по id. */
  async function loadOlder() {
    if (older.loading || older.exhausted) return
    const oldest = all.length ? all[all.length - 1].createdAt : Date.now()
    setOlder((state) => ({ ...state, loading: true, error: '' }))
    try {
      const page = await api.operationsHistory(older.cursor ?? oldest + 1)
      setOlder((state) => ({
        items: [...state.items, ...page.items],
        cursor: page.next,
        exhausted: page.next === null || page.items.length === 0,
        loading: false,
        error: '',
      }))
    } catch (cause) {
      setOlder((state) => ({ ...state, loading: false, error: cause instanceof Error ? cause.message : 'Не удалось загрузить историю' }))
    }
  }

  async function exportCsv() {
    const done = await csv.run(async () => {
      const file = await api.operationsCsv()
      // BOM в начале, как в Android: без него Excel открывает кириллицу в UTF-8 нечитаемой.
      const url = URL.createObjectURL(new Blob(['﻿', file], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'lanwash-operations.csv'
      document.body.append(link)
      link.click()
      link.remove()
      // Браузеру нужно мгновение, чтобы начать скачивание, после этого файл в памяти больше не нужен.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, { refresh: false })
    if (done) toast('CSV сохранён')
  }

  return (
    <div className="page owner-page">
      <BackLink to="/owner">Обзор</BackLink>
      <header className="page-header page-header-row">
        <span>
          <h1>Журнал операций</h1>
          <p>Оплаты, бонусы и экспорт CSV</p>
        </span>
        <Button variant="secondary" className="header-action" loading={csv.loading} onClick={() => void exportCsv()} aria-label="Экспортировать CSV">
          {!csv.loading && <Download size={20} />}<span>Экспортировать CSV</span>
        </Button>
      </header>
      <ErrorMessage>{csv.error}</ErrorMessage>

      <div className="network-tabs" role="group" aria-label="Тип операций">
        <button type="button" className={filter === null ? 'active' : ''} aria-pressed={filter === null} onClick={() => setFilter(null)}>Все</button>
        {FILTERS.map((type) => (
          <button type="button" key={type} className={filter === type ? 'active' : ''} aria-pressed={filter === type} onClick={() => setFilter(type)}>{operationText[type]}</button>
        ))}
      </div>

      {operations.length === 0 && <EmptyState icon={<List size={28} />} title="Операций пока нет">Оплаты, кешбэк и списания бонусов появятся здесь.</EmptyState>}
      {groups.map((group) => (
        <section className="journal-day" key={group.key}>
          <h2>{group.title}</h2>
          <div className="surface group-list">
            {group.items.map((operation) => <OperationRow key={operation.id} operation={operation} snapshot={snapshot} />)}
          </div>
        </section>
      ))}

      {!older.exhausted && (
        <div className="journal-older">
          <ErrorMessage>{older.error}</ErrorMessage>
          <Button variant="secondary" loading={older.loading} onClick={() => void loadOlder()}>{!older.loading && <History size={19} />}Показать раньше</Button>
        </div>
      )}
    </div>
  )
}
