import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiMocks = vi.hoisted(() => ({
  addUser: vi.fn(),
  changePassword: vi.fn(),
  deleteUser: vi.fn(),
  getLoginUser: vi.fn(),
  listUserVoByPage: vi.fn(),
  updateUser: vi.fn(),
  userLogin: vi.fn(),
  userLogout: vi.fn(),
  userRegister: vi.fn(),
}))

vi.mock('@/api/userController', () => apiMocks)

import { changeUserPassword, createUser } from '@/services/user'

describe('user service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads the created user id and one-time password from UserAddResultVO', async () => {
    apiMocks.addUser.mockResolvedValue({
      data: {
        code: 0,
        data: { userId: 301, initialPassword: 'Unique-Temp-9!xQ' },
      },
    })

    await expect(createUser({ userAccount: 'created-user' })).resolves.toEqual({
      userId: '301',
      initialPassword: 'Unique-Temp-9!xQ',
    })
  })

  it('does not silently accept a created user response without credentials', async () => {
    apiMocks.addUser.mockResolvedValue({
      data: {
        code: 0,
        data: { userId: 302 },
      },
    })

    await expect(createUser({ userAccount: 'missing-secret' })).rejects.toThrow(
      '用户已创建，但服务端没有返回初始密码，请勿重复创建',
    )
  })

  it('unwraps a successful password change response', async () => {
    apiMocks.changePassword.mockResolvedValue({ data: { code: 0, data: true } })

    await expect(
      changeUserPassword({
        oldPassword: 'Initial-Password-1!',
        newPassword: 'New-Password-2!',
        checkPassword: 'New-Password-2!',
      }),
    ).resolves.toBe(true)
  })
})
