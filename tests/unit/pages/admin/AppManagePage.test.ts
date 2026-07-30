import { flushPromises, shallowMount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const serviceMocks = vi.hoisted(() => ({
  deleteAdminApplication: vi.fn(),
  queryAdminApplications: vi.fn(),
  updateAdminApplication: vi.fn(),
}))
const messageMocks = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }))

vi.mock('@/services/app', () => serviceMocks)
vi.mock('ant-design-vue', () => ({ message: messageMocks }))

import AdminAppCard from '@/components/app/AdminAppCard.vue'
import AppDetailModal from '@/components/app/AppDetailModal.vue'
import AppManagePage from '@/pages/admin/AppManagePage.vue'
import type { ApplicationRecord } from '@/utils/app'

const record = (id: string, appName: string, priority = 0): ApplicationRecord => ({
  id,
  appName,
  userId: '7',
  priority,
  codeGenType: 'html',
})

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

async function mountPage(mobile = true) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: mobile,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/appManage', component: { template: '<div />' } },
      { path: '/admin/app/:id/edit', component: { template: '<div />' } },
      { path: '/403', component: { template: '<div />' } },
    ],
  })
  await router.push('/admin/appManage')
  await router.isReady()
  const wrapper = shallowMount(AppManagePage, {
    global: {
      plugins: [router],
      stubs: {
        AInput: {
          name: 'AInput',
          props: ['value', 'placeholder'],
          emits: ['update:value'],
          template:
            '<input :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" />',
        },
        AInputNumber: {
          name: 'AInputNumber',
          props: ['value', 'min', 'max', 'placeholder'],
          emits: ['update:value'],
          template:
            '<input type="number" :value="value" @input="$emit(\'update:value\', Number($event.target.value))" />',
        },
        ASelect: {
          name: 'ASelect',
          props: ['value', 'options', 'placeholder'],
          emits: ['update:value'],
          template:
            '<select :value="value" @change="$emit(\'update:value\', $event.target.value)" />',
        },
        AButton: {
          props: ['htmlType', 'disabled'],
          emits: ['click'],
          template:
            "<button :type=\"htmlType === 'submit' ? 'submit' : 'button'\" :disabled=\"disabled\" @click=\"$emit('click')\"><slot /></button>",
        },
        APopconfirm: {
          name: 'APopconfirm',
          emits: ['confirm'],
          template: '<div class="popconfirm-stub"><slot /></div>',
        },
        ATable: {
          name: 'ATable',
          emits: ['change'],
          template: '<div class="table-stub"><slot name="emptyText" /></div>',
        },
        APagination: {
          name: 'APagination',
          emits: ['change'],
          template: '<div class="pagination-stub" />',
        },
        AAlert: true,
      },
    },
  })
  await flushPromises()
  return { router, wrapper }
}

describe('AppManagePage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    serviceMocks.queryAdminApplications.mockResolvedValue({
      records: [record('1', '库存应用')],
      total: 1,
    })
    serviceMocks.updateAdminApplication.mockResolvedValue(true)
    serviceMocks.deleteAdminApplication.mockResolvedValue(true)
  })

  it('mounts only the active layout and caps administrator page sizes', async () => {
    const { wrapper } = await mountPage(false)

    expect(wrapper.find('.app-admin__table').exists()).toBe(true)
    expect(wrapper.find('.app-admin__mobile').exists()).toBe(false)
    expect(wrapper.findAllComponents(AdminAppCard)).toHaveLength(0)

    wrapper.findComponent({ name: 'APagination' }).vm.$emit('change', 2, 500)
    await flushPromises()
    expect(serviceMocks.queryAdminApplications).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 1, pageSize: 100 }),
    )
    wrapper.unmount()

    const mobilePage = await mountPage(true)
    expect(mobilePage.wrapper.find('.app-admin__table').exists()).toBe(false)
    expect(mobilePage.wrapper.find('.app-admin__mobile').exists()).toBe(true)
    expect(mobilePage.wrapper.findComponent(AdminAppCard).props('app')).toEqual(
      expect.objectContaining({ appName: '库存应用' }),
    )
  })

  it('submits normalized filters and ignores an older response', async () => {
    const { wrapper } = await mountPage()
    vi.clearAllMocks()
    const older = deferred<{ records: ApplicationRecord[]; total: number }>()
    const newer = deferred<{ records: ApplicationRecord[]; total: number }>()
    serviceMocks.queryAdminApplications
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise)

    const nameInput = wrapper
      .findAllComponents({ name: 'AInput' })
      .find((input) => input.props('placeholder') === '名称包含')!
    nameInput.vm.$emit('update:value', '旧名称')
    await wrapper.vm.$nextTick()
    await wrapper.find('form').trigger('submit')

    nameInput.vm.$emit('update:value', '新名称')
    await wrapper.vm.$nextTick()
    await wrapper.find('form').trigger('submit')

    newer.resolve({ records: [record('2', '新结果')], total: 1 })
    await flushPromises()
    expect(wrapper.findComponent(AdminAppCard).props('app')).toEqual(
      expect.objectContaining({ appName: '新结果' }),
    )

    older.resolve({ records: [record('1', '旧结果')], total: 1 })
    await flushPromises()
    expect(wrapper.findComponent(AdminAppCard).props('app')).toEqual(
      expect.objectContaining({ appName: '新结果' }),
    )
    expect(serviceMocks.queryAdminApplications).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 1, appName: '新名称' }),
    )
  })

  it('offers supported generation types and submits the backend enum value', async () => {
    const { wrapper } = await mountPage()
    vi.clearAllMocks()
    serviceMocks.queryAdminApplications.mockResolvedValue({ records: [], total: 0 })

    const typeSelect = wrapper.findComponent({ name: 'ASelect' })
    expect(typeSelect.props('options')).toEqual(
      expect.arrayContaining([
        { label: '单页 HTML', value: 'html' },
        { label: '原生多文件', value: 'multi_file' },
        { label: 'Vue 3 工程', value: 'vue_project' },
      ]),
    )

    typeSelect.vm.$emit('update:value', 'vue_project')
    await wrapper.vm.$nextTick()
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(serviceMocks.queryAdminApplications).toHaveBeenCalledWith(
      expect.objectContaining({ codeGenType: 'vue_project' }),
    )
  })

  it('features with priority 99 and deletes after confirmation', async () => {
    const { wrapper } = await mountPage()
    const card = wrapper.findComponent(AdminAppCard)
    const app = card.props('app') as ApplicationRecord

    card.vm.$emit('feature', app)
    await flushPromises()
    expect(serviceMocks.updateAdminApplication).toHaveBeenCalledWith({ id: '1', priority: 99 })

    wrapper.findComponent(AdminAppCard).vm.$emit('delete', app)
    await flushPromises()
    expect(serviceMocks.deleteAdminApplication).toHaveBeenCalledWith('1')
  })

  it('opens the shared application detail modal and routes to its editor', async () => {
    const { router, wrapper } = await mountPage()
    const app = wrapper.findComponent(AdminAppCard).props('app') as ApplicationRecord

    wrapper.findComponent(AdminAppCard).vm.$emit('view', app)
    await wrapper.vm.$nextTick()

    const modal = wrapper.findComponent(AppDetailModal)
    expect(modal.props('open')).toBe(true)
    expect(modal.props('app')).toEqual(app)

    modal.vm.$emit('edit', app)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/admin/app/1/edit')
  })
})
