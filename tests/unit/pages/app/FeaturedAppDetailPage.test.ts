import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const serviceMocks = vi.hoisted(() => ({
  fetchFeaturedApplication: vi.fn(),
}))

vi.mock('@/services/app', () => serviceMocks)

import FeaturedAppDetailPage from '@/pages/app/FeaturedAppDetailPage.vue'

async function mountPage(id = '7') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/featured/:id', component: { template: '<div />' } },
    ],
  })
  await router.push(`/featured/${id}`)
  await router.isReady()
  const wrapper = shallowMount(FeaturedAppDetailPage, {
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

describe('FeaturedAppDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders only public detail and a safe deployment destination', async () => {
    serviceMocks.fetchFeaturedApplication.mockResolvedValue({
      id: '7',
      appName: '公开排班',
      codeGenType: 'vue_project',
      deployUrl: 'https://apps.example.com/shift',
      createTime: '2026-01-01T00:00:00Z',
    })

    const wrapper = await mountPage()

    expect(serviceMocks.fetchFeaturedApplication).toHaveBeenCalledWith('7')
    expect(wrapper.text()).toContain('公开排班')
    expect(wrapper.find('.featured-detail__visit').attributes('href')).toBe(
      'https://apps.example.com/shift',
    )
    expect(wrapper.find('iframe').attributes('sandbox')).toBe('allow-scripts')
    expect(wrapper.text()).not.toContain('编辑')
    expect(wrapper.text()).not.toContain('初始化提示词')
  })

  it('does not request detail for an invalid route id', async () => {
    const wrapper = await mountPage('invalid')

    expect(serviceMocks.fetchFeaturedApplication).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('暂时不可用')
  })
})
