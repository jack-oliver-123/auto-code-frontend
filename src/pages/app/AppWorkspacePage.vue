<script setup lang="ts">
import {
  CheckOutlined,
  CopyOutlined,
  DesktopOutlined,
  LeftOutlined,
  LinkOutlined,
  MobileOutlined,
  ReloadOutlined,
  SendOutlined,
  SettingOutlined,
  StopOutlined,
  UpOutlined,
} from '@ant-design/icons-vue'
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { message as toast } from 'ant-design-vue'
import { useRoute, useRouter } from 'vue-router'

import AppState from '@/components/app/AppState.vue'
import MarkdownMessage from '@/components/app/MarkdownMessage.vue'
import { deployApplication, fetchOwnerApplication, refreshApplicationPreview } from '@/services/app'
import { GenerationError, streamApplicationGeneration } from '@/services/appGeneration'
import { CHAT_HISTORY_PAGE_SIZE, queryApplicationHistory } from '@/services/chatHistory'
import { useLoginUserStore } from '@/stores/loginUser'
import { getErrorMessage, isForbiddenError, isNotFoundError } from '@/utils/api'
import {
  DEFAULT_APPLICATION_CODE_GEN_TYPE,
  getApplicationCodeGenTypeLabel,
  APPLICATION_FRAME_SANDBOX,
  getApplicationName,
  getSafeDeploymentUrl,
  normalizeAppId,
} from '@/utils/app'
import type { ApplicationDeployment, ApplicationDetail, ApplicationPreview } from '@/utils/app'
import type { ChatHistoryRecord } from '@/utils/chatHistory'

type WorkspacePhase =
  | 'loading'
  | 'idle'
  | 'pending'
  | 'generating'
  | 'ready'
  | 'failed'
  | 'cancelled'

interface ConversationMessage {
  id: string
  historyId?: string
  role: 'user' | 'assistant'
  content: string
  status: 'streaming' | 'complete' | 'interrupted' | 'error'
}

const route = useRoute()
const router = useRouter()
const loginUserStore = useLoginUserStore()
const app = ref<ApplicationDetail | null>(null)
const messages = ref<ConversationMessage[]>([])
const draft = ref('')
const draftError = ref('')
const detailError = ref('')
const generationError = ref('')
const previewError = ref('')
const deployError = ref('')
const phase = ref<WorkspacePhase>('loading')
const preview = ref<ApplicationPreview | null>(null)
const previewExpired = ref(false)
const previewLoading = ref(false)
const frameState = ref<'idle' | 'loading' | 'ready' | 'failed'>('idle')
const deployment = ref<ApplicationDeployment | null>(null)
const deploying = ref(false)
const hasGeneratedDraft = ref(false)
const historyHasMore = ref(false)
const historyCursor = ref<string>()
const historyLoadingMore = ref(false)
const historyError = ref('')
const mobileView = ref<'conversation' | 'preview'>('conversation')
const previewDevice = ref<'desktop' | 'mobile'>('desktop')
const transcript = ref<HTMLElement | null>(null)
let activeController: AbortController | null = null
let detailRequestId = 0
let generationRunId = 0
let previewRequestId = 0
let deploymentRequestId = 0
let messageId = 0
let initialGenerationStarted = false
let disposed = false
let previewExpiryTimer: number | undefined
let lastGenerationMessage: string | undefined

