import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

const appServiceMocks = vi.hoisted(() => ({
  deployApplication: vi.fn(),
  fetchOwnerApplication: vi.fn(),
  refreshApplicationPreview: vi.fn(),
}))

const generationMocks = vi.hoisted(() => ({
  streamApplicationGeneration: vi.fn(),
}))

const historyMocks = vi.hoisted(() => ({
  queryApplicationHistory: vi.fn(),
}))

const messageMocks = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
}))

vi.mock('@/services/app', () => appServiceMocks)
vi.mock('@/services/chatHistory', () => ({
  CHAT_HISTORY_PAGE_SIZE: 10,
  queryApplicationHistory: historyMocks.queryApplicationHistory,
}))
vi.mock('@/services/appGeneration', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/appGeneration')>()
  return { ...actual, streamApplicationGeneration: generationMocks.streamApplicationGeneration }
})
vi.mock('ant-design-vue', () => ({ message: messageMocks }))

import AppWorkspacePage from '@/pages/app/AppWorkspacePage.vue'
import { GenerationError } from '@/services/appGeneration'
import { useLoginUserStore } from '@/stores/loginUser'
import type { ApplicationDetail } from '@/utils/app'

const freshPreview = {
  previewUrl: 'http://localhost:9330/bootstrap/grant',
  expiresAt: 1_900_000_000_000,
}

const historyRecord = (
  id: string,
  messageType: 'user' | 'ai',
  message: string,
  createTime: string,
) => ({ id, appId: '12', userId: '7', messageType, message, createTime })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })

  return { promise, reject, resolve }
}

