import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AppDetailSummary from '@/components/app/AppDetailSummary.vue'

describe('AppDetailSummary', () => {
  it('renders the shared cover, metadata rows, and optional extra content', () => {
    const wrapper = mount(AppDetailSummary, {
      props: {
        name: '库存助手',
        cover: 'https://example.com/cover.png',
        items: [
          { label: '应用 ID', value: '12' },
          { label: '优先级', value: 99 },
        ],
      },
      slots: { default: '<p class="extra-content">补充信息</p>' },
      global: {
        stubs: {
          AppCover: {
            props: ['name', 'cover', 'eager'],
            template: '<div class="cover-stub" :data-name="name" :data-cover="cover" />',
          },
        },
      },
    })

    expect(wrapper.get('.cover-stub').attributes()).toMatchObject({
      'data-name': '库存助手',
      'data-cover': 'https://example.com/cover.png',
    })
    expect(wrapper.findAll('dt').map((item) => item.text())).toEqual(['应用 ID', '优先级'])
    expect(wrapper.findAll('dd').map((item) => item.text())).toEqual(['12', '99'])
    expect(wrapper.get('.extra-content').text()).toBe('补充信息')
  })
})
