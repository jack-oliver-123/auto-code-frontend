import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const serviceMocks = vi.hoisted(() => ({
  fetchLoginUser: vi.fn(),
  loginUser: vi.fn(),
  logoutUser: vi.fn(),
}))

vi.mock('@/services/user', () => serviceMocks)

import UserLoginPage from '@/pages/user/UserLoginPage.vue'
import { authPageStubs } from '@test/support/componentStubs'

describe('UserLoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('routes a temporary-password login directly into the forced change flow', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/user/login', component: { template: '<div />' } },
        { path: '/user/change-password', component: { template: '<div />' } },
        { path: '/admin/userManage', component: { template: '<div />' } },
      ],
    })
    await router.push('/user/login?redirect=/admin/userManage')
    await router.isReady()

    serviceMocks.loginUser.mockResolvedValue({
      id: '301',
      userAccount: 'created-user',
      userRole: 'user',
      needChangePassword: true,
    })

    const wrapper = shallowMount(UserLoginPage, {
      global: {
        plugins: [pinia, router],
        stubs: authPageStubs,
      },
    })

    const inputs = wrapper.findAll('input')
    expect(inputs).toHaveLength(2)
    await inputs[0]!.setValue('created-user')
    await inputs[1]!.setValue('Unique-Temp-9!xQ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(serviceMocks.loginUser).toHaveBeenCalledWith({
      userAccount: 'created-user',
      userPassword: 'Unique-Temp-9!xQ',
    })
    expect(router.currentRoute.value.path).toBe('/user/change-password')
    expect(router.currentRoute.value.query.redirect).toBe('/admin/userManage')
  })
})