const appName = computed(() => getApplicationName(app.value))
const isGenerating = computed(() => phase.value === 'generating')
const isGenerationBusy = computed(() => phase.value === 'pending' || phase.value === 'generating')
const codeGenTypeLabel = computed(() => {
  if (app.value?.codeGenType) {
    return getApplicationCodeGenTypeLabel(app.value.codeGenType)
  }

  if (isGenerating.value) {
    return getApplicationCodeGenTypeLabel(DEFAULT_APPLICATION_CODE_GEN_TYPE)
  }

  return hasGeneratedDraft.value ? '类型未记录' : '未生成'
})
const previewSandbox = APPLICATION_FRAME_SANDBOX
const deploymentUrl = computed(
  () => deployment.value?.deployUrl || getSafeDeploymentUrl(app.value?.deployUrl),
)
const canDeploy = computed(
  () => hasGeneratedDraft.value && !isGenerationBusy.value && !deploying.value,
)
const canSubmit = computed(() => hasGeneratedDraft.value && !isGenerationBusy.value && !!app.value)
const canSend = computed(() => canSubmit.value && !!draft.value.trim())
const composerPlaceholder = computed(() => {
  if (isGenerationBusy.value) return '正在生成最新页面'
  if (!hasGeneratedDraft.value) return '首次生成完成后可以继续调整'
  return '继续描述你想调整的内容'
})
const phaseLabel = computed(() => {
  if (deploying.value) return '正在部署'
  if (phase.value === 'pending') return '服务端生成中'
  if (deploymentUrl.value) return '已部署'
  if (previewExpired.value) return '预览已过期'
  if (preview.value && frameState.value === 'ready') return '预览就绪'
  if (previewLoading.value) return '正在准备预览'
  if (phase.value === 'generating') return '正在生成'
  if (phase.value === 'failed') return '生成中断'
  if (phase.value === 'cancelled') return '已停止'
  return hasGeneratedDraft.value ? '可以继续调整' : '等待生成'
})

function scrollTranscript() {
  void nextTick(() => {
    if (transcript.value) {
      transcript.value.scrollTop = transcript.value.scrollHeight
    }
  })
}

function addMessage(
  role: ConversationMessage['role'],
  content: string,
  status: ConversationMessage['status'],
): ConversationMessage {
  const value = reactive<ConversationMessage>({
    id: `local-${++messageId}`,
    role,
    content,
    status,
  })
  messages.value.push(value)
  scrollTranscript()
  return value
}

function toConversationMessage(record: ChatHistoryRecord): ConversationMessage {
  return {
    id: `history-${record.id}`,
    historyId: record.id,
    role: record.messageType === 'ai' ? 'assistant' : 'user',
    content: record.message,
    status: 'complete',
  }
}

function isOwnApplication(detail: ApplicationDetail): boolean {
  const ownerId = detail.userId
  const loginUserId = loginUserStore.currentUser?.id

  // The detail endpoint is owner-only; comparing ids keeps the condition explicit when both exist.
  return !ownerId || !loginUserId || ownerId === loginUserId
}

async function removeLegacyViewParameter() {
  if (route.query.view === undefined) {
    return
  }

  const query = { ...route.query }
  delete query.view
  await router.replace({ path: route.path, query, hash: route.hash })
}

async function loadMoreHistory() {
  if (!app.value || !historyHasMore.value || !historyCursor.value || historyLoadingMore.value) {
    return
  }

  const workspaceRequestId = detailRequestId
  const currentAppId = app.value.id
  const previousHeight = transcript.value?.scrollHeight ?? 0
  const previousTop = transcript.value?.scrollTop ?? 0
  historyLoadingMore.value = true
  historyError.value = ''

  try {
    const page = await queryApplicationHistory({
      appId: currentAppId,
      beforeId: historyCursor.value,
      pageSize: CHAT_HISTORY_PAGE_SIZE,
    })

    if (disposed || workspaceRequestId !== detailRequestId || app.value?.id !== currentAppId) {
      return
    }

    const loadedHistoryIds = new Set(
      messages.value.map((item) => item.historyId).filter((id): id is string => !!id),
    )
    const olderMessages = page.records
      .filter((record) => !loadedHistoryIds.has(record.id))
      .map(toConversationMessage)
    messages.value = [...olderMessages, ...messages.value]
    historyHasMore.value = page.hasMore
    historyCursor.value = page.nextCursor

    await nextTick()

    if (transcript.value) {
      transcript.value.scrollTop = previousTop + transcript.value.scrollHeight - previousHeight
    }
  } catch (error) {
    if (workspaceRequestId === detailRequestId) {
      historyError.value = getErrorMessage(error, '更早的消息加载失败')
    }
  } finally {
    if (workspaceRequestId === detailRequestId) {
      historyLoadingMore.value = false
    }
  }
}

function clearPreviewTimer() {
  if (previewExpiryTimer !== undefined) {
    window.clearTimeout(previewExpiryTimer)
    previewExpiryTimer = undefined
  }
}

function schedulePreviewExpiry() {
  clearPreviewTimer()

  if (!preview.value) {
    previewExpired.value = false
    return
  }

  const remaining = preview.value.expiresAt - Date.now()
  previewExpired.value = remaining <= 0

  if (remaining > 0) {
    previewExpiryTimer = window.setTimeout(
      schedulePreviewExpiry,
      Math.min(remaining + 20, 2_147_000_000),
    )
  }
}

