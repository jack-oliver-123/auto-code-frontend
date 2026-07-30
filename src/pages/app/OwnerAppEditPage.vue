<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { useRoute, useRouter } from 'vue-router'

import AppDetailSummary from '@/components/app/AppDetailSummary.vue'
import AppLifecycleBadges from '@/components/app/AppLifecycleBadges.vue'
import AppState from '@/components/app/AppState.vue'
import {
  deleteOwnerApplication,
  fetchOwnerApplication,
  updateOwnerApplication,
} from '@/services/app'
import { getErrorMessage, isForbiddenError, isNotFoundError } from '@/utils/api'
import {
  APP_NAME_MAX_LENGTH,
  formatApplicationDate,
  getApplicationCodeGenTypeLabel,
  getApplicationName,
  normalizeAppId,
} from '@/utils/app'
import type { ApplicationDetail } from '@/utils/app'

const route = useRoute()
const router = useRouter()
const app = ref<ApplicationDetail | null>(null)
const form = reactive({ appName: '' })
const loading = ref(true)
const saving = ref(false)
const deleting = ref(false)
const loadError = ref('')
const nameError = ref('')
let requestId = 0

const appName = computed(() => getApplicationName(app.value))
const hasChanged = computed(() => !!app.value && form.appName.trim() !== appName.value)
const summaryItems = computed(() => {
  if (!app.value) return []

  return [
    { label: '应用 ID', value: app.value.id },
    {
      label: '生成类型',
      value: getApplicationCodeGenTypeLabel(app.value.codeGenType, '尚未生成'),
    },
    { label: '创建时间', value: formatApplicationDate(app.value.createTime) },
    { label: '最近更新', value: formatApplicationDate(app.value.updateTime) },
  ]
})

function validateName(): boolean {
  const value = form.appName.trim()

  if (!value) {
    nameError.value = '请输入应用名称'
    return false
  }

  if (value.length > APP_NAME_MAX_LENGTH) {
    nameError.value = `应用名称不能超过 ${APP_NAME_MAX_LENGTH} 个字符`
    return false
  }

  nameError.value = ''
  return true
}

async function loadApplication() {
  const id = normalizeAppId(route.params.id)
  const currentRequest = ++requestId
  app.value = null
  loadError.value = ''
  loading.value = true

  if (!id) {
    await router.replace('/not-found')
    return
  }

  try {
    const detail = await fetchOwnerApplication(id)

    if (currentRequest !== requestId) {
      return
    }

    app.value = detail
    form.appName = getApplicationName(detail)
  } catch (error) {
    if (currentRequest !== requestId) {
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

    loadError.value = getErrorMessage(error, '应用信息加载失败')
  } finally {
    if (currentRequest === requestId) {
      loading.value = false
    }
  }
}

async function handleSave() {
  if (!app.value || saving.value || !validateName()) {
    return
  }

  if (!hasChanged.value) {
    await router.push(`/app/${app.value.id}`)
    return
  }

  saving.value = true

  try {
    await updateOwnerApplication({ id: app.value.id, appName: form.appName })
    message.success('应用名称已更新')
    await router.push(`/app/${app.value.id}`)
  } catch (error) {
    if (isForbiddenError(error)) {
      app.value = null
      await router.replace('/403')
      return
    }

    message.error(getErrorMessage(error, '保存应用失败'))
  } finally {
    saving.value = false
  }
}

async function handleDelete() {
  if (!app.value || deleting.value) {
    return
  }

  deleting.value = true

  try {
    await deleteOwnerApplication(app.value.id)
    app.value = null
    message.success('应用已删除')
    await router.replace('/')
  } catch (error) {
    if (isForbiddenError(error)) {
      app.value = null
      await router.replace('/403')
      return
    }

    message.error(getErrorMessage(error, '删除应用失败'))
  } finally {
    deleting.value = false
  }
}

watch(
  () => route.params.id,
  () => {
    if (/^\/app\/[^/]+\/edit\/?$/.test(route.path)) {
      void loadApplication()
    }
  },
  { immediate: true },
)
</script>

<template>
  <main class="owner-app-edit">
    <router-link class="owner-app-edit__back" :to="app ? `/app/${app.id}` : '/'"
      >返回应用</router-link
    >

    <AppState
      v-if="loading"
      kind="loading"
      title="正在读取应用信息"
      description="确认所有权后即可修改。"
    />
    <AppState
      v-else-if="loadError"
      kind="error"
      title="无法读取应用信息"
      :description="loadError"
      action-label="重新加载"
      @action="loadApplication"
    />

    <template v-else-if="app">
      <header class="owner-app-edit__header">
        <div>
          <p>APPLICATION SETTINGS / {{ app.id }}</p>
          <h1>修改应用信息</h1>
          <span>普通用户仅可修改自己的应用名称。</span>
        </div>
        <AppLifecycleBadges class="owner-app-edit__status" :app="app" />
      </header>

      <div class="owner-app-edit__content">
        <AppDetailSummary
          class="owner-app-edit__summary"
          :name="appName"
          :cover="app.cover"
          :items="summaryItems"
        />

        <section class="owner-app-edit__form-panel">
          <div>
            <p>EDITABLE FIELD</p>
            <h2>应用名称</h2>
          </div>

          <form @submit.prevent="handleSave">
            <label>
              <span>名称</span>
              <a-input
                v-model:value="form.appName"
                :maxlength="APP_NAME_MAX_LENGTH"
                placeholder="输入应用名称"
                :status="nameError ? 'error' : undefined"
                @input="nameError = ''"
              />
              <small :class="{ 'owner-app-edit__field-error': nameError }">
                {{ nameError || `${form.appName.length} / ${APP_NAME_MAX_LENGTH}` }}
              </small>
            </label>

            <div class="owner-app-edit__actions">
              <a-popconfirm
                :title="`删除 ${appName}？`"
                description="删除后无法恢复。"
                ok-text="确认删除"
                cancel-text="取消"
                :ok-button-props="{ danger: true, loading: deleting }"
                @confirm="handleDelete"
              >
                <a-button danger :disabled="saving || deleting">删除应用</a-button>
              </a-popconfirm>
              <div>
                <a-button :disabled="saving || deleting" @click="router.push(`/app/${app.id}`)">
                  取消
                </a-button>
                <a-button type="primary" html-type="submit" :loading="saving" :disabled="deleting">
                  保存更改
                </a-button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </template>
  </main>
</template>

<style scoped>
.owner-app-edit {
  display: grid;
  gap: 22px;
  width: min(100%, 1040px);
  margin: 0 auto;
}

.owner-app-edit__back {
  width: fit-content;
  color: var(--ac-muted);
  font-size: 13px;
  text-decoration: none;
}
.owner-app-edit__back:hover {
  color: var(--ac-blue);
}

.owner-app-edit__header {
  display: flex;
  gap: 24px;
  align-items: end;
  justify-content: space-between;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--ac-line);
}
.owner-app-edit__header p,
.owner-app-edit__form-panel > div p {
  margin: 0;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
}
.owner-app-edit__header h1 {
  margin: 8px 0 6px;
  font-family: var(--ac-font-display);
  font-size: 36px;
  line-height: 1.1;
  letter-spacing: 0;
}
.owner-app-edit__header > div > span {
  color: var(--ac-muted);
  font-size: 13px;
}
.owner-app-edit__status {
  display: flex;
  gap: 8px;
  flex: 0 0 auto;
}

