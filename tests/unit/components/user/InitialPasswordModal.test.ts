import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import InitialPasswordModal from '@/components/user/InitialPasswordModal.vue'

const modalStub = {
  props: ['open'],
  template: '<div v-if="open"><slot /></div>',
}

const buttonStub = {
  emits: ['click'],
  template: '<button v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>',
}

describe('InitialPasswordModal', () => {
  it('shows, copies, and then hands off the one-time credential for clearing', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    const wrapper = mount(InitialPasswordModal, {
      props: {
        open: true,
        credential: {
          userId: '301',
          userAccount: 'created-user',
          initialPassword: 'Unique-Temp-9!xQ',
        },
      },
      global: {
        stubs: {
          AModal: modalStub,
          AButton: buttonStub,
          ATooltip: { template: '<span><slot /></span>' },
          CheckOutlined: true,
          CopyOutlined: true,
          SafetyCertificateOutlined: true,
        },
      },
    })

    expect(wrapper.text()).toContain('Unique-Temp-9!xQ')

    await wrapper.get('[aria-label="复制初始密码"]').trigger('click')
    expect(writeText).toHaveBeenCalledOnce()
    expect(writeText).toHaveBeenCalledWith('Unique-Temp-9!xQ')
    expect(wrapper.text()).toContain('初始密码已复制到剪贴板')

    const closeButton = wrapper.findAll('button').find((button) => button.text().includes('我已保存'))
    expect(closeButton).toBeTruthy()
    await closeButton?.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
