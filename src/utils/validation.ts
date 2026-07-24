export const MIN_ACCOUNT_LENGTH = 4
export const MIN_PASSWORD_LENGTH = 8

export async function validateAccountLength(_rule: unknown, value?: string): Promise<void> {
  const account = typeof value === 'string' ? value.trim() : ''

  if (!account) {
    return
  }

  if (account.length < MIN_ACCOUNT_LENGTH) {
    throw new Error(`账号至少需要 ${MIN_ACCOUNT_LENGTH} 个字符`)
  }
}

export async function validatePasswordLength(_rule: unknown, value?: string): Promise<void> {
  if (!value) {
    return
  }

  if (value.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`密码至少需要 ${MIN_PASSWORD_LENGTH} 个字符`)
  }
}

export async function validateDifferentPassword(
  value: string | undefined,
  currentPassword: string | undefined,
): Promise<void> {
  if (value && currentPassword && value === currentPassword) {
    throw new Error('新密码不能与初始密码相同')
  }
}

export async function validateMatchingPassword(
  value: string | undefined,
  expectedPassword: string | undefined,
  message = '两次输入的密码不一致',
): Promise<void> {
  if (value && value !== expectedPassword) {
    throw new Error(message)
  }
}
