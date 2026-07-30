<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { SendOutlined } from '@ant-design/icons-vue'
import { storeToRefs } from 'pinia'
import { message } from 'ant-design-vue'
import { useRouter } from 'vue-router'

import AppCollection from '@/components/app/AppCollection.vue'
import {
  createApplication,
  deleteOwnerApplication,
  queryFeaturedApplications,
  queryMyApplications,
} from '@/services/app'
import { useLoginUserStore } from '@/stores/loginUser'
import { getErrorMessage } from '@/utils/api'
import type { ApplicationRecord } from '@/utils/app'

interface CollectionState {
  search: string
  appliedSearch: string
  page: number
  pageSize: number
  total: number
  records: ApplicationRecord[]
  loading: boolean
  error: string
}

function createCollectionState(): CollectionState {
  return reactive({
    search: '',
    appliedSearch: '',
    page: 1,
    pageSize: 8,
    total: 0,
    records: [],
    loading: false,
    error: '',
  })
}

const router = useRouter()
const loginUserStore = useLoginUserStore()
const { currentUser, status } = storeToRefs(loginUserStore)
const prompt = ref('')
const promptError = ref('')
const creating = ref(false)
const deletingId = ref('')
const myApps = createCollectionState()
const featuredApps = createCollectionState()
let myRequestId = 0
let featuredRequestId = 0

const isSessionLoading = computed(() => status.value === 'idle' || status.value === 'loading')

const promptIdeas = ['门店巡检与异常上报', '社区活动报名与签到', '小团队排班和请假']

const publicFlowSteps = [
  {
    index: '01',
    scene: 'prompt',
    label: '自然语言输入',
    title: '把工作方式说清楚',
    description: '告诉我们谁会使用 要解决什么 还有你在意的细节',
  },
  {
    index: '02',
    scene: 'generate',
    label: '实时生成',
    title: '让页面和数据一起生成',
    description: '界面 数据和交互在同一个工作区逐步成形',
  },
  {
    index: '03',
    scene: 'preview',
    label: '即时预览',
    title: '边看结果边继续调整',
    description: '预览始终在旁边 继续描述变化直到真正顺手',
  },
  {
    index: '04',
    scene: 'publish',
    label: '一键发布',
    title: '准备好再发布给别人',
    description: '确认效果后生成访问地址 随时回来继续维护',
  },
]

const publicFlowRef = ref<HTMLElement | null>(null)
const activePublicFlowStep = ref(-1)
let publicFlowObserver: IntersectionObserver | undefined

function applyPromptIdea(value: string) {
  prompt.value = value
  promptError.value = ''
}

function beginPublicBuild() {
  void router.push('/user/login')
}

function stopPublicFlowObserver() {
  publicFlowObserver?.disconnect()
  publicFlowObserver = undefined
}

function startPublicFlowObserver() {
  stopPublicFlowObserver()
  activePublicFlowStep.value = -1

  if (!publicFlowRef.value || typeof IntersectionObserver === 'undefined') {
    return
  }

  const steps = Array.from(publicFlowRef.value.querySelectorAll<HTMLElement>('[data-flow-step]'))
  publicFlowObserver = new IntersectionObserver(
    (entries) => {
      const activeEntry = entries.find((entry) => entry.isIntersecting)

      if (activeEntry) {
        activePublicFlowStep.value = Number((activeEntry.target as HTMLElement).dataset.flowStep)
      }
    },
    { rootMargin: '-42% 0px -42% 0px', threshold: 0 },
  )

  steps.forEach((step) => publicFlowObserver?.observe(step))
}

async function loadMyApplications() {
  if (!currentUser.value) {
    return
  }

  const requestId = ++myRequestId
  myApps.loading = true
  myApps.error = ''

  try {
    const page = await queryMyApplications({
      pageNum: myApps.page,
      pageSize: myApps.pageSize,
      appName: myApps.appliedSearch,
      sortField: 'updateTime',
      sortOrder: 'descend',
    })

    if (requestId !== myRequestId) {
      return
    }

    myApps.records = page.records
    myApps.total = page.total

    if (!page.records.length && myApps.page > 1 && page.total > 0) {
      myApps.page = Math.max(1, Math.ceil(page.total / myApps.pageSize))
      await loadMyApplications()
    }
  } catch (error) {
    if (requestId !== myRequestId) {
      return
    }

    myApps.error = getErrorMessage(error, '我的应用加载失败')
  } finally {
    if (requestId === myRequestId) {
      myApps.loading = false
    }
  }
}

async function loadFeaturedApplications() {
  if (!currentUser.value) {
    return
  }

  const requestId = ++featuredRequestId
  featuredApps.loading = true
  featuredApps.error = ''

  try {
    const page = await queryFeaturedApplications({
      pageNum: featuredApps.page,
      pageSize: featuredApps.pageSize,
      appName: featuredApps.appliedSearch,
      sortField: 'updateTime',
      sortOrder: 'descend',
    })

    if (requestId !== featuredRequestId) {
      return
    }

    featuredApps.records = page.records
    featuredApps.total = page.total
  } catch (error) {
    if (requestId !== featuredRequestId) {
      return
    }

    featuredApps.error = getErrorMessage(error, '精选应用加载失败')
  } finally {
    if (requestId === featuredRequestId) {
      featuredApps.loading = false
    }
  }
}