.owner-app-edit__content {
  display: grid;
  grid-template-columns: minmax(250px, 0.42fr) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.owner-app-edit__form-panel {
  overflow: hidden;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.owner-app-edit__form-panel {
  padding: clamp(24px, 4vw, 38px);
}
.owner-app-edit__form-panel h2 {
  margin: 7px 0 0;
  font-family: var(--ac-font-display);
  font-size: 25px;
  letter-spacing: 0;
}
.owner-app-edit__form-panel form {
  display: grid;
  gap: 34px;
  margin-top: 30px;
}
.owner-app-edit__form-panel label {
  display: grid;
  gap: 8px;
}
.owner-app-edit__form-panel label > span {
  color: var(--ac-muted);
  font-size: 12px;
  font-weight: 700;
}
.owner-app-edit__form-panel :deep(.ant-input) {
  height: 44px;
  border-radius: 8px;
}
.owner-app-edit__form-panel label small {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
  text-align: right;
}
.owner-app-edit__form-panel label .owner-app-edit__field-error {
  color: var(--ac-danger);
  font-family: var(--ac-font-body);
  font-size: 11px;
  text-align: left;
}

.owner-app-edit__actions {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding-top: 22px;
  border-top: 1px solid var(--ac-line);
}
.owner-app-edit__actions > div {
  display: flex;
  gap: 10px;
}
.owner-app-edit__actions .ant-btn {
  min-width: 96px;
  height: 40px;
  font-weight: 650;
  border-radius: 8px;
}

@media (max-width: 760px) {
  .owner-app-edit__content {
    grid-template-columns: 1fr;
  }
  .owner-app-edit__summary {
    display: grid;
    grid-template-columns: minmax(180px, 0.7fr) 1fr;
  }
}

@media (max-width: 560px) {
  .owner-app-edit__header {
    align-items: flex-start;
    flex-direction: column;
  }
  .owner-app-edit__header h1 {
    font-size: 31px;
  }
  .owner-app-edit__summary {
    display: block;
  }
  .owner-app-edit__form-panel {
    padding: 22px 16px;
  }
  .owner-app-edit__actions {
    align-items: stretch;
    flex-direction: column-reverse;
  }
  .owner-app-edit__actions > div {
    width: 100%;
  }
  .owner-app-edit__actions > div .ant-btn {
    flex: 1;
  }
  .owner-app-edit__actions > .ant-btn {
    width: 100%;
  }
}
</style>
