<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import AppDetailSummary from '@/components/app/AppDetailSummary.vue'
import AppLifecycleBadges from '@/components/app/AppLifecycleBadges.vue'
import AppState from '@/components/app/AppState.vue'
import { fetchFeaturedApplication } from '@/services/app'
import { getErrorMessage, isNotFoundError } from '@/utils/api'
import {
  formatApplicationDate,
  getApplicationCodeGenTypeLabel,
  APPLICATION_FRAME_SANDBOX,
  getApplicationName,
  getSafeDeploymentUrl,
  normalizeAppId,
} from '@/utils/app'
import type { PublicApplicationDetail } from '@/utils/app'

const route = useRoute()
const app = ref<PublicApplicationDetail | null>(null)
const loading = ref(true)
const error = ref('')
const notFound = ref(false)
const frameState = ref<'idle' | 'loading' | 'ready' | 'failed'>('idle')
let requestId = 0

const appName = computed(() => getApplicationName(app.value))
const deploymentUrl = computed(() => getSafeDeploymentUrl(app.value?.deployUrl))
const deploymentSandbox = APPLICATION_FRAME_SANDBOX
const summaryItems = computed(() => {
  if (!app.value) return []

  return [
    {
      label: '生成类型',
      value: getApplicationCodeGenTypeLabel(app.value.codeGenType, '未记录'),
    },
    { label: '创建时间', value: formatApplicationDate(app.value.createTime) },
    { label: '最近更新', value: formatApplicationDate(app.value.updateTime) },
    { label: '部署时间', value: formatApplicationDate(app.value.deployedTime) },
  ]
})

async function loadApplication() {
  const id = normalizeAppId(route.params.id)
  const currentRequest = ++requestId
  app.value = null
  error.value = ''
  notFound.value = false
  frameState.value = 'idle'

  if (!id) {
    loading.value = false
    notFound.value = true
    return
  }

  loading.value = true

  try {
    const value = await fetchFeaturedApplication(id)

    if (currentRequest !== requestId) {
      return
    }

    app.value = value
    frameState.value = value.deployUrl ? 'loading' : 'idle'
  } catch (loadError) {
    if (currentRequest !== requestId) {
      return
    }

    if (isNotFoundError(loadError)) {
      notFound.value = true
    } else {
      error.value = getErrorMessage(loadError, '精选应用加载失败')
    }
  } finally {
    if (currentRequest === requestId) {
      loading.value = false
    }
  }
}

watch(() => route.params.id, loadApplication, { immediate: true })
</script>

<template>
  <main class="featured-detail">
    <router-link class="featured-detail__back" to="/">返回精选应用</router-link>

    <AppState
      v-if="loading"
      kind="loading"
      title="正在读取精选应用"
      description="正在确认最新公开信息。"
    />

    <section v-else-if="notFound" class="featured-detail__missing">
      <code>404 / FEATURED APP</code>
      <h1>这个精选应用暂时不可用</h1>
      <p>它可能已取消精选或不再公开。</p>
      <router-link to="/">返回首页</router-link>
    </section>

    <AppState
      v-else-if="error"
      kind="error"
      title="无法打开精选应用"
      :description="error"
      action-label="重新加载"
      @action="loadApplication"
    />

    <template v-else-if="app">
      <header class="featured-detail__header">
        <div>
          <p>FEATURED / {{ app.id }}</p>
          <h1>{{ appName }}</h1>
          <AppLifecycleBadges class="featured-detail__badges" :app="app" show-featured />
        </div>

        <a
          v-if="deploymentUrl"
          class="featured-detail__visit"
          :href="deploymentUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          打开应用
        </a>
      </header>

      <div class="featured-detail__content">
        <AppDetailSummary
          class="featured-detail__meta"
          :name="appName"
          :cover="app.cover"
          :items="summaryItems"
        />

        <section class="featured-detail__preview" aria-label="精选应用预览">
          <div class="featured-detail__preview-bar">
            <span
              ><i aria-hidden="true"></i
              >{{ deploymentUrl ? 'LIVE APPLICATION' : 'NOT DEPLOYED' }}</span
            >
            <code>{{ frameState.toUpperCase() }}</code>
          </div>

          <div v-if="!deploymentUrl" class="featured-detail__preview-state">
            <strong>这个应用尚未公开部署</strong>
            <span>部署完成后，公开页面会显示在这里。</span>
          </div>
          <div v-else-if="frameState === 'failed'" class="featured-detail__preview-state">
            <strong>页面未能嵌入显示</strong>
            <span>可以使用右上角的“打开应用”在新页面访问。</span>
          </div>
          <template v-else>
            <div
              v-if="frameState === 'loading'"
              class="featured-detail__preview-loading"
              role="status"
            >
              正在加载公开页面
            </div>
            <iframe
              :src="deploymentUrl"
              :title="`${appName}公开页面`"
              :sandbox="deploymentSandbox"
              referrerpolicy="no-referrer"
              @load="frameState = 'ready'"
              @error="frameState = 'failed'"
            ></iframe>
          </template>
        </section>
      </div>
    </template>
  </main>
