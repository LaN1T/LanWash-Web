import { CheckCircle } from './Icon'

export function passwordScore(password: string) {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score++
  if (/[a-zа-я]/.test(password) && /[A-ZА-Я]/.test(password)) score++
  if (/\d/.test(password)) score++
  if (/[^\p{L}\p{N}\s]/u.test(password)) score++
  return score
}

export default function PasswordStrength({ password }: { password: string }) {
  const score = passwordScore(password)
  return (
    <div className="password-strength">
      <div className="strength-line"><span>{[1, 2, 3, 4].map((step) => <i key={step} className={step <= score ? `filled score-${score}` : ''} />)}</span><small>{['Придумайте пароль', 'Слабый пароль', 'Средний пароль', 'Хороший пароль', 'Надёжный пароль'][score]}</small></div>
      <div className="password-rules">
        <span className={password.length >= 8 ? 'met' : ''}><CheckCircle size={15} />Не менее 8 символов</span>
        <span className={/[a-zа-я]/.test(password) && /[A-ZА-Я]/.test(password) ? 'met' : ''}><CheckCircle size={15} />Заглавная и строчная</span>
        <span className={/\d/.test(password) ? 'met' : ''}><CheckCircle size={15} />Есть цифра</span>
        <span className={/[^\p{L}\p{N}\s]/u.test(password) ? 'met' : ''}><CheckCircle size={15} />Есть спецсимвол</span>
      </div>
    </div>
  )
}
