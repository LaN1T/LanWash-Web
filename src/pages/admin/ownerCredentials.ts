import type { OwnerCredentials } from '../../api/types'

// Пароли владельцев, выданные администратором в этой вкладке, — как в Android, где они живут в памяти до смены
// аккаунта. Не попадают ни в localStorage, ни в адрес страницы: после перезагрузки пароль уже не показать.
let holder = ''
const issued = new Map<string, OwnerCredentials>()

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