function applyPreview(value: ApplicationPreview) {
  preview.value = value
  previewError.value = ''
  frameState.value = 'loading'
  schedulePreviewExpiry()
  mobileView.value = 'preview'
}

async function refreshPreview() {
  if (!app.value || previewLoading.value) {
    return
  }

  const workspaceRequestId = detailRequestId
  const currentAppId = app.value.id
  const requestId = ++previewRequestId
  const previousPreview = preview.value
  const previousExpired = previewExpired.value
  previewLoading.value = true
  previewError.value = ''

  try {
    const nextPreview = await refreshApplicationPreview(currentAppId)

    if (
      disposed ||
      requestId !== previewRequestId ||
      workspaceRequestId !== detailRequestId ||
      app.value?.id !== currentAppId
    ) {
      return
    }

    applyPreview(nextPreview)
  } catch (error) {
    if (
      disposed ||
      requestId !== previewRequestId ||
      workspaceRequestId !== detailRequestId ||
      app.value?.id !== currentAppId
    ) {
      return
    }

    if (!previousPreview || previousExpired) {
      preview.value = null
      previewExpired.value = false
      frameState.value = 'failed'
    }

    previewError.value = getErrorMessage(error, '预览准备失败，请重试')
  } finally {
    if (requestId === previewRequestId && workspaceRequestId === detailRequestId) {
      previewLoading.value = false
    }
  }
}

async function handleGenerationRedirect(error: GenerationError): Promise<boolean> {
  if (error.kind === 'authentication') {
    await router.replace({
      path: '/user/login',
      query: { redirect: route.fullPath },
    })
    return true
  }

  if (error.kind === 'password-change') {
    await router.replace({
      path: '/user/change-password',
      query: { redirect: route.fullPath },
    })
    return true
  }

  if (error.kind === 'authorization') {
    await router.replace('/403')
    return true
  }

  return false
}

async function runGeneration(value?: string, appendUser = false) {
  if (!app.value || activeController) {
    return
  }

  const normalizedMessage = value?.trim() || undefined

  if (appendUser && !normalizedMessage) {
    draftError.value = '请输入本次需要调整的内容'
    return
  }

  if (appendUser && normalizedMessage) {
    addMessage('user', normalizedMessage, 'complete')
  }

  const assistant = addMessage('assistant', '', 'streaming')
  const controller = new AbortController()
  const runId = ++generationRunId
  let pendingContent = ''
  let contentFrame: number | undefined
  const flushContent = () => {
    contentFrame = undefined

    if (disposed || runId !== generationRunId || !pendingContent) {
      pendingContent = ''
      return
    }

    assistant.content += pendingContent
    pendingContent = ''
    scrollTranscript()
  }
  const scheduleContentFlush = (content: string) => {
    pendingContent += content

    if (contentFrame === undefined) {
      contentFrame = window.requestAnimationFrame(flushContent)
    }
  }
  activeController = controller
  lastGenerationMessage = normalizedMessage
  generationError.value = ''
  draftError.value = ''
  phase.value = 'generating'
  mobileView.value = 'conversation'

  try {
    const completedPreview = await streamApplicationGeneration({
      appId: app.value.id,
      message: normalizedMessage,
      signal: controller.signal,
      onContent(content) {
        if (disposed || runId !== generationRunId) {
          return
        }

        scheduleContentFlush(content)
      },
    })

    if (disposed || runId !== generationRunId) {
      return
    }

    flushContent()
    assistant.status = 'complete'
    hasGeneratedDraft.value = true
    app.value = {
      ...app.value,
      codeGenType: app.value.codeGenType || DEFAULT_APPLICATION_CODE_GEN_TYPE,
    }
    phase.value = 'ready'
    applyPreview(completedPreview)
  } catch (error) {
    if (disposed || runId !== generationRunId) {
      return
    }

    flushContent()
    if (error instanceof GenerationError && (await handleGenerationRedirect(error))) {
      return
    }

    if (error instanceof GenerationError && error.kind === 'cancelled') {
      assistant.status = 'interrupted'
      phase.value = 'cancelled'
      generationError.value = '生成已停止。可以重试本次请求。'
    } else {
      assistant.status = assistant.content ? 'interrupted' : 'error'
      phase.value = 'failed'
      generationError.value = getErrorMessage(error, '生成失败，请重试')
    }
  } finally {
    if (contentFrame !== undefined) {
      window.cancelAnimationFrame(contentFrame)
    }

    if (activeController === controller) {
      activeController = null
    }
  }
}

