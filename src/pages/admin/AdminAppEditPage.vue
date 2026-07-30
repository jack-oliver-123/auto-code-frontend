<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { useRoute, useRouter } from 'vue-router'

import AppDetailSummary from '@/components/app/AppDetailSummary.vue'
import AppState from '@/components/app/AppState.vue'
import AppStatusBadge from '@/components/app/AppStatusBadge.vue'
import { fetchAdminApplication, updateAdminApplication } from '@/services/app'
import { getErrorMessage, isForbiddenError, isNotFoundError } from '@/utils/api'
import {
  APP_NAME_MAX_LENGTH,
  FEATURED_APPLICATION_PRIORITY,
  formatApplicationDate,
  getApplicationCodeGenTypeLabel,
  getApplicationName,
  getSafeCoverUrl,
  normalizeAppId,
} from '@/utils/app'
import type { ApplicationDetail } from '@/utils/app'

const COVER_MAX_LENGTH = 2048
const PRIORITY_MAX = 2_147_483_647

const route = useRoute()
const router = useRouter()
const app = ref<ApplicationDetail | null>(null)
const form = reactive({ appName: '', cover: '', priority: 0 })
const errors = reactive({ appName: '', cover: '', priority: '' })
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
let requestId = 0

const appName = computed(() => getApplicationName(app.value))
const coverPreview = computed(() => getSafeCoverUrl(form.cover))
const summaryItems = computed(() => {
  if (!app.value) return []

  return [
    { label: '所有者', value: `#${app.value.userId || '-'}` },
    { label: '生成类型', value: getApplicationCodeGenTypeLabel(app.value.codeGenType) },
    { label: '部署标识', value: app.value.deployKey || '未部署' },
    { label: '创建时间', value: formatApplicationDate(app.value.createTime) },
    { label: '最近更新', value: formatApplicationDate(app.value.updateTime) },
  ]
})

function validateForm(): boolean {
  const name = form.appName.trim()
  const cover = form.cover.trim()
  errors.appName = ''
  errors.cover = ''
  errors.priority = ''

  if (!name) {
    errors.appName = '请输入应用名称'
  } else if (name.length > APP_NAME_MAX_LENGTH) {
    errors.appName = `应用名称不能超过 ${APP_NAME_MAX_LENGTH} 个字符`
  }

  if (cover.length > COVER_MAX_LENGTH) {
    errors.cover = `封面地址不能超过 ${COVER_MAX_LENGTH} 个字符`
  } else if (cover && !getSafeCoverUrl(cover)) {
    errors.cover = '封面地址必须使用 HTTP 或 HTTPS'
  }

  if (!Number.isSafeInteger(form.priority) || form.priority < 0 || form.priority > PRIORITY_MAX) {
    errors.priority = `优先级必须是 0-${PRIORITY_MAX} 的整数`
  }

  return !errors.appName && !errors.cover && !errors.priority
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
    const detail = await fetchAdminApplication(id)

    if (currentRequest !== requestId) {
      return
    }

    app.value = detail
    form.appName = getApplicationName(detail)
    form.cover = detail.cover || ''
    form.priority = detail.priority ?? 0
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

    loadError.value = getErrorMessage(error, '应用详情加载失败')
  } finally {
    if (currentRequest === requestId) {
      loading.value = false
    }
  }
}

