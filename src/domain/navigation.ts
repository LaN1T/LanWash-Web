import type { Role } from '../api/types'

export const startRoute: Record<Role, string> = {
  CLIENT: '/washes',
  OWNER: '/owner',
  EMPLOYEE: '/employee',
  ADMIN: '/admin/applications',
}

export function authRedirectPath(pathname: string, role: Role) {
  return pathname === '/' || pathname === '/business' ? startRoute[role] : null
}
