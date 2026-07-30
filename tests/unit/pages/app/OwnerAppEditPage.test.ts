import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const serviceMocks = vi.hoisted(() => ({
  deleteOwnerApplication: vi.fn(),
  fetchOwnerApplication: vi.fn(),
  updateOwnerApplication: vi.fn(),
}))
const messageMocks = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }))

vi.mock('@/services/app', () => serviceMocks)
vi.mock('ant-design-vue', () => ({ message: messageMocks }))

import OwnerAppEditPage from '@/pages/app/OwnerAppEditPage.vue'
import { useLoginUserStore } from '@/stores/loginUser'
import { ApiError } from '@/utils/api'

async function mountPage() {
  const pinia = createPinia()
  setActivePinia(pinia)
  useLoginUserStore().setLoginUser({
    id: '7',
    userAccount: 'owner',
    userRole: 'user',
    needChangePassword: false,
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/app/:id', component: { template: '<div />' } },
      { path: '/app/:id/edit', component: { template: '<div />' } },
      { path: '/403', component: { template: '<div />' } },
      { path: '/:pathMatch(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push('/app/12/edit')
  await router.isReady()
  const wrapper = shallowMount(OwnerAppEditPage, {
    global: {
      plugins: [pinia, router],
      stubs: {
        AInput: {
          name: 'AInput',
          props: ['value'],
          emits: ['update:value', 'input'],
          template:
            '<input :value="value" @input="$emit(\'update:value\', $event.target.value); $emit(\'input\', $event)" />',
        },
        AButton: {
          props: ['htmlType', 'disabled'],
          emits: ['click'],
          template:
            '<button :type="htmlType === \'submit\' ? \'submit\' : \'button\'" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
        APopconfirm: {
          name: 'APopconfirm',
          emits: ['confirm'],
          template: '<div class="popconfirm-stub"><slot /></div>',
        },
      },
    },
  })
  await flushPromises()
  return { router, wrapper }
}

describe('OwnerAppEditPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    serviceMocks.fetchOwnerApplication.mockResolvedValue({
      id: '12',
      userId: '7',
      appName: '原名称',
      codeGenType: 'html',
    })
    serviceMocks.updateOwnerApplication.mockResolvedValue(true)
    serviceMocks.deleteOwnerApplication.mockResolvedValue(true)
  })

  it('validates the name and submits only owner-editable values', async () => {
    const { router, wrapper } = await mountPage()
    const input = wrapper.findComponent({ name: 'AInput' })

    input.vm.$emit('update:value', '   ')
    await wrapper.vm.$nextTick()
    await wrapper.find('form').trigger('submit')
    expect(serviceMocks.updateOwnerApplication).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('请输入应用名称')

    input.vm.$emit('update:value', '新名称')
    await wrapper.vm.$nextTick()
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(serviceMocks.updateOwnerApplication).toHaveBeenCalledWith({
      id: '12',
      appName: '新名称',
    })
    expect(router.currentRoute.value.path).toBe('/app/12')
  })

  it('deletes only after the confirmation event and returns home', async () => {
    const { router, wrapper } = await mountPage()

    expect(serviceMocks.deleteOwnerApplication).not.toHaveBeenCalled()
    wrapper.findComponent({ name: 'APopconfirm' }).vm.$emit('confirm')
    await flushPromises()

    expect(serviceMocks.deleteOwnerApplication).toHaveBeenCalledWith('12')
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('redirects a foreign owner before rendering application fields', async () => {
    serviceMocks.fetchOwnerApplication.mockRejectedValueOnce(new ApiError('无权限', 40101))
    const { router, wrapper } = await mountPage()

    expect(router.currentRoute.value.path).toBe('/403')
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('原名称')
  })
})