async function handleCreateApplication() {
  if (creating.value) {
    return
  }

  const value = prompt.value.trim()

  if (!value) {
    promptError.value = '请先描述你想创建的应用'
    return
  }

  promptError.value = ''
  creating.value = true

  try {
    const id = await createApplication(value)
    await router.push(`/app/${id}`)
  } catch (error) {
    promptError.value = getErrorMessage(error, '应用创建失败，请重试')
  } finally {
    creating.value = false
  }
}

function handleHeroSubmit() {
  if (currentUser.value) {
    void handleCreateApplication()
    return
  }

  beginPublicBuild()
}

function searchMyApplications() {
  myApps.appliedSearch = myApps.search.trim()
  myApps.page = 1
  void loadMyApplications()
}

function resetMyApplications() {
  myApps.search = ''
  myApps.appliedSearch = ''
  myApps.page = 1
  void loadMyApplications()
}

function changeMyApplicationsPage(page: number) {
  myApps.page = page
  void loadMyApplications()
}

function searchFeaturedApplications() {
  featuredApps.appliedSearch = featuredApps.search.trim()
  featuredApps.page = 1
  void loadFeaturedApplications()
}

function resetFeaturedApplications() {
  featuredApps.search = ''
  featuredApps.appliedSearch = ''
  featuredApps.page = 1
  void loadFeaturedApplications()
}

function changeFeaturedApplicationsPage(page: number) {
  featuredApps.page = page
  void loadFeaturedApplications()
}

function openOwnerApplication(app: ApplicationRecord) {
  void router.push(`/app/${app.id}`)
}

function editOwnerApplication(app: ApplicationRecord) {
  void router.push(`/app/${app.id}/edit`)
}

function openFeaturedApplication(app: ApplicationRecord) {
  void router.push(`/featured/${app.id}`)
}

async function handleDeleteApplication(app: ApplicationRecord) {
  if (deletingId.value) {
    return
  }

  deletingId.value = app.id

  try {
    await deleteOwnerApplication(app.id)
    message.success(`已删除 ${app.appName?.trim() || '应用'}`)

    if (myApps.records.length === 1 && myApps.page > 1) {
      myApps.page -= 1
    }

    await loadMyApplications()
  } catch (error) {
    message.error(getErrorMessage(error, '删除应用失败'))
  } finally {
    deletingId.value = ''
  }
}

watch(
  currentUser,
  (user) => {
    if (user) {
      void loadMyApplications()
      void loadFeaturedApplications()
      return
    }

    myRequestId += 1
    featuredRequestId += 1
    myApps.records = []
    featuredApps.records = []
  },
  { immediate: true },
)

watch(
  [currentUser, status],
  async ([user, sessionStatus]) => {
    if (user || sessionStatus === 'idle' || sessionStatus === 'loading') {
      stopPublicFlowObserver()
      return
    }

    await nextTick()
    startPublicFlowObserver()
  },
  { immediate: true, flush: 'post' },
)

onBeforeUnmount(stopPublicFlowObserver)
</script>

