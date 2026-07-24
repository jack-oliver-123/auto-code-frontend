import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const serviceMocks = vi.hoisted(() => ({
  createUser: vi.fn(),
  editUser: vi.fn(),
  fetchLoginUser: vi.fn(),
  logoutUser: vi.fn(),
  queryUsers: vi.fn(),
  removeUser: vi.fn(),
}))

vi.mock('@/services/user', () => serviceMocks)

import InitialPasswordModal from '@/components/user/InitialPasswordModal.vue'
import UserEditorModal from '@/components/user/UserEditorModal.vue'
import UserManagePage from '@/pages/admin/UserManagePage.vue'
import { useLoginUserStore } from '@/stores/loginUser'
import type { UserEditorValues } from '@/utils/user'

const editorValues: UserEditorValues = {
  userAccount: 'created-user',
  userName: '新用户',
  userAvatar: '',
  userProfile: '',
  userRole: 'user',
}

async function mountUserManagePage() {
  const pinia = createPinia()
  setActivePinia(pinia)
  useLoginUserStore().setLoginUser({
    id: '1',
    userAccount: 'admin-user',
    userRole: 'admin',
    needChangePassword: false,
  })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/userManage', component: { template: '<div />' } },
      { path: '/403', component: { template: '<div />' } },
    ],
  })
  await router.push('/admin/userManage')
  await router.isReady()

  const wrapper = shallowMount(UserManagePage, {
    global: {
      plugins: [pinia, router],
      stubs: {
        UserEditorModal: true,
        InitialPasswordModal: true,
      },
      config: {
        warnHandler: () => undefined,
      },
    },
  })

  return { router, wrapper }
}

describe('UserManagePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    serviceMocks.queryUsers.mockResolvedValue({ records: [], total: 0 })
  })

  it('submits once, refreshes the list, and clears the one-time password after close', async () => {
    let resolveCreate: ((value: { userId: string; initialPassword: string }) => void) | undefined
    serviceMocks.createUser.mockReturnValue(
      new Promise((resolve) => {
        resolveCreate = resolve
      }),
    )

    const { wrapper } = await mountUserManagePage()
    await flushPromises()

    const editor = wrapper.findComponent(UserEditorModal)
    editor.vm.$emit('submit', editorValues)
    editor.vm.$emit('submit', editorValues)
    await flushPromises()
    expect(serviceMocks.createUser).toHaveBeenCalledOnce()

    resolveCreate?.({ userId: '301', initialPassword: 'Unique-Temp-9!xQ' })
    await flushPromises()

    expect(serviceMocks.queryUsers).toHaveBeenCalledTimes(2)
    const credentialModal = wrapper.findComponent(InitialPasswordModal)
    expect(credentialModal.props('open')).toBe(true)
    expect(credentialModal.props('credential')).toEqual({
      userId: '301',
      userAccount: 'created-user',
      initialPassword: 'Unique-Temp-9!xQ',
    })

    credentialModal.vm.$emit('close')
    await flushPromises()
    expect(wrapper.findComponent(InitialPasswordModal).props('open')).toBe(false)
    expect(wrapper.findComponent(InitialPasswordModal).props('credential')).toBeNull()
  })

  it('routes an Axios HTTP 403 response to the forbidden page', async () => {
    serviceMocks.queryUsers.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 403,
        data: { message: '无权限访问' },
      },
    })

    const { router, wrapper } = await mountUserManagePage()
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/403')
    expect(wrapper.find('.test-alert').exists()).toBe(false)
  })
})
