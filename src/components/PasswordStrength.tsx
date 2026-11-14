import CheckCircle from './icons/CheckCircle'
import RadioButtonUnchecked from './icons/RadioButtonUnchecked'

export function passwordScore(password: string) {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score++
  if (/[a-zа-я]/.test(password) && /[A-ZА-Я]/.test(password)) score++
  if (/\d/.test(password)) score++
  if (/[^\p{L}\p{N}\s]/u.test(password)) score++
  return score
}

function Rule({ met, children }: { met: boolean; children: React.ReactNode }) {
  return <span className={met ? 'met' : ''}>{met ? <CheckCircle size={15} /> : <RadioButtonUnchecked size={15} />}{children}</span>
}

export default function PasswordStrength({ password }: { password: string }) {
  const score = passwordScore(password)
  return (
    <div className="password-strength">
      <div className="strength-line"><span>{[1, 2, 3, 4].map((step) => <i key={step} className={step <= score ? `filled score-${score}` : ''} />)}</span><small>{['Придумайте пароль', 'Слабый пароль', 'Средний пароль', 'Хороший пароль', 'Надёжный пароль'][score]}</small></div>
      <div className="password-rules">
        <Rule met={password.length >= 8}>Не менее 8 символов</Rule>
        <Rule met={/[a-zа-я]/.test(password) && /[A-ZА-Я]/.test(password)}>Заглавная и строчная</Rule>
        <Rule met={/\d/.test(password)}>Есть цифра</Rule>
        <Rule met={/[^\p{L}\p{N}\s]/u.test(password)}>Есть спецсимвол</Rule>
      </div>
    </div>
  )
}
