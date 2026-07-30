import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const serviceMocks = vi.hoisted(() => ({
  fetchAdminApplication: vi.fn(),
  updateAdminApplication: vi.fn(),
}))
const messageMocks = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }))

vi.mock('@/services/app', () => serviceMocks)
vi.mock('ant-design-vue', () => ({ message: messageMocks }))

import AdminAppEditPage from '@/pages/admin/AdminAppEditPage.vue'
import { ApiError } from '@/utils/api'

async function mountPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/appManage', component: { template: '<div />' } },
      { path: '/admin/app/:id/edit', component: { template: '<div />' } },
      { path: '/403', component: { template: '<div />' } },
      { path: '/:pathMatch(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push('/admin/app/12/edit')
  await router.isReady()
  const wrapper = shallowMount(AdminAppEditPage, {
    global: {
      plugins: [router],
      stubs: {
        AInput: {
          name: 'AInput',
          props: ['value', 'placeholder'],
          emits: ['update:value', 'input'],
          template: '<input :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value); $emit(\'input\', $event)" />',
        },
        AInputNumber: {
          name: 'AInputNumber',
          props: ['value'],
          emits: ['update:value', 'change'],
          template: '<input type="number" :value="value" @input="$emit(\'update:value\', Number($event.target.value)); $emit(\'change\')" />',
        },
        AButton: {
          props: ['htmlType'],
          emits: ['click'],
          template: '<button :type="htmlType === \'submit\' ? \'submit\' : \'button\'" @click="$emit(\'click\')"><slot /></button>',
        },
      },
    },
  })
  await flushPromises()
  return { router, wrapper }
}

describe('AdminAppEditPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    serviceMocks.fetchAdminApplication.mockResolvedValue({
      id: '12',
      userId: '7',
      appName: '原名称',
      cover: 'https://example.com/old.png',
      priority: 0,
      initPrompt: '创建一个应用',
    })
    serviceMocks.updateAdminApplication.mockResolvedValue(true)
  })

  it('validates fields and submits only administrator-editable values', async () => {
    const { router, wrapper } = await mountPage()
    const inputs = wrapper.findAllComponents({ name: 'AInput' })
    const coverInput = inputs.find((input) => input.props('placeholder'))!

    coverInput.vm.$emit('update:value', 'javascript:alert(1)')
    await wrapper.vm.$nextTick()
    await wrapper.find('form').trigger('submit')
    expect(serviceMocks.updateAdminApplication).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('HTTP 或 HTTPS')

    inputs[0].vm.$emit('update:value', '管理名称')
    coverInput.vm.$emit('update:value', 'https://example.com/new.png')
    wrapper.findComponent({ name: 'AInputNumber' }).vm.$emit('update:value', 99)
    await wrapper.vm.$nextTick()
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(serviceMocks.updateAdminApplication).toHaveBeenCalledWith({
      id: '12',
      appName: '管理名称',
      cover: 'https://example.com/new.png',
      priority: 99,
    })
    expect(router.currentRoute.value.path).toBe('/admin/appManage')
  })

  it('routes missing administrator detail to not found without a form', async () => {
    serviceMocks.fetchAdminApplication.mockRejectedValueOnce(new ApiError('不存在', 40400))
    const { router, wrapper } = await mountPage()

    expect(router.currentRoute.value.path).toBe('/not-found')
    expect(wrapper.find('form').exists()).toBe(false)
  })
})
