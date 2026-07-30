import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AdminAppCard from '@/components/app/AdminAppCard.vue'
import type { ApplicationRecord } from '@/utils/app'

const app: ApplicationRecord = {
  id: '12',
  userId: '7',
  appName: '库存助手',
  codeGenType: 'html',
  priority: 0,
}

function mountCard() {
  return mount(AdminAppCard, {
    props: { app },
    global: {
      stubs: {
        AppCover: { template: '<div class="cover-stub" />' },
        AppStatusBadge: true,
        AButton: {
          props: ['disabled'],
          emits: ['click'],
          template:
            '<button type="button" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
        APopconfirm: {
          name: 'APopconfirm',
          emits: ['confirm'],
          template: '<div class="confirm-stub"><slot /></div>',
        },
      },
    },
  })
}

describe('AdminAppCard', () => {
  it('presents the application and forwards all card actions', async () => {
    const wrapper = mountCard()
    const buttons = Object.fromEntries(
      wrapper.findAll('button').map((button) => [button.text(), button]),
    )

    await buttons.详情.trigger('click')
    await buttons.编辑.trigger('click')
    await buttons.精选.trigger('click')
    wrapper.findComponent({ name: 'APopconfirm' }).vm.$emit('confirm')

    expect(wrapper.text()).toContain('库存助手')
    expect(wrapper.text()).toContain('单页 HTML')
    expect(wrapper.emitted('view')).toEqual([[app]])
    expect(wrapper.emitted('edit')).toEqual([[app]])
    expect(wrapper.emitted('feature')).toEqual([[app]])
    expect(wrapper.emitted('delete')).toEqual([[app]])
  })
})
