import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import MarkdownMessage from '@/components/app/MarkdownMessage.vue'

const clipboardWrite = vi.fn()

describe('MarkdownMessage', () => {
  beforeEach(() => {
    clipboardWrite.mockReset()
    clipboardWrite.mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: clipboardWrite },
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders readable Markdown structure and safe external links', () => {
    const wrapper = mount(MarkdownMessage, {
      props: {
        content: [
          '# 页面更新',
          '',
          '已完成 **筛选逻辑**，请查看 [开发文档](https://example.com/docs)。',
          '',
          '- 支持状态筛选',
          '- 保留当前条件',
          '',
          '| 项目 | 状态 |',
          '| --- | --- |',
          '| 页面 | 完成 |',
        ].join('\n'),
      },
    })

    expect(wrapper.get('h1').text()).toBe('页面更新')
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual([
      '支持状态筛选',
      '保留当前条件',
    ])
    expect(wrapper.get('strong').text()).toBe('筛选逻辑')
    expect(wrapper.findAll('table tbody tr')).toHaveLength(1)
    expect(wrapper.get('a').attributes()).toMatchObject({
      href: 'https://example.com/docs',
      rel: 'noopener noreferrer',
      target: '_blank',
    })
  })

  it('highlights fenced HTML, CSS, and JavaScript with only registered languages', () => {
    const wrapper = mount(MarkdownMessage, {
      props: {
        content: [
          '```html',
          '<main class="board">任务</main>',
          '```',
          '',
          '```css',
          '.board { color: #126bee; }',
          '```',
          '',
          '```javascript',
          "const ready = true; console.log('done')",
          '```',
        ].join('\n'),
      },
    })

    expect(wrapper.find('.markdown-code-block--html .hljs-tag').exists()).toBe(true)
    expect(wrapper.find('.markdown-code-block--css .hljs-selector-class').exists()).toBe(true)
    expect(wrapper.find('.markdown-code-block--javascript .hljs-keyword').exists()).toBe(true)
    expect(wrapper.findAll('.markdown-code-block')).toHaveLength(3)
    expect(wrapper.findAll('[data-code-index]').map((button) => button.text())).toEqual([
      '复制',
      '复制',
      '复制',
    ])
  })

  it('keeps raw HTML inert and removes unsafe link protocols', () => {
    const wrapper = mount(MarkdownMessage, {
      props: {
        content:
          '<img src=x onerror="window.__markdownAttack = true"><script>window.__markdownAttack = true</script>\n\n[危险链接](javascript:alert(1))',
      },
    })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('script').exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.text()).toContain('<script>')
    expect(
      (window as typeof window & { __markdownAttack?: boolean }).__markdownAttack,
    ).toBeUndefined()
  })

  it('updates incomplete streaming Markdown and copies the exact source code', async () => {
    const wrapper = mount(MarkdownMessage, {
      props: { content: '### 正在生成\n\n```java' },
    })

    expect(wrapper.get('h3').text()).toBe('正在生成')

    await wrapper.setProps({
      content: '### 生成完成\n\n```javascript\nconst total = 3\n```',
    })
    await wrapper.get('[data-code-index]').trigger('click')
    await flushPromises()

    expect(wrapper.get('h3').text()).toBe('生成完成')
    expect(clipboardWrite).toHaveBeenCalledWith('const total = 3\n')
    expect(wrapper.get('[data-code-index]').text()).toBe('已复制')
  })
})
