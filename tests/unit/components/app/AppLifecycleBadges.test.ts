import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AppLifecycleBadges from '@/components/app/AppLifecycleBadges.vue'

const StatusStub = {
  name: 'AppStatusBadge',
  props: ['label', 'tone'],
  template: '<span class="status-stub" :data-tone="tone">{{ label }}</span>',
}

describe('AppLifecycleBadges', () => {
  it('renders featured, generation, and deployment state from one source', () => {
    const wrapper = mount(AppLifecycleBadges, {
      props: {
        app: { codeGenType: 'vue_project', deployKey: 'published-app' },
        showFeatured: true,
      },
      global: { stubs: { AppStatusBadge: StatusStub } },
    })

    expect(wrapper.findAll('.status-stub').map((badge) => badge.text())).toEqual([
      '精选',
      '已生成',
      '已部署',
    ])
    expect(wrapper.findAll('.status-stub').map((badge) => badge.attributes('data-tone'))).toEqual([
      'warning',
      'success',
      'success',
    ])
  })

  it('renders waiting states without a featured badge', () => {
    const wrapper = mount(AppLifecycleBadges, {
      props: { app: {} },
      global: { stubs: { AppStatusBadge: StatusStub } },
    })

    expect(wrapper.findAll('.status-stub').map((badge) => badge.text())).toEqual([
      '待生成',
      '未部署',
    ])
  })
})
