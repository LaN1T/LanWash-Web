import type { ReactNode } from 'react'
import CheckCircle from './icons/CheckCircle'
import RadioButtonUnchecked from './icons/RadioButtonUnchecked'
import { passwordScore } from '../domain/validation'

const levels = ['Придумайте пароль', 'Слабый пароль', 'Средний пароль', 'Хороший пароль', 'Надёжный пароль']

const hasLower = (password: string) => [...password].some((char) => char !== char.toUpperCase() && char === char.toLowerCase())
const hasUpper = (password: string) => [...password].some((char) => char !== char.toLowerCase() && char === char.toUpperCase())

function Rule({ met, children }: { met: boolean; children: ReactNode }) {
  return <span className={met ? 'met' : ''}>{met ? <CheckCircle size={15} /> : <RadioButtonUnchecked size={15} />}{children}</span>
}

/** Надёжность пароля — та же оценка, что на сервере и в Android (passwordScore). */
export default function PasswordStrength({ password }: { password: string }) {
  const score = passwordScore(password)
  return (
    <div className="password-strength">
      <div className={`strength-line score-${score}`}>
        <span aria-hidden="true">{[1, 2, 3, 4].map((step) => <i key={step} className={step <= score ? 'filled' : ''} />)}</span>
        <small>{levels[score]}</small>
      </div>
      <div className="password-rules">
        <Rule met={[...password].length >= 8}>Не менее 8 символов</Rule>
        <Rule met={hasLower(password) && hasUpper(password)}>Заглавная и строчная</Rule>
        <Rule met={/\p{Nd}/u.test(password)}>Есть цифра</Rule>
        <Rule met={/[^\p{L}\p{Nd}\s]/u.test(password)}>Есть спецсимвол</Rule>
      </div>
    </div>
  )
}