function handleSubmit() {
  if (!canSubmit.value) {
    if (!hasGeneratedDraft.value && !isGenerating.value) {
      draftError.value = '首次生成完成后才能继续调整'
    }
    return
  }

  const value = draft.value.trim()

  if (!value) {
    draftError.value = '请输入本次需要调整的内容'
    return
  }

  draft.value = ''
  void runGeneration(value, true)
}

function stopGeneration() {
  activeController?.abort()
}

function retryGeneration() {
  if (activeController) {
    return
  }

  void runGeneration(lastGenerationMessage, false)
}

async function handleDeploy() {
  if (!app.value || !canDeploy.value) {
    return
  }

  const workspaceRequestId = detailRequestId
  const currentAppId = app.value.id
  const requestId = ++deploymentRequestId
  deploying.value = true
  deployError.value = ''

  try {
    const nextDeployment = await deployApplication(currentAppId)

    if (
      disposed ||
      requestId !== deploymentRequestId ||
      workspaceRequestId !== detailRequestId ||
      app.value?.id !== currentAppId
    ) {
      return
    }

    deployment.value = nextDeployment
    app.value = {
      ...app.value,
      deployKey: nextDeployment.deployKey,
      deployUrl: nextDeployment.deployUrl,
      deployedTime: nextDeployment.deployedTime,
    }
    toast.success('应用已部署')
  } catch (error) {
    if (
      !disposed &&
      requestId === deploymentRequestId &&
      workspaceRequestId === detailRequestId &&
      app.value?.id === currentAppId
    ) {
      deployError.value = getErrorMessage(error, '部署失败，请重试')
    }
  } finally {
    if (requestId === deploymentRequestId && workspaceRequestId === detailRequestId) {
      deploying.value = false
    }
  }
}

async function copyDeploymentUrl() {
  if (!deploymentUrl.value) {
    return
  }

  try {
    await navigator.clipboard.writeText(deploymentUrl.value)
    toast.success('访问地址已复制')
  } catch {
    toast.error('复制失败，请直接打开应用')
  }
}

async function loadWorkspace() {
  const requestId = ++detailRequestId
  const id = normalizeAppId(route.params.id)
  generationRunId += 1
  previewRequestId += 1
  deploymentRequestId += 1
  activeController?.abort()
  activeController = null
  clearPreviewTimer()
  app.value = null
  messages.value = []
  preview.value = null
  deployment.value = null
  detailError.value = ''
  generationError.value = ''
  previewError.value = ''
  deployError.value = ''
  historyError.value = ''
  previewExpired.value = false
  previewLoading.value = false
  deploying.value = false
  frameState.value = 'idle'
  hasGeneratedDraft.value = false
  historyHasMore.value = false
  historyCursor.value = undefined
  historyLoadingMore.value = false
  phase.value = 'loading'
  initialGenerationStarted = false
  lastGenerationMessage = undefined
  messageId = 0

  if (!id) {
    await router.replace('/not-found')
    return
  }

  try {
    await removeLegacyViewParameter()
    const [detail, historyPage] = await Promise.all([
      fetchOwnerApplication(id),
      queryApplicationHistory({
        appId: id,
        pageSize: CHAT_HISTORY_PAGE_SIZE,
      }),
    ])

    if (disposed || requestId !== detailRequestId) {
      return
    }

    app.value = detail
    deployment.value = detail.deployUrl
      ? {
          deployKey: detail.deployKey,
          deployUrl: detail.deployUrl,
          deployedTime: detail.deployedTime,
        }
      : null
    messages.value = historyPage.records.map(toConversationMessage)
    historyHasMore.value = historyPage.hasMore
    historyCursor.value = historyPage.nextCursor
    const generationStatus = detail.generationStatus?.trim().toUpperCase()
    const hasStableDraft = !!detail.codeGenType?.trim()
    hasGeneratedDraft.value = hasStableDraft
    phase.value = hasStableDraft ? 'ready' : 'idle'
    scrollTranscript()

    if (hasStableDraft) {
      if (generationStatus === 'GENERATING') {
        phase.value = 'pending'
      } else if (generationStatus === 'FAILED') {
        generationError.value =
          detail.generationFailureMessage?.trim() || '上次生成失败，已保留此前可用版本。'
      }

      await refreshPreview()
      return
    }

    if (generationStatus === 'GENERATING') {
      phase.value = 'pending'
      return
    }

    if (generationStatus === 'FAILED') {
      phase.value = 'failed'
      generationError.value = detail.generationFailureMessage?.trim() || '上次生成失败，可以重试。'
      return
    }

    if (generationStatus === 'SUCCEEDED') {
      phase.value = 'failed'
      generationError.value = '生成状态不完整，暂时无法打开预览。'
      return
    }

    if (historyPage.records.length > 0 || !isOwnApplication(detail)) {
      return
    }

    const initialPrompt = detail.initPrompt?.trim()

    if (!initialPrompt) {
      phase.value = 'failed'
      generationError.value = '这个应用缺少可用的初始需求，无法开始生成。'
      return
    }

    addMessage('user', initialPrompt, 'complete')

    if (!initialGenerationStarted) {
      initialGenerationStarted = true
      await runGeneration(undefined, false)
    }
  } catch (error) {
    if (disposed || requestId !== detailRequestId) {
      return
    }

    if (isForbiddenError(error)) {
      await router.replace('/403')
      return
    }

    if (isNotFoundError(error)) {
      await router.replace('/not-found')
      return
    }

    phase.value = 'failed'
    detailError.value = getErrorMessage(error, '应用详情加载失败')
  }
}

