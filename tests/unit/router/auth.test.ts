import { describe, expect, it } from 'vitest'
import type { RouteLocationNormalized } from 'vue-router'

import { PASSWORD_CHANGE_PATH, resolveAuthRedirect } from '@/router/auth'
import type { LoginUser } from '@/utils/user'

const standardUser: LoginUser = {
  id: '12',
  userAccount: 'standard-user',
  userRole: 'user',
  needChangePassword: false,
}

const adminUser: LoginUser = {
  ...standardUser,
  id: '1',
  userAccount: 'admin-user',
  userRole: 'admin',
}

function makeRoute(
  path: string,
  meta: RouteLocationNormalized['meta'] = {},
  query: RouteLocationNormalized['query'] = {},
): RouteLocationNormalized {
  return {
    path,
    fullPath: path,
    meta,
    query,
  } as RouteLocationNormalized
}

describe('authentication route decisions', () => {
  it('sends guests back to login for protected pages', () => {
    expect(resolveAuthRedirect(makeRoute('/admin/userManage', { requiresAuth: true }), null)).toEqual(
      {
        name: '用户登录',
        query: { redirect: '/admin/userManage' },
      },
    )
  })

  it('forces temporary-password users into the password change route', () => {
    const temporaryUser = { ...standardUser, needChangePassword: true }

    expect(
      resolveAuthRedirect(
        makeRoute('/admin/userManage', { requiresAuth: true, requiresAdmin: true }),
        temporaryUser,
      ),
    ).toEqual({
      path: PASSWORD_CHANGE_PATH,
      query: { redirect: '/admin/userManage' },
    })
  })

  it('allows the password change route only while it is required', () => {
    const route = makeRoute(PASSWORD_CHANGE_PATH, { requiresAuth: true })

    expect(resolveAuthRedirect(route, { ...standardUser, needChangePassword: true })).toBeUndefined()
    expect(resolveAuthRedirect(route, standardUser)).toEqual({ name: '主页' })
  })

  it('keeps non-admin users out of the admin directory', () => {
    expect(
      resolveAuthRedirect(
        makeRoute('/admin/userManage', { requiresAuth: true, requiresAdmin: true }),
        standardUser,
      ),
    ).toEqual({ name: '无权限' })
  })

  it('protects owner application routes while allowing their owner session', () => {
    const route = makeRoute('/app/12', { requiresAuth: true })

    expect(resolveAuthRedirect(route, null)).toEqual({
      name: '用户登录',
      query: { redirect: '/app/12' },
    })
    expect(resolveAuthRedirect(route, standardUser)).toBeUndefined()
  })

  it('allows only administrators into application management routes', () => {
    const route = makeRoute('/admin/appManage', { requiresAuth: true, requiresAdmin: true })

    expect(resolveAuthRedirect(route, standardUser)).toEqual({ name: '无权限' })
    expect(resolveAuthRedirect(route, adminUser)).toBeUndefined()
  })
})