<template>
  <section v-if="isSessionLoading" class="session-resolving" role="status">
    <span aria-hidden="true"></span>
    <strong>正在连接工作区</strong>
  </section>

  <section v-else :class="currentUser ? 'app-home' : 'public-home'">
    <div class="public-home__hero">
      <div class="public-home__ambient" aria-hidden="true"><span></span><span></span></div>
      <div class="idea-field idea-field--public" aria-hidden="true">
        <span class="idea-field__orbit"></span>
      </div>

      <div class="public-home__copy">
        <h1>把脑海里的工作方式<span>写成一个应用</span></h1>
        <div class="public-home__intro">
          不用先画原型，也不用拆技术任务。告诉我们谁会使用、要解决什么，以及你期待它如何工作。
        </div>

        <form class="public-builder" @submit.prevent="handleHeroSubmit">
          <a-textarea
            v-model:value="prompt"
            class="public-builder__input"
            :auto-size="{ minRows: 6, maxRows: 12 }"
            placeholder="例如：为社区活动做一个报名、通知与现场签到工具，还能导出参与名单"
            aria-label="描述你想创建的应用"
            :disabled="creating"
            @input="promptError = ''"
          />
          <div class="public-builder__toolbar">
            <a-button
              class="public-builder__send"
              type="primary"
              html-type="submit"
              shape="circle"
              size="large"
              :loading="creating"
              :disabled="creating || !prompt.trim()"
              aria-label="发送需求并开始创建"
            >
              <SendOutlined v-if="!creating" class="public-builder__send-icon" aria-hidden="true" />
            </a-button>
          </div>
        </form>

        <p v-if="currentUser && promptError" class="public-builder__error" role="alert">
          {{ promptError }}
        </p>

        <div class="public-builder__ideas" aria-label="需求示例">
          <span>试试这些</span>
          <a-button
            v-for="idea in promptIdeas"
            :key="idea"
            type="default"
            size="small"
            :disabled="creating"
            @click="applyPromptIdea(idea)"
          >
            {{ idea }}
          </a-button>
        </div>

        <p v-if="!currentUser" class="public-home__account">
          已有账号？<router-link to="/user/login">登录后继续创作</router-link>
          <span aria-hidden="true">·</span>
          <router-link to="/user/register">免费创建账号</router-link>
        </p>
      </div>
    </div>

    <template v-if="currentUser">
      <AppCollection
        v-model:search-value="myApps.search"
        eyebrow="YOUR WORK"
        title="我的应用"
        description="最近更新的应用排在前面。"
        :records="myApps.records"
        :current="myApps.page"
        :page-size="myApps.pageSize"
        :total="myApps.total"
        :loading="myApps.loading"
        :error="myApps.error"
        :deleting-id="deletingId"
        :creator="currentUser"
        owner
        empty-title="还没有应用"
        empty-description="在上方写下第一条需求，创建结果会出现在这里。"
        @search="searchMyApplications"
        @reset="resetMyApplications"
        @retry="loadMyApplications"
        @page-change="changeMyApplicationsPage"
        @open="openOwnerApplication"
        @edit="editOwnerApplication"
        @delete="handleDeleteApplication"
      />

      <AppCollection
        v-model:search-value="featuredApps.search"
        eyebrow="CURATED BUILDS"
        title="精选应用"
        description="查看已经完成并公开的应用。"
        :records="featuredApps.records"
        :current="featuredApps.page"
        :page-size="featuredApps.pageSize"
        :total="featuredApps.total"
        :loading="featuredApps.loading"
        :error="featuredApps.error"
        empty-title="暂无精选应用"
        empty-description="符合当前筛选条件的精选应用会显示在这里。"
        @search="searchFeaturedApplications"
        @reset="resetFeaturedApplications"
        @retry="loadFeaturedApplications"
        @page-change="changeFeaturedApplicationsPage"
        @open="openFeaturedApplication"
      />
    </template>

    <section
      v-else
      ref="publicFlowRef"
      class="public-flow public-flow--story public-flow--pages"
      aria-labelledby="public-flow-title"
    >
      <div class="public-flow__ambient" aria-hidden="true"><span></span><span></span></div>

      <header class="public-flow-pages__intro">
        <p>HOW AUTO CODE WORKS</p>
        <h2 id="public-flow-title">看见一个想法<span>如何成为应用</span></h2>
      </header>

      <div class="public-flow-pages__list">
        <article
          v-for="(item, index) in publicFlowSteps"
          :key="item.scene"
          class="public-flow__page"
          :class="{ 'public-flow__page--active': activePublicFlowStep === index }"
          :data-flow-step="index"
          :aria-current="activePublicFlowStep === index ? 'step' : undefined"
        >
          <div class="public-flow__copy">
            <div class="public-flow__meta">
              <span>{{ item.index }}</span>
              <small>{{ item.label }}</small>
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.description }}</p>
          </div>

          <div class="public-flow__screen" :data-scene="item.scene" aria-hidden="true">
            <div class="public-flow__screen-bar">
              <span><i></i><i></i><i></i></span>
              <small>LIVE BUILD</small>
              <b>{{ item.label }}</b>
            </div>

            <div class="flow-scene" :class="`flow-scene--${item.scene}`">
              <template v-if="item.scene === 'prompt'">
                <div class="flow-scene__prompt-mark">YOU</div>
                <div class="flow-scene__prompt-copy">
                  <span>需求描述</span>
                  <strong>创建一个门店巡检应用</strong>
                  <p>支持拍照上报异常和处理进度</p>
                </div>
                <i class="flow-scene__caret"></i>
              </template>

              <template v-else-if="item.scene === 'generate'">
                <div class="flow-scene__code">
                  <small>BUILDING APPLICATION</small>
                  <i></i><i></i><i></i><i></i><i></i><i></i>
                </div>
                <div class="flow-scene__modules">
                  <span><i></i><small>PAGE</small></span>
                  <span><i></i><small>DATA</small></span>
                  <span><i></i><small>ACTION</small></span>
                </div>
                <span class="flow-scene__scanner"></span>
              </template>

              <template v-else-if="item.scene === 'preview'">
                <div class="flow-scene__preview-top">
                  <strong>门店巡检</strong>
                  <span>今日任务</span>
                </div>
                <div class="flow-scene__preview-stats">
                  <span><small>待巡检</small><b>12</b></span>
                  <span><small>已完成</small><b>28</b></span>
                  <span><small>异常项</small><b>03</b></span>
                </div>
                <div class="flow-scene__preview-list"><i></i><i></i><i></i></div>
              </template>

              <template v-else>
                <div class="flow-scene__published-mark">✓</div>
                <small>READY TO SHARE</small>
                <strong>应用已发布</strong>
                <p>auto-code.app/store-check</p>
                <div class="flow-scene__published-actions">
                  <span>打开应用</span><span>复制链接</span>
                </div>
              </template>
            </div>
          </div>
        </article>
      </div>
    </section>
  </section>
</template>

<style scoped src="../assets/home-page.css"></style>