watch(
  () => route.params.id,
  () => {
    if (/^\/app\/[^/]+\/?$/.test(route.path)) {
      void loadWorkspace()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  disposed = true
  detailRequestId += 1
  generationRunId += 1
  previewRequestId += 1
  deploymentRequestId += 1
  activeController?.abort()
  activeController = null
  clearPreviewTimer()
})
</script>

<template>
  <main class="app-workspace">
    <AppState
      v-if="phase === 'loading'"
      class="app-workspace__state"
      kind="loading"
      title="正在打开应用"
      description="正在确认应用信息和生成状态。"
    />

    <AppState
      v-else-if="detailError"
      class="app-workspace__state"
      kind="error"
      title="无法打开应用"
      :description="detailError"
      action-label="重新加载"
      @action="loadWorkspace"
    />

    <template v-else-if="app">
      <header class="workspace-toolbar">
        <div class="workspace-toolbar__identity">
          <router-link class="workspace-toolbar__back" to="/" aria-label="返回首页">
            <LeftOutlined aria-hidden="true" />
          </router-link>
          <span class="workspace-toolbar__brand" aria-hidden="true"><i></i><i></i></span>
          <div class="workspace-toolbar__title">
            <strong>{{ appName }}</strong>
            <small aria-live="polite"><i></i>{{ codeGenTypeLabel }} · {{ phaseLabel }}</small>
          </div>
        </div>

        <div class="workspace-preview-controls" aria-label="预览控制">
          <button
            type="button"
            :class="{ 'workspace-preview-controls__active': previewDevice === 'desktop' }"
            aria-label="桌面预览"
            title="桌面预览"
            @click="previewDevice = 'desktop'"
          >
            <DesktopOutlined aria-hidden="true" />
          </button>
          <button
            type="button"
            :class="{ 'workspace-preview-controls__active': previewDevice === 'mobile' }"
            aria-label="手机预览"
            title="手机预览"
            @click="previewDevice = 'mobile'"
          >
            <MobileOutlined aria-hidden="true" />
          </button>
          <button
            type="button"
            :disabled="!hasGeneratedDraft || previewLoading"
            aria-label="刷新预览"
            title="刷新预览"
            @click="refreshPreview"
          >
            <ReloadOutlined
              :class="{ 'workspace-icon--spinning': previewLoading }"
              aria-hidden="true"
            />
          </button>
        </div>

        <div class="workspace-toolbar__actions">
          <router-link
            class="workspace-toolbar__edit"
            :to="`/app/${app.id}/edit`"
            aria-label="应用设置"
            title="应用设置"
          >
            <SettingOutlined aria-hidden="true" />
            <span>设置</span>
          </router-link>
          <a-button
            class="workspace-toolbar__deploy"
            type="primary"
            :loading="deploying"
            :disabled="!canDeploy"
            @click="handleDeploy"
          >
            {{ deploymentUrl ? '重新部署' : '部署' }}
          </a-button>
        </div>
      </header>

      <div
        v-if="deployError || deploymentUrl"
        class="deployment-strip"
        :class="{ 'deployment-strip--error': deployError }"
      >
        <template v-if="deployError">
          <span>{{ deployError }}</span>
          <a-button type="link" :disabled="!canDeploy" @click="handleDeploy">重试部署</a-button>
        </template>
        <template v-else>
          <span><CheckOutlined aria-hidden="true" />应用已经可以访问</span>
          <div>
            <small>{{ deploymentUrl }}</small>
            <a-button type="link" aria-label="复制应用地址" @click="copyDeploymentUrl">
              <CopyOutlined aria-hidden="true" />
              复制地址
            </a-button>
            <a :href="deploymentUrl" target="_blank" rel="noopener noreferrer">
              <LinkOutlined aria-hidden="true" />
              打开应用
            </a>
          </div>
        </template>
      </div>

      <nav class="workspace-view-switch" aria-label="工作区视图">
        <button
          type="button"
          :class="{ 'workspace-view-switch__active': mobileView === 'conversation' }"
          @click="mobileView = 'conversation'"
        >
          对话
        </button>
        <button
          type="button"
          :class="{ 'workspace-view-switch__active': mobileView === 'preview' }"
          @click="mobileView = 'preview'"
        >
          预览
        </button>
      </nav>

      <section class="workspace-core">
        <section
          class="conversation-pane"
          :class="{ 'workspace-pane--mobile-hidden': mobileView !== 'conversation' }"
          aria-label="生成对话"
        >
          <header class="pane-header">
            <strong>和 Auto Code 一起完成</strong>
            <span>{{ isGenerating ? '正在回应' : `${messages.length} 条消息` }}</span>
          </header>

          <div
            ref="transcript"
            class="conversation-transcript"
            :aria-busy="historyLoadingMore"
            aria-live="polite"
          >
            <div v-if="historyHasMore || historyError" class="conversation-history-control">
              <a-button
                v-if="historyHasMore"
                type="link"
                size="small"
                :loading="historyLoadingMore"
                @click="loadMoreHistory"
              >
                <UpOutlined v-if="!historyLoadingMore" aria-hidden="true" />
                {{ historyError ? '重试加载更早消息' : '加载更早消息' }}
              </a-button>
              <span v-if="historyError" role="alert">{{ historyError }}</span>
            </div>

            <div v-if="!messages.length" class="conversation-empty">
              <span class="conversation-empty__mark" aria-hidden="true"><i></i><i></i></span>
              <strong>当前会话还没有消息</strong>
              <span>从下方输入框继续调整应用</span>
            </div>

            <article
              v-for="item in messages"
              :key="item.id"
              class="conversation-message"
              :class="[
                `conversation-message--${item.role}`,
                `conversation-message--${item.status}`,
              ]"
              :aria-label="item.role === 'user' ? '你的消息' : 'Auto Code 回复'"
            >
              <header v-if="item.role === 'assistant'" class="conversation-message__meta">
                <span class="conversation-message__avatar" aria-hidden="true"><i></i><i></i></span>
                <strong>Auto Code</strong>
              </header>
              <MarkdownMessage
                v-if="item.content && item.role === 'assistant'"
                :content="item.content"
              />
              <p v-else-if="item.content">{{ item.content }}</p>
              <p v-else-if="item.status === 'streaming'" class="conversation-message__thinking">
                <span>正在生成</span><i></i><i></i><i></i>
              </p>
              <div v-if="item.status === 'streaming'" class="conversation-message__sync">
                <i></i><span>正在同步最新页面</span>
              </div>
              <span v-if="item.status === 'interrupted'" class="conversation-message__notice"
                >回复未完成</span
              >
              <span v-else-if="item.status === 'error'" class="conversation-message__notice"
                >没有收到有效回复</span
              >
            </article>
          </div>

          <div v-if="generationError" class="generation-error" role="alert">
            <span>{{ generationError }}</span>
            <a-button
              v-if="!isGenerating && (phase === 'failed' || phase === 'cancelled')"
              type="link"
              @click="retryGeneration"
              >重试</a-button
            >
          </div>

          <form class="conversation-composer" @submit.prevent="handleSubmit">
            <div class="conversation-composer__surface">
              <a-textarea
                v-model:value="draft"
                :auto-size="{ minRows: 3, maxRows: 7 }"
                :disabled="isGenerating || !hasGeneratedDraft"
                :placeholder="composerPlaceholder"
                aria-label="继续调整应用"
                @input="draftError = ''"
              />
              <span v-if="draftError" class="conversation-composer__error" role="alert">
                {{ draftError }}
              </span>
              <a-button
                v-if="isGenerating"
                class="conversation-stop"
                danger
                shape="circle"
                aria-label="停止生成"
                title="停止生成"
                @click="stopGeneration"
              >
                <StopOutlined aria-hidden="true" />
              </a-button>
              <a-button
                v-else
                class="conversation-send"
                type="primary"
                html-type="submit"
                shape="circle"
                :disabled="!canSend"
                aria-label="发送调整内容"
                title="发送"
              >
                <SendOutlined aria-hidden="true" />
              </a-button>
            </div>
          </form>
        </section>

        <section
          class="preview-pane"
          :class="{ 'workspace-pane--mobile-hidden': mobileView !== 'preview' }"
          aria-label="应用预览"
        >
          <header class="preview-pane__header">
            <span><i></i><strong>实时预览</strong>生成完成后自动更新</span>
            <small>{{ previewDevice === 'desktop' ? '桌面' : '手机' }}</small>
          </header>

          <div class="preview-canvas">
            <div v-if="previewLoading && !preview" class="preview-state" role="status">
              <span class="preview-state__loader" aria-hidden="true"></span>
              <strong>正在准备隔离预览</strong>
              <small>生成文件完成后会自动显示。</small>
            </div>

            <div v-else-if="previewExpired" class="preview-state preview-state--warning">
              <span aria-hidden="true">!</span>
              <strong>预览授权已过期</strong>
              <small>刷新后会获得新的安全预览地址。</small>
              <a-button type="primary" :loading="previewLoading" @click="refreshPreview"
                >刷新预览</a-button
              >
            </div>

            <div v-else-if="previewError && !preview" class="preview-state preview-state--error">
              <span aria-hidden="true">!</span>
              <strong>预览暂时不可用</strong>
              <small>{{ previewError }}</small>
              <a-button :loading="previewLoading" @click="refreshPreview">重新加载</a-button>
            </div>

            <div v-else-if="!preview" class="preview-state">
              <span aria-hidden="true">+</span>
              <strong>{{ isGenerating ? '正在构建网页' : '等待生成结果' }}</strong>
              <small>收到完整的生成结果后，网页会在这里打开。</small>
            </div>

            <div v-else-if="frameState === 'failed'" class="preview-state preview-state--error">
              <span aria-hidden="true">!</span>
              <strong>网页加载失败</strong>
              <small>重新获取预览授权后再试。</small>
              <a-button :loading="previewLoading" @click="refreshPreview">重新加载</a-button>
            </div>

            <template v-else>
              <div
                class="preview-browser"
                :class="{ 'preview-browser--mobile': previewDevice === 'mobile' }"
              >
                <header class="preview-browser__bar" aria-hidden="true">
                  <span><i></i><i></i><i></i></span>
                  <small>实时预览</small>
                  <b></b>
                </header>
                <div class="preview-browser__content">
                  <div v-if="frameState === 'loading'" class="preview-frame-loading" role="status">
                    正在载入网页
                  </div>
                  <iframe
                    :key="preview.previewUrl"
                    :src="preview.previewUrl"
                    :title="`${appName}预览`"
                    :sandbox="previewSandbox"
                    referrerpolicy="no-referrer"
                    @load="frameState = 'ready'"
                    @error="frameState = 'failed'"
                  ></iframe>
                  <div v-if="previewError" class="preview-inline-error" role="alert">
                    {{ previewError }}
                  </div>
                </div>
              </div>
            </template>
          </div>
        </section>
      </section>
    </template>
  </main>
</template>

<style scoped src="../../assets/app-workspace-redesign.css"></style>
