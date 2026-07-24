import {
  addUser,
  changePassword,
  deleteUser,
  getLoginUser,
  listUserVoByPage,
  updateUser,
  userLogin,
  userLogout,
  userRegister,
} from '@/api/userController'
import { ApiError, unwrapApiData } from '@/utils/api'
import { normalizePageTotal, normalizeUserId } from '@/utils/user'
import type { LoginUser, UserId, UserRecord } from '@/utils/user'

export type UserQueryInput = Omit<API.UserQueryDTO, 'id'> & { id?: UserId }
export type UserUpdateInput = Omit<API.UserUpdateDTO, 'id'> & { id: UserId }

export interface UserPage {
  records: UserRecord[]
  total: number
}

export interface CreateUserResult {
  userId: UserId
  initialPassword: string
}

function normalizeLoginUser(user: API.UserLoginVO): LoginUser {
  return { ...user, id: normalizeUserId(user.id) }
}

function normalizeUserRecord(user: API.UserVO): UserRecord {
  return { ...user, id: normalizeUserId(user.id) }
}

export async function fetchLoginUser(): Promise<LoginUser> {
  return normalizeLoginUser(unwrapApiData(await getLoginUser(), '获取登录状态失败'))
}

export async function loginUser(input: {
  userAccount: string
  userPassword: string
}): Promise<LoginUser> {
  return normalizeLoginUser(unwrapApiData(await userLogin(input), '登录失败'))
}

export async function registerUser(input: {
  userAccount: string
  userPassword: string
  checkPassword: string
}): Promise<number> {
  return unwrapApiData(await userRegister(input), '注册失败')
}

export async function logoutUser(): Promise<boolean> {
  return unwrapApiData(await userLogout(), '退出登录失败')
}

export async function queryUsers(input: UserQueryInput): Promise<UserPage> {
  const page = unwrapApiData(
    await listUserVoByPage(input as unknown as API.UserQueryDTO),
    '获取用户列表失败',
  )

  return {
    records: (page.records ?? []).map(normalizeUserRecord),
    total: normalizePageTotal(page.total),
  }
}

export async function createUser(input: API.UserAddDTO): Promise<CreateUserResult> {
  const result = unwrapApiData(await addUser(input), '创建用户失败')
  const userId = normalizeUserId(result.userId)
  const initialPassword = result.initialPassword

  if (!userId) {
    throw new ApiError('创建成功，但服务端返回了无效的用户 ID')
  }

  if (typeof initialPassword !== 'string' || !initialPassword.length) {
    throw new ApiError('用户已创建，但服务端没有返回初始密码，请勿重复创建')
  }

  return { userId, initialPassword }
}

export async function changeUserPassword(input: API.UserPasswordChangeDTO): Promise<boolean> {
  const changed = unwrapApiData(await changePassword(input), '修改密码失败')

  if (!changed) {
    throw new ApiError('密码未更新，请稍后重试')
  }

  return true
}

export async function editUser(input: UserUpdateInput): Promise<boolean> {
  return unwrapApiData(await updateUser(input as unknown as API.UserUpdateDTO), '更新用户失败')
}

export async function removeUser(id: UserId): Promise<boolean> {
  return unwrapApiData(await deleteUser({ id } as unknown as API.DeleteRequest), '删除用户失败')
}