async function mountWorkspace(detail: Partial<ApplicationDetail> = {}, initialPath = '/app/12') {
  const pinia = createPinia()
  setActivePinia(pinia)
  useLoginUserStore().setLoginUser({
    id: '7',
    userAccount: 'builder',
    userRole: 'user',
    needChangePassword: false,
  })

  appServiceMocks.fetchOwnerApplication.mockResolvedValue({
    id: '12',
    appName: '巡检应用',
    initPrompt: '创建一个门店巡检应用',
    ...detail,
  })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/app/:id', component: { template: '<div />' } },
      { path: '/app/:id/edit', component: { template: '<div />' } },
      { path: '/user/login', component: { template: '<div />' } },
      { path: '/user/change-password', component: { template: '<div />' } },
      { path: '/403', component: { template: '<div />' } },
      { path: '/:pathMatch(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(initialPath)
  await router.isReady()

  const wrapper = shallowMount(AppWorkspacePage, {
    global: {
      plugins: [pinia, router],
      stubs: {
        AButton: {
          inheritAttrs: true,
          props: ['disabled', 'htmlType', 'loading'],
          emits: ['click'],
          template:
            "<button :type=\"htmlType === 'submit' ? 'submit' : 'button'\" :disabled=\"disabled\" @click=\"$emit('click')\"><slot /></button>",
        },
        ATextarea: {
          props: ['value', 'disabled'],
          emits: ['update:value', 'input'],
          template:
            '<textarea :value="value" :disabled="disabled" @input="$emit(\'update:value\', $event.target.value); $emit(\'input\', $event)" />',
        },
        ASegmented: {
          props: ['value', 'options'],
          emits: ['update:value'],
          template: '<div class="segmented-stub" />',
        },
        MarkdownMessage: {
          name: 'MarkdownMessage',
          props: ['content'],
          template: '<div class="markdown-message-stub">{{ content }}</div>',
        },
      },
    },
  })

  await flushPromises()
  return { router, wrapper }
}

describe('AppWorkspacePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    appServiceMocks.refreshApplicationPreview.mockResolvedValue(freshPreview)
    appServiceMocks.deployApplication.mockResolvedValue({
      deployKey: 'shift-app',
      deployUrl: 'https://apps.example.com/shift-app',
      deployedTime: '2026-07-25T08:00:00Z',
    })
    historyMocks.queryApplicationHistory.mockResolvedValue({
      records: [],
      hasMore: false,
      nextCursor: undefined,
    })
    generationMocks.streamApplicationGeneration.mockImplementation(
      async ({ onContent }: { onContent: (content: string) => void }) => {
        onContent('页面')
        onContent('已生成')
        return freshPreview
      },
    )
  })

  it('starts initial generation once, accumulates content, and renders only the secure preview', async () => {
    const { wrapper } = await mountWorkspace()

    expect(generationMocks.streamApplicationGeneration).toHaveBeenCalledOnce()
    expect(generationMocks.streamApplicationGeneration).toHaveBeenCalledWith(
      expect.objectContaining({ appId: '12', message: undefined }),
    )
    expect(wrapper.text()).toContain('创建一个门店巡检应用')
    expect(wrapper.text()).toContain('页面已生成')
    expect(wrapper.text()).toContain('Vue 3 工程')

    const frame = wrapper.find('iframe')
    expect(frame.attributes('src')).toBe(freshPreview.previewUrl)
    expect(frame.attributes('sandbox')).toBe('allow-scripts')

    await wrapper.vm.$forceUpdate()
    expect(generationMocks.streamApplicationGeneration).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('keeps same-origin preview content in the strict sandbox', async () => {
    const sameOriginPreview = {
      previewUrl: new URL('/mock-preview', window.location.href).toString(),
      expiresAt: freshPreview.expiresAt,
    }
    appServiceMocks.refreshApplicationPreview.mockResolvedValueOnce(sameOriginPreview)

    const { wrapper } = await mountWorkspace({ codeGenType: 'html' })
    const frame = wrapper.find('iframe')

    expect(frame.attributes('src')).toBe(sameOriginPreview.previewUrl)
    expect(frame.attributes('sandbox')).toBe('allow-scripts')
    wrapper.unmount()
  })

  it('passes accumulated streaming Markdown to the AI renderer', async () => {
    generationMocks.streamApplicationGeneration.mockImplementationOnce(
      async ({ onContent }: { onContent: (content: string) => void }) => {
        onContent('### 页面完成\n\n')
        onContent('```javascript\nconst ready = true\n```')
        return freshPreview
      },
    )

    const { wrapper } = await mountWorkspace()
    const markdownMessage = wrapper.findComponent({ name: 'MarkdownMessage' })

    expect(markdownMessage.props('content')).toBe(
      '### 页面完成\n\n```javascript\nconst ready = true\n```',
    )
    wrapper.unmount()
  })

  it('renders every AI chunk before the generation stream completes', async () => {
    const completion = deferred<typeof freshPreview>()
    let emitContent: (content: string) => void = () => undefined
    generationMocks.streamApplicationGeneration.mockImplementationOnce(
      ({ onContent }: { onContent: (content: string) => void }) => {
        emitContent = onContent
        return completion.promise
      },
    )

    const { wrapper } = await mountWorkspace()

    emitContent('第一段')
    await vi.waitFor(() => {
      expect(wrapper.findComponent({ name: 'MarkdownMessage' }).props('content')).toBe('第一段')
    })

    emitContent('，第二段')
    await vi.waitFor(() => {
      expect(wrapper.findComponent({ name: 'MarkdownMessage' }).props('content')).toBe(
        '第一段，第二段',
      )
    })

    completion.resolve(freshPreview)
    await flushPromises()

    expect(wrapper.find('.conversation-message--streaming').exists()).toBe(false)
    wrapper.unmount()
  })

  it('opens an existing generated draft with a fresh preview and no fabricated messages', async () => {
    const { wrapper } = await mountWorkspace({ codeGenType: 'vue_project' })

    expect(generationMocks.streamApplicationGeneration).not.toHaveBeenCalled()
    expect(appServiceMocks.refreshApplicationPreview).toHaveBeenCalledOnce()
    expect(appServiceMocks.refreshApplicationPreview).toHaveBeenCalledWith('12')
    expect(wrapper.text()).not.toContain('创建一个门店巡检应用')
    expect(wrapper.text()).toContain('当前会话还没有消息')
    expect(wrapper.text()).toContain('Vue 3 工程')
    expect(wrapper.find('iframe').attributes('src')).toBe(freshPreview.previewUrl)
    wrapper.unmount()
  })

  it('renders the latest successful history in chronological order and opens a preview', async () => {
    historyMocks.queryApplicationHistory.mockResolvedValueOnce({
      records: [
        historyRecord('101', 'user', '先创建列表', '2026-07-25T08:00:00Z'),
        historyRecord('102', 'ai', '列表已经完成', '2026-07-25T08:00:01Z'),
      ],
      hasMore: false,
    })

    const { wrapper } = await mountWorkspace({
      codeGenType: 'html',
      generationStatus: 'SUCCEEDED',
    })
    const renderedMessages = wrapper.findAll('.conversation-message')

    expect(historyMocks.queryApplicationHistory).toHaveBeenCalledOnce()
    expect(historyMocks.queryApplicationHistory).toHaveBeenCalledWith({
      appId: '12',
      pageSize: 10,
    })
    expect(renderedMessages).toHaveLength(2)
    expect(renderedMessages[0].text()).toContain('先创建列表')
    expect(renderedMessages[1].text()).toContain('列表已经完成')
    expect(generationMocks.streamApplicationGeneration).not.toHaveBeenCalled()
    expect(appServiceMocks.refreshApplicationPreview).toHaveBeenCalledWith('12')
    expect(wrapper.text()).toContain('单页 HTML')
    expect(wrapper.text()).not.toContain('未生成 · 预览就绪')
    expect(wrapper.find('iframe').attributes('src')).toBe(freshPreview.previewUrl)
    wrapper.unmount()
  })

  it('keeps a failed first attempt unavailable even when failure history exists', async () => {
    historyMocks.queryApplicationHistory.mockResolvedValueOnce({
      records: [
        historyRecord('101', 'user', '创建列表', '2026-07-25T08:00:00Z'),
        historyRecord('102', 'ai', '生成失败：模型暂不可用', '2026-07-25T08:00:01Z'),
      ],
      hasMore: false,
    })

    const { wrapper } = await mountWorkspace({
      generationStatus: 'FAILED',
      generationFailureMessage: '模型暂不可用，请重试',
    })

    expect(generationMocks.streamApplicationGeneration).not.toHaveBeenCalled()
    expect(appServiceMocks.refreshApplicationPreview).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('模型暂不可用，请重试')
    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.find('.workspace-toolbar__deploy').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('shows an in-progress server attempt without starting a duplicate stream', async () => {
    const { wrapper } = await mountWorkspace({ generationStatus: 'GENERATING' })

    expect(generationMocks.streamApplicationGeneration).not.toHaveBeenCalled()
    expect(appServiceMocks.refreshApplicationPreview).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('服务端生成中')
    expect(wrapper.find('.conversation-stop').exists()).toBe(false)
    expect(wrapper.find('textarea').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('prepends an older cursor page without duplicating a loaded record', async () => {
    historyMocks.queryApplicationHistory
      .mockResolvedValueOnce({
        records: [
          historyRecord('11', 'user', '当前第一页', '2026-07-25T08:00:00Z'),
          historyRecord('12', 'ai', '当前回复', '2026-07-25T08:00:01Z'),
        ],
        hasMore: true,
        nextCursor: '11',
      })
      .mockResolvedValueOnce({
        records: [
          historyRecord('9', 'user', '更早的需求', '2026-07-25T07:00:00Z'),
          historyRecord('11', 'user', '重复记录', '2026-07-25T08:00:00Z'),
        ],
        hasMore: false,
      })

    const { wrapper } = await mountWorkspace({ codeGenType: 'html' })
    await wrapper.find('.conversation-history-control button').trigger('click')
    await flushPromises()

    expect(historyMocks.queryApplicationHistory).toHaveBeenLastCalledWith({
      appId: '12',
      beforeId: '11',
      pageSize: 10,
    })
    const renderedMessages = wrapper.findAll('.conversation-message')
    expect(renderedMessages).toHaveLength(3)
    expect(renderedMessages[0].text()).toContain('更早的需求')
    expect(wrapper.text()).not.toContain('重复记录')
    expect(wrapper.find('.conversation-history-control').exists()).toBe(false)
    wrapper.unmount()
  })

  it('does not resend the initial prompt when one history record already exists', async () => {
    historyMocks.queryApplicationHistory.mockResolvedValueOnce({
      records: [historyRecord('20', 'user', '已经提交过的需求', '2026-07-25T08:00:00Z')],
      hasMore: false,
    })

    const { wrapper } = await mountWorkspace()

    expect(generationMocks.streamApplicationGeneration).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('已经提交过的需求')
    expect(wrapper.text()).not.toContain('创建一个门店巡检应用')
    wrapper.unmount()
  })

  it('requires ownership for an empty-history automatic generation', async () => {
    const { wrapper } = await mountWorkspace({ userId: '99' })

    expect(generationMocks.streamApplicationGeneration).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('当前会话还没有消息')
    wrapper.unmount()
  })

  it('removes the legacy view query parameter without reloading history', async () => {
    const { router, wrapper } = await mountWorkspace(
      { codeGenType: 'html' },
      '/app/12?view=owner&source=library',
    )

    expect(router.currentRoute.value.query).toEqual({ source: 'library' })
    expect(historyMocks.queryApplicationHistory).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('switches the real preview viewport and keeps the composer action icon-only', async () => {
    const { wrapper } = await mountWorkspace({ codeGenType: 'vue_project' })

    await wrapper.find('[aria-label="手机预览"]').trigger('click')
    expect(wrapper.find('.preview-browser').classes()).toContain('preview-browser--mobile')

    await wrapper.find('textarea').setValue('把列表调整得更紧凑')
    const sendButton = wrapper.find('.conversation-send')
    expect(sendButton.attributes('aria-label')).toBe('发送调整内容')
    expect(sendButton.text()).toBe('')
    wrapper.unmount()
  })

  it('marks a stopped generation interrupted and aborts an active stream on unmount', async () => {
    const signals: AbortSignal[] = []
    generationMocks.streamApplicationGeneration.mockImplementation(
      ({ signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signals.push(signal)
          signal.addEventListener('abort', () =>
            reject(new GenerationError('生成已停止', 'cancelled')),
          )
        }),
    )

    const first = await mountWorkspace()
    expect(signals[0].aborted).toBe(false)
    await first.wrapper.find('.conversation-stop').trigger('click')
    await flushPromises()
    expect(signals[0].aborted).toBe(true)
    expect(first.wrapper.text()).toContain('回复未完成')
    expect(first.wrapper.text()).toContain('生成已停止')
    first.wrapper.unmount()

    const second = await mountWorkspace()
    expect(signals[1].aborted).toBe(false)
    second.wrapper.unmount()
    expect(signals[1].aborted).toBe(true)
    await flushPromises()
  })

  it('keeps failed content and retries the same initial generation', async () => {
    generationMocks.streamApplicationGeneration
      .mockRejectedValueOnce(new GenerationError('生成服务断开', 'network'))
      .mockImplementationOnce(async ({ onContent }: { onContent: (content: string) => void }) => {
        onContent('重试成功')
        return freshPreview
      })

    const { wrapper } = await mountWorkspace()
    expect(wrapper.text()).toContain('生成服务断开')

    await wrapper.find('.generation-error button').trigger('click')
    await flushPromises()
    expect(generationMocks.streamApplicationGeneration).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('重试成功')
    expect(wrapper.find('iframe').exists()).toBe(true)
    wrapper.unmount()
  })

  it('shows a safe stream error while keeping the previous preview available', async () => {
    generationMocks.streamApplicationGeneration.mockImplementationOnce(
      async ({ onContent }: { onContent: (content: string) => void }) => {
        onContent('尚未完成的调整')
        throw new GenerationError('AI 返回内容不完整，请重试', 'http', 50001)
      },
    )

    const { wrapper } = await mountWorkspace({ codeGenType: 'vue_project' })
    expect(wrapper.find('iframe').attributes('src')).toBe(freshPreview.previewUrl)

    await wrapper.find('textarea').setValue('继续调整页面')
    await wrapper.find('.conversation-composer').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('AI 返回内容不完整，请重试')
    expect(wrapper.text()).toContain('尚未完成的调整')
    expect(wrapper.text()).toContain('回复未完成')
    expect(wrapper.find('iframe').attributes('src')).toBe(freshPreview.previewUrl)
    wrapper.unmount()
  })

  it('refreshes an expired preview without regenerating', async () => {
    appServiceMocks.refreshApplicationPreview
      .mockResolvedValueOnce({
        previewUrl: 'https://preview.example.com/expired',
        expiresAt: Date.now() - 1,
      })
      .mockResolvedValueOnce(freshPreview)

    const { wrapper } = await mountWorkspace({ codeGenType: 'html' })
    expect(wrapper.text()).toContain('预览授权已过期')
    await wrapper.find('.preview-state--warning button').trigger('click')
    await flushPromises()

    expect(appServiceMocks.refreshApplicationPreview).toHaveBeenCalledTimes(2)
    expect(generationMocks.streamApplicationGeneration).not.toHaveBeenCalled()
    expect(wrapper.find('iframe').attributes('src')).toBe(freshPreview.previewUrl)
    wrapper.unmount()
  })

  it('deploys a completed draft once and exposes the returned URL', async () => {
    const { wrapper } = await mountWorkspace({ codeGenType: 'vue_project' })

    await wrapper.find('.workspace-toolbar__deploy').trigger('click')
    await flushPromises()

    expect(appServiceMocks.deployApplication).toHaveBeenCalledOnce()
    expect(appServiceMocks.deployApplication).toHaveBeenCalledWith('12')
    expect(wrapper.find('.deployment-strip a').attributes('href')).toBe(
      'https://apps.example.com/shift-app',
    )
    expect(messageMocks.success).toHaveBeenCalledWith('应用已部署')
    wrapper.unmount()
  })

  it('ignores a preview response from the previously opened application', async () => {
    const stalePreview = deferred<typeof freshPreview>()
    const nextPreview = {
      previewUrl: 'https://preview.example.com/app-13',
      expiresAt: freshPreview.expiresAt,
    }
    appServiceMocks.refreshApplicationPreview
      .mockReturnValueOnce(stalePreview.promise)
      .mockResolvedValueOnce(nextPreview)

    const { router, wrapper } = await mountWorkspace({ codeGenType: 'html' })
    appServiceMocks.fetchOwnerApplication.mockResolvedValueOnce({
      id: '13',
      userId: '7',
      appName: '新应用',
      initPrompt: '创建新应用',
      codeGenType: 'html',
    })

    await router.push('/app/13')
    await flushPromises()
    stalePreview.resolve({
      previewUrl: 'https://preview.example.com/stale-app-12',
      expiresAt: freshPreview.expiresAt,
    })
    await flushPromises()

    expect(appServiceMocks.refreshApplicationPreview).toHaveBeenNthCalledWith(1, '12')
    expect(appServiceMocks.refreshApplicationPreview).toHaveBeenNthCalledWith(2, '13')
    expect(wrapper.find('iframe').attributes('src')).toBe(nextPreview.previewUrl)
    wrapper.unmount()
  })

  it('ignores a deployment response from the previously opened application', async () => {
    const staleDeployment = deferred<{
      deployKey: string
      deployUrl: string
      deployedTime: string
    }>()
    const { router, wrapper } = await mountWorkspace({ codeGenType: 'vue_project' })
    appServiceMocks.deployApplication.mockReturnValueOnce(staleDeployment.promise)

    await wrapper.find('.workspace-toolbar__deploy').trigger('click')
    appServiceMocks.fetchOwnerApplication.mockResolvedValueOnce({
      id: '13',
      userId: '7',
      appName: '新应用',
      initPrompt: '创建新应用',
      codeGenType: 'html',
    })
    await router.push('/app/13')
    await flushPromises()

    staleDeployment.resolve({
      deployKey: 'stale-app',
      deployUrl: 'https://apps.example.com/stale-app',
      deployedTime: '2026-07-25T08:00:00Z',
    })
    await flushPromises()

    expect(wrapper.find('.deployment-strip').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('stale-app')
    expect(messageMocks.success).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('routes stream authentication failures to login with a safe return path', async () => {
    generationMocks.streamApplicationGeneration.mockRejectedValueOnce(
      new GenerationError('请登录', 'authentication', 40100, 401),
    )

    const { router, wrapper } = await mountWorkspace()
    expect(router.currentRoute.value.path).toBe('/user/login')
    expect(router.currentRoute.value.query.redirect).toBe('/app/12')
    wrapper.unmount()
  })

  it('routes password-change generation failures with a safe return path', async () => {
    generationMocks.streamApplicationGeneration.mockRejectedValueOnce(
      new GenerationError('请先修改密码', 'password-change', 40102, 403),
    )

    const { router, wrapper } = await mountWorkspace()
    expect(router.currentRoute.value.path).toBe('/user/change-password')
    expect(router.currentRoute.value.query.redirect).toBe('/app/12')
    wrapper.unmount()
  })

  it('routes authorization generation failures to the forbidden page', async () => {
    generationMocks.streamApplicationGeneration.mockRejectedValueOnce(
      new GenerationError('无权生成', 'authorization', 40101, 403),
    )

    const { router, wrapper } = await mountWorkspace()
    expect(router.currentRoute.value.path).toBe('/403')
    wrapper.unmount()
  })
})