</template>

<style scoped>
.featured-detail {
  display: grid;
  gap: 24px;
  width: min(100%, 1240px);
  margin: 0 auto;
}

.featured-detail__back {
  width: fit-content;
  color: var(--ac-muted);
  font-size: 13px;
  text-decoration: none;
}

.featured-detail__back:hover {
  color: var(--ac-blue);
}

.featured-detail__header {
  display: flex;
  gap: 24px;
  align-items: end;
  justify-content: space-between;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--ac-line);
}

.featured-detail__header p {
  margin: 0;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 10px;
  font-weight: 700;
}

.featured-detail__header h1 {
  margin: 7px 0 13px;
  font-family: var(--ac-font-display);
  font-size: 38px;
  line-height: 1.12;
  letter-spacing: 0;
}

.featured-detail__visit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  padding: 0 18px;
  color: var(--ac-white);
  font-weight: 700;
  text-decoration: none;
  background: var(--ac-blue);
  border-radius: 8px;
}

.featured-detail__content {
  display: grid;
  grid-template-columns: minmax(250px, 0.34fr) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.featured-detail__preview {
  min-width: 0;
  overflow: hidden;
  background: #e8eef5;
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.featured-detail__preview-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  padding: 0 16px;
  color: var(--ac-muted);
  background: var(--ac-white);
  border-bottom: 1px solid var(--ac-line);
}
.featured-detail__preview-bar span {
  display: flex;
  gap: 8px;
  align-items: center;
  font-family: var(--ac-font-code);
  font-size: 9px;
}
.featured-detail__preview-bar i {
  width: 7px;
  height: 7px;
  background: var(--ac-green);
  border-radius: 50%;
}
.featured-detail__preview-bar code {
  font-size: 9px;
}

.featured-detail__preview iframe,
.featured-detail__preview-state,
.featured-detail__preview-loading {
  display: grid;
  width: 100%;
  min-height: 580px;
  border: 0;
}

.featured-detail__preview-state,
.featured-detail__preview-loading {
  place-content: center;
  padding: 28px;
  color: var(--ac-muted);
  text-align: center;
}
.featured-detail__preview-state strong {
  color: var(--ac-ink);
  font-size: 16px;
}
.featured-detail__preview-state span {
  margin-top: 7px;
  font-size: 12px;
}

.featured-detail__missing {
  display: grid;
  place-items: start;
  min-height: 420px;
  align-content: center;
  padding: clamp(30px, 8vw, 90px);
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}
.featured-detail__missing code {
  color: var(--ac-blue);
  font-size: 10px;
}
.featured-detail__missing h1 {
  margin: 12px 0 8px;
  font-family: var(--ac-font-display);
  font-size: 32px;
  letter-spacing: 0;
}
.featured-detail__missing p {
  margin: 0 0 20px;
  color: var(--ac-muted);
}

@media (max-width: 820px) {
  .featured-detail__content {
    grid-template-columns: 1fr;
  }
  .featured-detail__meta {
    display: grid;
    grid-template-columns: minmax(180px, 0.7fr) 1fr;
  }
  .featured-detail__preview iframe,
  .featured-detail__preview-state,
  .featured-detail__preview-loading {
    min-height: 480px;
  }
}

@media (max-width: 560px) {
  .featured-detail__header {
    align-items: stretch;
    flex-direction: column;
  }
  .featured-detail__header h1 {
    font-size: 31px;
  }
  .featured-detail__visit {
    width: 100%;
  }
  .featured-detail__meta {
    display: block;
  }
  .featured-detail__preview iframe,
  .featured-detail__preview-state,
  .featured-detail__preview-loading {
    min-height: 430px;
  }
}
</style>
