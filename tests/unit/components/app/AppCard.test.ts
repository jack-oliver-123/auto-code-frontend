import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AppCard from '@/components/app/AppCard.vue'
import type { ApplicationCreator, ApplicationRecord } from '@/utils/app'

const AvatarStub = {
  props: ['alt', 'size', 'src'],
  template:
    '<span class="avatar-stub" :aria-label="alt" :data-size="size" :data-src="src"><slot /></span>',
}

function mountCard(app: ApplicationRecord, creator?: ApplicationCreator) {
  return mount(AppCard, {
    props: { app, creator },
    global: {
      stubs: {
        AAvatar: AvatarStub,
        AButton: {
          template: '<button type="button"><slot /></button>',
        },
        APopconfirm: {
          template: '<div><slot /></div>',
        },
        AppCover: {
          template: '<div class="cover-stub" />',
        },
        AppStatusBadge: {
          props: ['label'],
          template: '<span class="status-stub">{{ label }}</span>',
        },
      },
    },
  })
}

describe('AppCard', () => {
  it('renders the application title beside its creator avatar and nickname', () => {
    const wrapper = mountCard(
      {
        id: '18',
        appName: '门店巡检与异常上报',
        userName: '林晓',
        userAvatar: 'https://images.example.com/lin-xiao.png',
      },
      {
        userName: '默认创建者',
        userAvatar: 'https://images.example.com/default.png',
      },
    )

    expect(wrapper.get('.app-card__title-row button').text()).toBe('门店巡检与异常上报')
    expect(wrapper.get('.app-card__identity > span').text()).toBe('林晓')
    expect(wrapper.get('.avatar-stub').attributes('data-src')).toBe(
      'https://images.example.com/lin-xiao.png',
    )
    expect(wrapper.get('.avatar-stub').attributes('aria-label')).toBe('林晓的头像')
    expect(wrapper.text()).not.toContain('APP /')
  })

  it('uses the supplied owner and rejects unsafe avatar URLs', () => {
    const wrapper = mountCard(
      { id: '19', appName: '排班助手' },
      {
        userAccount: 'builder',
        userName: '应用创建者',
        userAvatar: 'javascript:alert(1)',
      },
    )

    expect(wrapper.get('.app-card__identity > span').text()).toBe('应用创建者')
    expect(wrapper.get('.avatar-stub').text()).toBe('应')
    expect(wrapper.get('.avatar-stub').attributes('data-src')).toBeUndefined()
  })

  it('emits open with the application from both entry points', async () => {
    const app: ApplicationRecord = { id: '20', appName: '库存助手' }
    const wrapper = mountCard(app)

    await wrapper.get('.app-card__cover').trigger('click')
    await wrapper.get('.app-card__title-row button').trigger('click')

    expect(wrapper.emitted('open')).toEqual([[app], [app]])
  })
})
