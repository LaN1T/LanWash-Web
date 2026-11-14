import { useState } from 'react'
import Copy from '../../components/icons/Copy'
import Eye from '../../components/icons/Eye'
import EyeOff from '../../components/icons/EyeOff'
import { useToast } from '../../components/ui'
import { formatPhone } from '../../utils/format'
import '../../styles/business.css'

/**
 * Логин и выданный пароль с кнопкой копирования: владельцу при одобрении заявки и сотруднику при создании аккаунта.
 * В постоянных списках пароль скрыт, пока его не откроют, — экран могут видеть посторонние.
 */
export default function CredentialCard({ title, phone, password, concealed = false }: {
  title: string
  phone: string
  password: string
  concealed?: boolean
}) {
  const toast = useToast()
  const [visible, setVisible] = useState(!concealed)

  async function copy() {
    try {
      await navigator.clipboard.writeText(password)
      toast('Пароль скопирован')
    } catch {
      toast('Не удалось скопировать. Выделите пароль и скопируйте вручную')
    }
  }

  return (
    <div className="credential-card">
      <span className="credential-title">{title}</span>
      <div className="credential-body">
        <span>
          <strong>{formatPhone(phone)}</strong>
          <code aria-label={visible ? `Пароль ${password}` : 'Пароль скрыт'}>{visible ? password : '••••••••••'}</code>
        </span>
        {concealed && (
          <button type="button" className="icon-button subtle" onClick={() => setVisible(!visible)} aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}>
            {visible ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
        <button type="button" className="icon-button" onClick={() => void copy()} aria-label="Скопировать пароль"><Copy size={20} /></button>
      </div>
    </div>
  )
}
