import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { ApiError } from '@/utils/api'

const serviceMocks = vi.hoisted(() => ({
  changeUserPassword: vi.fn(),
  fetchLoginUser: vi.fn(),
  logoutUser: vi.fn(),
}))

vi.mock('@/services/user', () => serviceMocks)

import UserChangePasswordPage from '@/pages/user/UserChangePasswordPage.vue'
import { useLoginUserStore } from '@/stores/loginUser'
import { authPageStubs } from '@test/support/componentStubs'

async function mountPasswordPage() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const loginUserStore = useLoginUserStore()
  loginUserStore.setLoginUser({
    id: '301',
    userAccount: 'created-user',
    userRole: 'user',
    needChangePassword: true,
  })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/user/login', component: { template: '<div />' } },
      { path: '/user/change-password', component: { template: '<div />' } },
      { path: '/admin/userManage', component: { template: '<div />' } },
    ],
  })
  await router.push('/user/change-password?redirect=/admin/userManage')
  await router.isReady()

  const wrapper = shallowMount(UserChangePasswordPage, {
    global: {
      plugins: [pinia, router],
      stubs: authPageStubs,
    },
  })

  const inputs = wrapper.findAll('input')
  await inputs[0]!.setValue('Unique-Temp-9!xQ')
  await inputs[1]!.setValue('New-Password-2!')
  await inputs[2]!.setValue('New-Password-2!')

  return { loginUserStore, router, wrapper }
}

describe('UserChangePasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('updates the local session and continues without depending on a second session request', async () => {
    serviceMocks.changeUserPassword.mockResolvedValue(true)
    serviceMocks.fetchLoginUser.mockRejectedValue(new Error('temporary network failure'))
    const { loginUserStore, router, wrapper } = await mountPasswordPage()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(serviceMocks.changeUserPassword).toHaveBeenCalledWith({
      oldPassword: 'Unique-Temp-9!xQ',
      newPassword: 'New-Password-2!',
      checkPassword: 'New-Password-2!',
    })
    expect(loginUserStore.currentUser?.needChangePassword).toBe(false)
    expect(serviceMocks.fetchLoginUser).not.toHaveBeenCalled()
    expect(router.currentRoute.value.path).toBe('/admin/userManage')
  })

  it('keeps the user in the form and shows a backend old-password error', async () => {
    serviceMocks.changeUserPassword.mockRejectedValue(new ApiError('原密码错误', 40000))
    const { router, wrapper } = await mountPasswordPage()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('.test-alert').text()).toBe('原密码错误')
    expect(router.currentRoute.value.path).toBe('/user/change-password')
    expect(serviceMocks.fetchLoginUser).not.toHaveBeenCalled()
  })
})
