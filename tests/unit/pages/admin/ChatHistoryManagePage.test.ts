import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const serviceMocks = vi.hoisted(() => ({
  queryAdminChatHistory: vi.fn(),
}))

vi.mock('@/services/chatHistory', () => ({
  ADMIN_CHAT_HISTORY_PAGE_SIZE_MAX: 100,
  queryAdminChatHistory: serviceMocks.queryAdminChatHistory,
}))

import ChatHistoryCard from '@/components/chat/ChatHistoryCard.vue'
import ChatHistoryDetailModal from '@/components/chat/ChatHistoryDetailModal.vue'
import ChatHistoryManagePage from '@/pages/admin/ChatHistoryManagePage.vue'
import type { ChatHistoryRecord } from '@/utils/chatHistory'

const record = (id: string, message = '生成一个库存管理页面'): ChatHistoryRecord => ({
  id,
  appId: '12',
  userId: '7',
  messageType: id === '2' ? 'ai' : 'user',
  message,
  createTime: `2026-07-25T08:00:0${id}Z`,
})

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

async function mountPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/chatManage', component: { template: '<div />' } },
      { path: '/admin/app/:id/edit', component: { template: '<div />' } },
      { path: '/403', component: { template: '<div />' } },
    ],
  })
  await router.push('/admin/chatManage')
  await router.isReady()
  const wrapper = shallowMount(ChatHistoryManagePage, {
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
          props: ['value'],
          emits: ['update:value'],
          template:
            '<input type="number" :value="value" @input="$emit(\'update:value\', Number($event.target.value))" />',
        },
        ASelect: {
          name: 'ASelect',
          props: ['value', 'options'],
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
        ATable: {
          name: 'ATable',
          template: '<div class="table-stub"><slot name="emptyText" /></div>',
        },
        APagination: {
          name: 'APagination',
          emits: ['change'],
          template: '<div class="pagination-stub" />',
        },
        AModal: {
          name: 'AModal',
          props: ['open'],
          emits: ['cancel'],
          template: '<div v-if="open" class="modal-stub"><slot /></div>',
        },
        AAlert: true,
      },
    },
  })
  await flushPromises()
  return { router, wrapper }
}

describe('ChatHistoryManagePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    serviceMocks.queryAdminChatHistory.mockResolvedValue({
      records: [record('2', '页面已经生成'), record('1')],
      total: 2,
      current: 1,
      pageSize: 20,
    })
  })

  it('renders desktop and mobile directories and submits supported filters', async () => {
    const { wrapper } = await mountPage()

    expect(wrapper.find('.chat-admin__table').exists()).toBe(true)
    expect(wrapper.find('.chat-admin__mobile').exists()).toBe(true)
    expect(wrapper.findAllComponents(ChatHistoryCard)).toHaveLength(2)
    expect(
      (wrapper.findComponent(ChatHistoryCard).props('record') as ChatHistoryRecord).message,
    ).toBe('页面已经生成')
    expect(serviceMocks.queryAdminChatHistory).toHaveBeenCalledWith({
      pageNum: 1,
      pageSize: 20,
      appId: undefined,
      userId: undefined,
      messageType: undefined,
    })

    const inputs = wrapper.findAllComponents({ name: 'AInput' })
    inputs[0].vm.$emit('update:value', '12')
    inputs[1].vm.$emit('update:value', '7')
    wrapper.findComponent({ name: 'ASelect' }).vm.$emit('update:value', 'ai')
    await wrapper.vm.$nextTick()
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(serviceMocks.queryAdminChatHistory).toHaveBeenLastCalledWith(
      expect.objectContaining({ appId: '12', userId: '7', messageType: 'ai' }),
    )
  })

  it('caps changed page sizes, opens full content, and links to the application', async () => {
    const { router, wrapper } = await mountPage()

    wrapper.findComponent({ name: 'APagination' }).vm.$emit('change', 2, 500)
    await flushPromises()
    expect(serviceMocks.queryAdminChatHistory).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 1, pageSize: 100 }),
    )

    const card = wrapper.findComponent(ChatHistoryCard)
    const selected = card.props('record') as ChatHistoryRecord
    card.vm.$emit('inspect', selected)
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent(ChatHistoryDetailModal).props('record')).toEqual(selected)

    card.vm.$emit('openApplication', selected)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/admin/app/12/edit')
  })

  it('ignores an older list response after a newer search completes', async () => {
    const { wrapper } = await mountPage()
    vi.clearAllMocks()
    const older = deferred<{ records: ChatHistoryRecord[]; total: number }>()
    const newer = deferred<{ records: ChatHistoryRecord[]; total: number }>()
    serviceMocks.queryAdminChatHistory
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise)

    await wrapper.find('form').trigger('submit')
    await wrapper.find('form').trigger('submit')
    newer.resolve({ records: [record('2', '新结果')], total: 1 })
    await flushPromises()
    older.resolve({ records: [record('1', '旧结果')], total: 1 })
    await flushPromises()

    expect(
      (wrapper.findComponent(ChatHistoryCard).props('record') as ChatHistoryRecord).message,
    ).toBe('新结果')
  })
})
