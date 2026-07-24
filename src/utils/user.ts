export type UserRole = 'user' | 'admin'
export type UserId = string

export type LoginUser = Omit<API.UserLoginVO, 'id'> & { id?: UserId }
export type UserRecord = Omit<API.UserVO, 'id'> & { id?: UserId }
export type UserEditableSource = Pick<
  API.UserVO,
  'userAccount' | 'userName' | 'userAvatar' | 'userProfile' | 'userRole'
>

export interface UserEditorValues {
  userAccount: string
  userName: string
  userAvatar: string
  userProfile: string
  userRole: UserRole
}

export const userRoleOptions: Array<{ label: string; value: UserRole }> = [
  { label: '普通用户', value: 'user' },
  { label: '管理员', value: 'admin' },
]

export function normalizeUserId(value: unknown): UserId | undefined {
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return value
  }

  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
    return String(value)
  }

  return undefined
}

export function normalizePageTotal(value: unknown): number {
  const total = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return typeof total === 'number' && Number.isSafeInteger(total) && total >= 0 ? total : 0
}

export function getUserRoleLabel(role?: string): string {
  return userRoleOptions.find((option) => option.value === role)?.label ?? '未知角色'
}

export function getUserDisplayName(
  user?: Pick<UserEditableSource, 'userName' | 'userAccount'> | null,
): string {
  return user?.userName?.trim() || user?.userAccount?.trim() || '未命名用户'
}

export function getUserInitial(
  user?: Pick<UserEditableSource, 'userName' | 'userAccount'> | null,
): string {
  return getUserDisplayName(user).slice(0, 1).toUpperCase()
}

export function getSafeAvatarUrl(value?: string): string | undefined {
  if (!value) {
    return undefined
  }

  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

export function formatUserDate(value?: string): string {
  if (!value) {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}
