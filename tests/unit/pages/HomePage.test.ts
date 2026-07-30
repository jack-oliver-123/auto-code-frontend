import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const serviceMocks = vi.hoisted(() => ({
  createApplication: vi.fn(),
  deleteOwnerApplication: vi.fn(),
  queryFeaturedApplications: vi.fn(),
  queryMyApplications: vi.fn(),
}))

const messageMocks = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
}))

vi.mock('@/services/app', () => serviceMocks)
vi.mock('ant-design-vue', () => ({ message: messageMocks }))

import AppCollection from '@/components/app/AppCollection.vue'
import HomePage from '@/pages/HomePage.vue'
import { useLoginUserStore } from '@/stores/loginUser'
import type { ApplicationRecord } from '@/utils/app'

const record = (id: string, appName = `应用 ${id}`): ApplicationRecord => ({ id, appName })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

async function mountHome(authenticated = true) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useLoginUserStore()

  if (authenticated) {
    store.setLoginUser({
      id: '7',
      userAccount: 'builder',
      userName: '测试用户',
      userRole: 'user',
      needChangePassword: false,
    })
  } else {
    store.clearLoginUser()
  }

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/app/:id', component: { template: '<div />' } },
      { path: '/featured/:id', component: { template: '<div />' } },
    ],
  })
  await router.push('/')
  await router.isReady()

  const wrapper = shallowMount(HomePage, {
    global: {
      plugins: [pinia, router],
      stubs: {
        AButton: {
          props: ['htmlType', 'loading', 'disabled'],
          template:
            "<button :type=\"htmlType === 'submit' ? 'submit' : 'button'\" :disabled=\"disabled\"><slot /></button>",
        },
        ATextarea: {
          props: ['value', 'disabled'],
          emits: ['update:value', 'input'],
          template:
            '<textarea :value="value" :disabled="disabled" @input="$emit(\'update:value\', $event.target.value); $emit(\'input\', $event)" />',
        },
      },
    },
  })

  await flushPromises()
  return { router, wrapper }
}

describe('HomePage application discovery', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    serviceMocks.queryMyApplications.mockResolvedValue({ records: [], total: 0 })
    serviceMocks.queryFeaturedApplications.mockResolvedValue({ records: [], total: 0 })
    serviceMocks.deleteOwnerApplication.mockResolvedValue(true)
  })

  it('creates once, keeps the prompt while pending, and navigates with the returned id', async () => {
    const creation = deferred<string>()
    serviceMocks.createApplication.mockReturnValue(creation.promise)
    const { router, wrapper } = await mountHome()

    await wrapper.find('textarea').setValue('  创建库存应用  ')
    await wrapper.find('.public-builder').trigger('submit')
    await wrapper.find('.public-builder').trigger('submit')

    expect(serviceMocks.createApplication).toHaveBeenCalledOnce()
    expect(serviceMocks.createApplication).toHaveBeenCalledWith('创建库存应用')
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toContain(
      '创建库存应用',
    )

    creation.resolve('9007199254740993123')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/app/9007199254740993123')
  })

  it('keeps personal and featured failures independent', async () => {
    serviceMocks.queryMyApplications.mockResolvedValueOnce({ records: [record('1')], total: 1 })
    serviceMocks.queryFeaturedApplications.mockRejectedValueOnce(new Error('精选服务不可用'))

    const { wrapper } = await mountHome()
    const collections = wrapper.findAllComponents(AppCollection)

    expect(collections[0].props('records')).toEqual([record('1')])
    expect(collections[0].props('error')).toBe('')
    expect(collections[0].props('creator')).toMatchObject({
      userAccount: 'builder',
      userName: '测试用户',
    })
    expect(collections[1].props('records')).toEqual([])
    expect(collections[1].props('error')).toBe('精选服务不可用')
    expect(collections[1].props('creator')).toBeUndefined()
  })

  it('resets search to page one and ignores an older personal response', async () => {
    const { wrapper } = await mountHome()
    vi.clearAllMocks()
    const older = deferred<{ records: ApplicationRecord[]; total: number }>()
    const newer = deferred<{ records: ApplicationRecord[]; total: number }>()
    serviceMocks.queryMyApplications
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise)
      .mockResolvedValueOnce({ records: [], total: 0 })

    let personal = wrapper.findAllComponents(AppCollection)[0]
    personal.vm.$emit('update:searchValue', '旧条件')
    await wrapper.vm.$nextTick()
    personal.vm.$emit('search')
    await wrapper.vm.$nextTick()

    personal = wrapper.findAllComponents(AppCollection)[0]
    personal.vm.$emit('update:searchValue', '新条件')
    await wrapper.vm.$nextTick()
    personal.vm.$emit('search')

    newer.resolve({ records: [record('2', '新结果')], total: 1 })
    await flushPromises()
    expect(wrapper.findAllComponents(AppCollection)[0].props('records')).toEqual([
      record('2', '新结果'),
    ])

    older.resolve({ records: [record('1', '旧结果')], total: 1 })
    await flushPromises()
    expect(wrapper.findAllComponents(AppCollection)[0].props('records')).toEqual([
      record('2', '新结果'),
    ])

    personal = wrapper.findAllComponents(AppCollection)[0]
    personal.vm.$emit('reset')
    await flushPromises()
    expect(serviceMocks.queryMyApplications).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 1, appName: '' }),
    )
  })

  it('loads a requested page and returns to the previous page after deleting its last record', async () => {
    serviceMocks.queryMyApplications
      .mockResolvedValueOnce({ records: [record('8')], total: 9 })
      .mockResolvedValueOnce({ records: [record('9')], total: 9 })
      .mockResolvedValueOnce({ records: [record('8')], total: 8 })

    const { wrapper } = await mountHome()
    let personal = wrapper.findAllComponents(AppCollection)[0]
    personal.vm.$emit('pageChange', 2, 8)
    await flushPromises()

    expect(serviceMocks.queryMyApplications).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 2 }),
    )
    personal = wrapper.findAllComponents(AppCollection)[0]
    personal.vm.$emit('delete', record('9'))
    await flushPromises()

    expect(serviceMocks.deleteOwnerApplication).toHaveBeenCalledWith('9')
    expect(serviceMocks.queryMyApplications).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 1 }),
    )
  })

  it('preserves the guest home without calling application APIs', async () => {
    const { wrapper } = await mountHome(false)

    expect(wrapper.find('.public-home').exists()).toBe(true)
    expect(wrapper.find('.app-home').exists()).toBe(false)
    expect(serviceMocks.queryMyApplications).not.toHaveBeenCalled()
    expect(serviceMocks.queryFeaturedApplications).not.toHaveBeenCalled()
  })
})
