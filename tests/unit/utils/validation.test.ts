import { describe, expect, it } from 'vitest'

import {
  validateAccountLength,
  validateDifferentPassword,
  validateMatchingPassword,
  validatePasswordLength,
} from '@/utils/validation'

describe('form validation', () => {
  it('leaves an empty account to the required rule', async () => {
    await expect(validateAccountLength(undefined, '')).resolves.toBeUndefined()
    await expect(validateAccountLength(undefined, '   ')).resolves.toBeUndefined()
  })

  it('checks account length only after a value exists', async () => {
    await expect(validateAccountLength(undefined, 'abc')).rejects.toThrow(
      '账号至少需要 4 个字符',
    )
    await expect(validateAccountLength(undefined, 'abcd')).resolves.toBeUndefined()
  })

  it('leaves an empty password to the required rule', async () => {
    await expect(validatePasswordLength(undefined, '')).resolves.toBeUndefined()
  })

  it('rejects reusing the initial password', async () => {
    await expect(
      validateDifferentPassword('Initial-Password-1!', 'Initial-Password-1!'),
    ).rejects.toThrow('新密码不能与初始密码相同')
  })

  it('rejects a mismatched confirmation while ignoring an empty value', async () => {
    await expect(validateMatchingPassword('', 'New-Password-2!')).resolves.toBeUndefined()
    await expect(
      validateMatchingPassword('Another-Password-3!', 'New-Password-2!'),
    ).rejects.toThrow('两次输入的密码不一致')
  })
})
