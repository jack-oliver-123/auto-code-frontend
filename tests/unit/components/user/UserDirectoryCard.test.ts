import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import UserDirectoryCard from '@/components/user/UserDirectoryCard.vue'
import type { UserRecord } from '@/utils/user'

const user: UserRecord = {
  id: '7',
  userAccount: 'builder',
  userName: '构建者',
  userRole: 'user',
}

function mountCard(current = false) {
  return mount(UserDirectoryCard, {
    props: { user, current },
    global: {
      stubs: {
        UserIdentity: { template: '<div class="identity-stub" />' },
        UserRoleBadge: true,
        AButton: {
          props: ['disabled'],
          emits: ['click'],
          template:
            '<button type="button" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
        APopconfirm: {
          name: 'APopconfirm',
          emits: ['confirm'],
          template: '<div><slot /></div>',
        },
      },
    },
  })
}

describe('UserDirectoryCard', () => {
  it('forwards edit and confirmed delete actions', async () => {
    const wrapper = mountCard()
    const editButton = wrapper.findAll('button').find((button) => button.text() === '编辑')!

    await editButton.trigger('click')
    wrapper.findComponent({ name: 'APopconfirm' }).vm.$emit('confirm')

    expect(wrapper.emitted('edit')).toEqual([[user]])
    expect(wrapper.emitted('delete')).toEqual([[user]])
  })

  it('marks the current account as protected', () => {
    const wrapper = mountCard(true)
    const deleteButton = wrapper.findAll('button').find((button) => button.text() === '删除')!

    expect(wrapper.text()).toContain('当前账号受保护')
    expect(deleteButton.attributes('disabled')).toBeDefined()
  })
})
