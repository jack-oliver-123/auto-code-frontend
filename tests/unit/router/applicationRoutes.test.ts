import { describe, expect, it } from 'vitest'

import { getAvailableMenuItems } from '@/config/menu'
import router from '@/router'

describe('application routes and navigation', () => {
  it('registers every application route with the expected access metadata', () => {
    const routes = new Map(router.getRoutes().map((route) => [route.path, route]))

    expect(routes.get('/app/:id')?.meta).toMatchObject({
      requiresAuth: true,
      layout: 'workspace',
    })
    expect(routes.get('/app/:id/edit')?.meta).toMatchObject({ requiresAuth: true })
    expect(routes.get('/featured/:id')?.meta.requiresAuth).toBeUndefined()
    expect(routes.get('/admin/appManage')?.meta).toMatchObject({
      requiresAuth: true,
      requiresAdmin: true,
    })
    expect(routes.get('/admin/chatManage')?.meta).toMatchObject({
      requiresAuth: true,
      requiresAdmin: true,
    })
    expect(routes.get('/admin/app/:id/edit')?.meta).toMatchObject({
      requiresAuth: true,
      requiresAdmin: true,
    })
  })

  it('exposes application management only in administrator navigation', () => {
    expect(getAvailableMenuItems(false).map((item) => item.key)).toEqual(['home'])
    expect(getAvailableMenuItems(true).map((item) => item.key)).toEqual([
      'home',
      'users',
      'apps',
      'chats',
    ])
  })
})
