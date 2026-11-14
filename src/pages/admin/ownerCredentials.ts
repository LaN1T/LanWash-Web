import type { OwnerCredentials } from '../../api/types'
import { signedOutEvent } from '../../auth/AuthContext'

// Пароли владельцев, выданные администратором в этой вкладке, — как в Android, где они живут в памяти до смены
// аккаунта. Не попадают ни в localStorage, ни в адрес страницы: после перезагрузки пароль уже не показать.
let holder = ''
const issued = new Map<string, OwnerCredentials>()

// Выход стирает выданные пароли сразу, как в Android, даже если затем в этой же вкладке войдёт тот же администратор.
window.addEventListener(signedOutEvent, () => {
  issued.clear()
  holder = ''
})

export function issuedCredentials(adminId: string, applicationId: string) {
  return holder === adminId ? issued.get(applicationId) ?? null : null
}

export function rememberCredentials(adminId: string, applicationId: string, credentials: OwnerCredentials) {
  if (holder !== adminId) {
    issued.clear()
    holder = adminId
  }
  issued.set(applicationId, credentials)
}
