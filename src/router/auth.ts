import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'

import { getSafeRedirect } from '@/utils/navigation'
import type { LoginUser } from '@/utils/user'

export const PASSWORD_CHANGE_PATH = '/user/change-password'

type AuthRoute = Pick<RouteLocationNormalized, 'fullPath' | 'meta' | 'path' | 'query'>

export function resolveAuthRedirect(
  to: AuthRoute,
  loginUser: LoginUser | null,
): RouteLocationRaw | undefined {
  if (!loginUser) {
    if (to.meta.requiresAuth) {
      return {
        name: '用户登录',
        query: { redirect: to.fullPath },
      }
    }

    return undefined
  }

  if (loginUser.needChangePassword) {
    if (to.path === PASSWORD_CHANGE_PATH) {
      return undefined
    }

    const requestedRedirect = to.meta.guestOnly
      ? getSafeRedirect(to.query.redirect)
      : getSafeRedirect(to.fullPath)

    return {
      path: PASSWORD_CHANGE_PATH,
      query: requestedRedirect === '/' ? undefined : { redirect: requestedRedirect },
    }
  }

  if (to.path === PASSWORD_CHANGE_PATH || to.meta.guestOnly) {
    return { name: '主页' }
  }

  if (to.meta.requiresAdmin && loginUser.userRole !== 'admin') {
    return { name: '无权限' }
  }

  return undefined
}
