import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ChatHistoryDetailModal from '@/components/chat/ChatHistoryDetailModal.vue'
import type { ChatHistoryRecord } from '@/utils/chatHistory'

const record: ChatHistoryRecord = {
  id: '8',
  appId: '12',
  userId: '7',
  messageType: 'ai',
  message: '页面已经生成',
  createTime: '2026-07-25T08:00:00Z',
}

describe('ChatHistoryDetailModal', () => {
  it('renders the selected record and exposes one close event', () => {
    const wrapper = mount(ChatHistoryDetailModal, {
      props: { record },
      global: {
        stubs: {
          AModal: {
            name: 'AModal',
            props: ['open'],
            emits: ['cancel'],
            template: '<section v-if="open" class="modal-stub"><slot /></section>',
          },
          AppStatusBadge: true,
        },
      },
    })

    expect(wrapper.get('.chat-history-detail').text()).toContain('页面已经生成')
    expect(wrapper.text()).toContain('应用 #12')

    wrapper.findComponent({ name: 'AModal' }).vm.$emit('cancel')
    expect(wrapper.emitted('close')).toEqual([[]])
  })
})