async function handleSave() {
  if (!app.value || saving.value || !validateForm()) {
    return
  }

  saving.value = true

  try {
    await updateAdminApplication({
      id: app.value.id,
      appName: form.appName,
      cover: form.cover,
      priority: form.priority,
    })
    message.success('应用信息已更新')
    await router.push('/admin/appManage')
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

watch(
  () => route.params.id,
  () => {
    if (/^\/admin\/app\/[^/]+\/edit\/?$/.test(route.path)) {
      void loadApplication()
    }
  },
  { immediate: true },
)
</script>

<template>
  <main class="admin-app-edit">
    <router-link class="admin-app-edit__back" to="/admin/appManage">返回应用管理</router-link>

    <AppState
      v-if="loading"
      kind="loading"
      title="正在读取应用信息"
      description="正在加载管理员可见字段。"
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
      <header class="admin-app-edit__header">
        <div>
          <p>ADMIN EDIT / {{ app.id }}</p>
          <h1>{{ appName }}</h1>
          <span>修改公开信息与精选优先级。</span>
        </div>
        <AppStatusBadge
          :label="
            form.priority === FEATURED_APPLICATION_PRIORITY ? '精选应用' : `优先级 ${form.priority}`
          "
          :tone="form.priority === FEATURED_APPLICATION_PRIORITY ? 'warning' : 'neutral'"
        />
      </header>

      <div class="admin-app-edit__content">
        <AppDetailSummary
          class="admin-app-edit__context"
          :name="form.appName"
          :cover="coverPreview"
          :items="summaryItems"
        >
          <div class="admin-app-edit__prompt">
            <small>INITIAL PROMPT</small>
            <p>{{ app.initPrompt || '未记录初始化需求' }}</p>
          </div>
        </AppDetailSummary>

        <section class="admin-app-edit__form-panel">
          <div>
            <p>EDITABLE FIELDS</p>
            <h2>应用信息</h2>
          </div>

          <form @submit.prevent="handleSave">
            <label>
              <span>应用名称</span>
              <a-input
                v-model:value="form.appName"
                :maxlength="APP_NAME_MAX_LENGTH"
                :status="errors.appName ? 'error' : undefined"
                @input="errors.appName = ''"
              />
              <small v-if="errors.appName" class="admin-app-edit__error">{{
                errors.appName
              }}</small>
            </label>

            <label>
              <span>封面地址</span>
              <a-input
                v-model:value="form.cover"
                :maxlength="COVER_MAX_LENGTH"
                placeholder="https://example.com/cover.png"
                :status="errors.cover ? 'error' : undefined"
                @input="errors.cover = ''"
              />
              <small :class="{ 'admin-app-edit__error': errors.cover }">
                {{ errors.cover || '留空使用默认封面' }}
              </small>
            </label>

            <label>
              <span>优先级</span>
              <a-input-number
                v-model:value="form.priority"
                :min="0"
                :max="PRIORITY_MAX"
                :precision="0"
                :status="errors.priority ? 'error' : undefined"
                @change="errors.priority = ''"
              />
              <small :class="{ 'admin-app-edit__error': errors.priority }">
                {{ errors.priority || `设置为 ${FEATURED_APPLICATION_PRIORITY} 即标记为精选` }}
              </small>
            </label>

            <div class="admin-app-edit__actions">
              <a-button @click="router.push('/admin/appManage')">取消</a-button>
              <a-button type="primary" html-type="submit" :loading="saving">保存更改</a-button>
            </div>
          </form>
        </section>
      </div>
    </template>
  </main>
</template>

<style scoped>
.admin-app-edit {
  display: grid;
  gap: 22px;
  width: min(100%, 1100px);
  margin: 0 auto;
}
.admin-app-edit__back {
  width: fit-content;
  color: var(--ac-muted);
  font-size: 13px;
  text-decoration: none;
}
.admin-app-edit__back:hover {
  color: var(--ac-blue);
}
.admin-app-edit__header {
  display: flex;
  gap: 24px;
  align-items: end;
  justify-content: space-between;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--ac-line);
}
.admin-app-edit__header p,
.admin-app-edit__form-panel > div p {
  margin: 0;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
}
.admin-app-edit__header h1 {
  margin: 8px 0 6px;
  font-family: var(--ac-font-display);
  font-size: 36px;
  line-height: 1.1;
  letter-spacing: 0;
}
.admin-app-edit__header > div > span {
  color: var(--ac-muted);
  font-size: 13px;
}

.admin-app-edit__content {
  display: grid;
  grid-template-columns: minmax(290px, 0.43fr) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.admin-app-edit__form-panel {
  overflow: hidden;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}
.admin-app-edit__prompt {
  padding: 15px 18px 20px;
}
.admin-app-edit__prompt small {
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 8px;
}
.admin-app-edit__prompt p {
  max-height: 120px;
  margin: 7px 0 0;
  overflow: auto;
  color: var(--ac-muted);
  font-size: 11px;
  line-height: 1.65;
  white-space: pre-wrap;
}

.admin-app-edit__form-panel {
  padding: clamp(24px, 4vw, 38px);
}
.admin-app-edit__form-panel h2 {
  margin: 7px 0 0;
  font-family: var(--ac-font-display);
  font-size: 25px;
  letter-spacing: 0;
}
.admin-app-edit__form-panel form {
  display: grid;
  gap: 22px;
  margin-top: 28px;
}
.admin-app-edit__form-panel label {
  display: grid;
  gap: 8px;
}
.admin-app-edit__form-panel label > span {
  color: var(--ac-muted);
  font-size: 11px;
  font-weight: 700;
}
.admin-app-edit__form-panel :deep(.ant-input),
.admin-app-edit__form-panel :deep(.ant-input-number) {
  width: 100%;
  min-height: 44px;
  border-radius: 8px;
}
.admin-app-edit__form-panel label small {
  color: var(--ac-muted);
  font-size: 10px;
}
.admin-app-edit__form-panel label .admin-app-edit__error {
  color: var(--ac-danger);
}
.admin-app-edit__actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 8px;
  padding-top: 22px;
  border-top: 1px solid var(--ac-line);
}
.admin-app-edit__actions .ant-btn {
  min-width: 104px;
  height: 40px;
  font-weight: 650;
  border-radius: 8px;
}

@media (max-width: 780px) {
  .admin-app-edit__content {
    grid-template-columns: 1fr;
  }
  .admin-app-edit__context {
    display: grid;
    grid-template-columns: minmax(210px, 0.7fr) 1fr;
  }
  .admin-app-edit__prompt {
    grid-column: 1 / -1;
  }
}

@media (max-width: 560px) {
  .admin-app-edit__header {
    align-items: flex-start;
    flex-direction: column;
  }
  .admin-app-edit__header h1 {
    font-size: 31px;
  }
  .admin-app-edit__context {
    display: block;
  }
  .admin-app-edit__form-panel {
    padding: 22px 16px;
  }
  .admin-app-edit__actions .ant-btn {
    flex: 1;
    min-width: 0;
  }
}
</style>
