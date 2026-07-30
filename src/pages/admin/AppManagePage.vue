<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import type { TableColumnsType, TableProps } from 'ant-design-vue'
import { useRouter } from 'vue-router'

import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AdminSectionHeading from '@/components/admin/AdminSectionHeading.vue'
import AdminAppCard from '@/components/app/AdminAppCard.vue'
import AppCover from '@/components/app/AppCover.vue'
import AppDetailModal from '@/components/app/AppDetailModal.vue'
import AppLifecycleBadges from '@/components/app/AppLifecycleBadges.vue'
import AppStatusBadge from '@/components/app/AppStatusBadge.vue'
import {
  deleteAdminApplication,
  queryAdminApplications,
  updateAdminApplication,
} from '@/services/app'
import { getErrorMessage, isForbiddenError } from '@/utils/api'
import {
  APPLICATION_CODE_GEN_TYPE_OPTIONS,
  ADMIN_APP_PAGE_SIZE_MAX,
  FEATURED_APPLICATION_PRIORITY,
  formatApplicationDate,
  getApplicationCodeGenTypeLabel,
  getApplicationName,
} from '@/utils/app'
import type { ApplicationCodeGenType, ApplicationRecord } from '@/utils/app'

type SortField = 'id' | 'priority' | 'updateTime'
type SortOrder = 'ascend' | 'descend'

const router = useRouter()
const filters = reactive<{
  id: string
  appName: string
  codeGenType?: ApplicationCodeGenType
  priority?: number
  userId: string
  cover: string
  initPrompt: string
  deployKey: string
}>({
  id: '',
  appName: '',
  codeGenType: undefined,
  priority: undefined,
  userId: '',
  cover: '',
  initPrompt: '',
  deployKey: '',
})
const pagination = reactive({ current: 1, pageSize: 20, total: 0 })
const records = ref<ApplicationRecord[]>([])
const loading = ref(false)
const loadError = ref('')
const sortField = ref<SortField>('updateTime')
const sortOrder = ref<SortOrder>('descend')
const deletingId = ref('')
const featuringId = ref('')
const selectedApp = ref<ApplicationRecord | null>(null)
const advancedOpen = ref(false)
const isMobileLayout = ref(false)
let listRequestId = 0
let mobileLayoutQuery: MediaQueryList | undefined

const columns = computed<TableColumnsType<ApplicationRecord>>(() => [
  { title: '应用', key: 'identity', width: 260 },
  {
    title: 'ID',
    dataIndex: 'id',
    key: 'id',
    width: 112,
    sorter: true,
    sortOrder: sortField.value === 'id' ? sortOrder.value : null,
  },
  { title: '所有者', dataIndex: 'userId', key: 'userId', width: 108 },
  { title: '类型', dataIndex: 'codeGenType', key: 'codeGenType', width: 132 },
  {
    title: '优先级',
    dataIndex: 'priority',
    key: 'priority',
    width: 102,
    sorter: true,
    sortOrder: sortField.value === 'priority' ? sortOrder.value : null,
  },
  { title: '状态', key: 'status', width: 172 },
  {
    title: '更新时间',
    dataIndex: 'updateTime',
    key: 'updateTime',
    width: 160,
    sorter: true,
    sortOrder: sortField.value === 'updateTime' ? sortOrder.value : null,
  },
  { title: '操作', key: 'actions', width: 220, align: 'right', fixed: 'right' },
])

const detailOpen = computed({
  get: () => !!selectedApp.value,
  set: (open: boolean) => {
    if (!open) selectedApp.value = null
  },
})

const hasAdvancedFilters = computed(
  () => !!(filters.cover.trim() || filters.initPrompt.trim() || filters.deployKey.trim()),
)
const activeFilterCount = computed(
  () =>
    [
      filters.id,
      filters.appName,
      filters.codeGenType,
      filters.priority,
      filters.userId,
      filters.cover,
      filters.initPrompt,
      filters.deployKey,
    ].filter((value) => value !== undefined && String(value).trim() !== '').length,
)
const pageSummary = computed(() => {
  if (!pagination.total) return '暂无应用记录'
  const start = (pagination.current - 1) * pagination.pageSize + 1
  const end = Math.min(pagination.current * pagination.pageSize, pagination.total)
  return `显示 ${start}–${end}，共 ${pagination.total} 条`
})

const rowKey = (record: ApplicationRecord) => record.id
const showTotal = (total: number) => `共 ${total} 条`

async function loadApplications() {
  const requestId = ++listRequestId
  loading.value = true
  loadError.value = ''

  try {
    const page = await queryAdminApplications({
      pageNum: pagination.current,
      pageSize: pagination.pageSize,
      sortField: sortField.value,
      sortOrder: sortOrder.value,
      id: filters.id.trim() || undefined,
      appName: filters.appName,
      codeGenType: filters.codeGenType,
      priority: filters.priority,
      userId: filters.userId.trim() || undefined,
      cover: filters.cover,
      initPrompt: filters.initPrompt,
      deployKey: filters.deployKey,
    })

    if (requestId !== listRequestId) {
      return
    }

    records.value = page.records
    pagination.total = page.total

    if (!page.records.length && pagination.current > 1 && page.total > 0) {
      pagination.current = Math.max(1, Math.ceil(page.total / pagination.pageSize))
      await loadApplications()
    }
  } catch (error) {
    if (requestId !== listRequestId) {
      return
    }

    if (isForbiddenError(error)) {
      await router.replace('/403')
      return
    }

    records.value = []
    pagination.total = 0
    loadError.value = getErrorMessage(error, '应用列表加载失败')
  } finally {
    if (requestId === listRequestId) {
      loading.value = false
    }
  }
}

function handleSearch() {
  pagination.current = 1
  void loadApplications()
}

function handleReset() {
  filters.id = ''
  filters.appName = ''
  filters.codeGenType = undefined
  filters.priority = undefined
  filters.userId = ''
  filters.cover = ''
  filters.initPrompt = ''
  filters.deployKey = ''
  pagination.current = 1
  pagination.pageSize = 20
  sortField.value = 'updateTime'
  sortOrder.value = 'descend'
  advancedOpen.value = false
  void loadApplications()
}

function handlePageChange(page: number, pageSize: number) {
  const boundedPageSize = Math.min(pageSize, ADMIN_APP_PAGE_SIZE_MAX)

  if (boundedPageSize !== pagination.pageSize) {
    pagination.pageSize = boundedPageSize
    pagination.current = 1
  } else {
    pagination.current = page
  }

  void loadApplications()
}

const handleTableChange: TableProps<ApplicationRecord>['onChange'] = (_page, _filters, sorter) => {
  const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter
  const field = activeSorter?.field

  if ((field === 'id' || field === 'priority' || field === 'updateTime') && activeSorter.order) {
    sortField.value = field
    sortOrder.value = activeSorter.order
  } else {
    sortField.value = 'updateTime'
    sortOrder.value = 'descend'
  }

  pagination.current = 1
  void loadApplications()
}

function openEditor(app: ApplicationRecord) {
  void router.push(`/admin/app/${app.id}/edit`)
}

function inspectApplication(app: ApplicationRecord) {
  selectedApp.value = app
}

async function featureApplication(app: ApplicationRecord) {
  if (app.priority === FEATURED_APPLICATION_PRIORITY || featuringId.value) {
    return
  }

  featuringId.value = app.id

  try {
    await updateAdminApplication({ id: app.id, priority: FEATURED_APPLICATION_PRIORITY })
    message.success(`${getApplicationName(app)} 已设为精选`)
    await loadApplications()
  } catch (error) {
    message.error(getErrorMessage(error, '设置精选失败'))
  } finally {
    featuringId.value = ''
  }
}

async function removeApplication(app: ApplicationRecord) {
  if (deletingId.value) {
    return
  }

  deletingId.value = app.id

  try {
    await deleteAdminApplication(app.id)
    message.success(`已删除 ${getApplicationName(app)}`)

    if (selectedApp.value?.id === app.id) {
      selectedApp.value = null
    }

    if (records.value.length === 1 && pagination.current > 1) {
      pagination.current -= 1
    }

    await loadApplications()
  } catch (error) {
    message.error(getErrorMessage(error, '删除应用失败'))
  } finally {
    deletingId.value = ''
  }
}

function updateLayout(event?: MediaQueryListEvent) {
  isMobileLayout.value = event?.matches ?? mobileLayoutQuery?.matches ?? false
}

onMounted(() => {
  mobileLayoutQuery = window.matchMedia('(max-width: 767px)')
  updateLayout()
  mobileLayoutQuery.addEventListener('change', updateLayout)
  void loadApplications()
})

onBeforeUnmount(() => {
  mobileLayoutQuery?.removeEventListener('change', updateLayout)
})
</script>

<template>
  <main class="app-admin">
    <AdminPageHeader
      eyebrow="ADMIN / APPLICATION DIRECTORY"
      title="应用管理"
      description="查询、编辑和维护站内应用。"
      metric-label="ACTIVE FILTERS"
      :metric-value="activeFilterCount"
    />

    <section class="app-admin__filters" aria-labelledby="app-filter-title">
      <AdminSectionHeading
        eyebrow="QUERY"
        title="筛选应用"
        title-id="app-filter-title"
        description="支持全部非时间字段"
      />

      <form @submit.prevent="handleSearch">
        <div class="app-admin__filter-grid">
          <label
            ><span>应用 ID</span><a-input v-model:value="filters.id" placeholder="精确 ID"
          /></label>
          <label
            ><span>应用名称</span><a-input v-model:value="filters.appName" placeholder="名称包含"
          /></label>
          <label
            ><span>生成类型</span
            ><a-select
              v-model:value="filters.codeGenType"
              :options="APPLICATION_CODE_GEN_TYPE_OPTIONS"
              placeholder="全部类型"
              allow-clear
          /></label>
          <label
            ><span>优先级</span
            ><a-input-number v-model:value="filters.priority" :min="0" placeholder="全部"
          /></label>
          <label
            ><span>所有者 ID</span><a-input v-model:value="filters.userId" placeholder="精确 ID"
          /></label>
          <label>
            <span>每页数量</span>
            <a-input-number
              v-model:value="pagination.pageSize"
              :min="1"
              :max="ADMIN_APP_PAGE_SIZE_MAX"
              :placeholder="`最多 ${ADMIN_APP_PAGE_SIZE_MAX}`"
            />
          </label>
        </div>

        <details
          class="app-admin__advanced"
          :open="advancedOpen || hasAdvancedFilters"
          @toggle="advancedOpen = ($event.target as HTMLDetailsElement).open"
        >
          <summary>高级筛选 <span v-if="hasAdvancedFilters">已启用</span></summary>
          <div>
            <label
              ><span>封面地址</span><a-input v-model:value="filters.cover" placeholder="地址包含"
            /></label>
            <label
              ><span>初始化需求</span
              ><a-input v-model:value="filters.initPrompt" placeholder="需求包含"
            /></label>
            <label
              ><span>部署标识</span
              ><a-input v-model:value="filters.deployKey" placeholder="标识包含"
            /></label>
          </div>
        </details>

        <div class="app-admin__filter-actions">
          <a-button @click="handleReset">重置</a-button>
          <a-button type="primary" html-type="submit" :loading="loading">查询</a-button>
        </div>
      </form>
    </section>

    <section class="app-admin__directory" aria-labelledby="app-directory-title">
      <AdminSectionHeading
        class="app-admin__directory-title"
        eyebrow="RESULTS"
        title="应用目录"
        title-id="app-directory-title"
        :description="pageSummary"
      />

      <a-alert
        v-if="loadError"
        class="app-admin__error"
        type="error"
        show-icon
        :message="loadError"
      >
        <template #action
          ><a-button size="small" @click="loadApplications">重试</a-button></template
        >
      </a-alert>

      <a-table
        v-if="!isMobileLayout"
        class="app-admin__table"
        :columns="columns"
        :data-source="records"
        :loading="loading"
        :pagination="false"
        :row-key="rowKey"
        :scroll="{ x: 1280 }"
        @change="handleTableChange"
      >
        <template #emptyText
          ><span>{{ loading ? '正在加载' : '没有符合条件的应用' }}</span></template
        >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'identity'">
            <div class="app-admin-identity">
              <div class="app-admin-identity__cover">
                <AppCover :name="getApplicationName(record)" :cover="record.cover" />
              </div>
              <div>
                <strong>{{ getApplicationName(record) }}</strong
                ><small>{{ record.deployKey || 'NO DEPLOY KEY' }}</small>
              </div>
            </div>
          </template>
          <code v-else-if="column.key === 'id'" class="app-admin__code">{{ record.id }}</code>
          <code v-else-if="column.key === 'userId'" class="app-admin__code">{{
            record.userId || '-'
          }}</code>
          <span v-else-if="column.key === 'codeGenType'">{{
            getApplicationCodeGenTypeLabel(record.codeGenType)
          }}</span>
          <AppStatusBadge
            v-else-if="column.key === 'priority'"
            :label="
              record.priority === FEATURED_APPLICATION_PRIORITY
                ? `${FEATURED_APPLICATION_PRIORITY} / 精选`
                : String(record.priority ?? 0)
            "
            :tone="record.priority === FEATURED_APPLICATION_PRIORITY ? 'warning' : 'neutral'"
          />
          <AppLifecycleBadges v-else-if="column.key === 'status'" :app="record" />
          <code v-else-if="column.key === 'updateTime'" class="app-admin__date">{{
            formatApplicationDate(record.updateTime)
          }}</code>
          <div v-else-if="column.key === 'actions'" class="app-admin__actions">
            <a-button type="link" size="small" @click="inspectApplication(record)">详情</a-button>
            <a-button type="link" size="small" @click="openEditor(record)">编辑</a-button>
            <a-button
              type="link"
              size="small"
              :loading="featuringId === record.id"
              :disabled="record.priority === FEATURED_APPLICATION_PRIORITY || !!featuringId"
              @click="featureApplication(record)"
              >精选</a-button
            >
            <a-popconfirm
              :title="`删除 ${getApplicationName(record)}？`"
              description="删除后无法恢复。"
              ok-text="确认删除"
              cancel-text="取消"
              :ok-button-props="{ danger: true, loading: deletingId === record.id }"
              @confirm="removeApplication(record)"
            >
              <a-button type="link" size="small" danger :disabled="!!deletingId">删除</a-button>
            </a-popconfirm>
          </div>
        </template>
      </a-table>

      <div v-else class="app-admin__mobile">
        <AdminAppCard
          v-for="record in records"
          :key="record.id"
          :app="record"
          :featuring="featuringId === record.id"
          :deleting="deletingId === record.id"
          @view="inspectApplication"
          @edit="openEditor"
          @feature="featureApplication"
          @delete="removeApplication"
        />
      </div>

      <footer v-if="pagination.total > 0" class="app-admin__pagination">
        <a-pagination
          :current="pagination.current"
          :page-size="pagination.pageSize"
          :total="pagination.total"
          :show-total="showTotal"
          :page-size-options="['10', '20', '50', '100']"
          show-size-changer
          @change="handlePageChange"
        />
      </footer>
    </section>

    <AppDetailModal v-model:open="detailOpen" :app="selectedApp" @edit="openEditor" />
  </main>
</template>

<style scoped>
.app-admin {
  display: grid;
  gap: 0;
  width: min(100%, 1320px);
  margin: 0 auto;
}

.app-admin__filters {
  padding: 20px 0 24px;
  border-bottom: 1px solid var(--ac-line);
}
.app-admin__filters form {
  margin-top: 16px;
}
.app-admin__filter-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(120px, 1fr));
  gap: 12px;
}
.app-admin__filters label {
  display: grid;
  gap: 7px;
  min-width: 0;
}
.app-admin__filters label > span {
  color: var(--ac-muted);
  font-size: 11px;
  font-weight: 700;
}
.app-admin__filters :deep(.ant-input),
.app-admin__filters :deep(.ant-input-number) {
  width: 100%;
  min-height: 40px;
  border-radius: 8px;
}
.app-admin__filters :deep(.ant-select) {
  width: 100%;
}
.app-admin__filters :deep(.ant-select-selector) {
  min-height: 40px;
  border-radius: 8px;
}
.app-admin__filters :deep(.ant-select-selection-item),
.app-admin__filters :deep(.ant-select-selection-placeholder) {
  line-height: 38px;
}

.app-admin__advanced {
  margin-top: 14px;
  padding: 0;
  border-top: 1px dashed #cad6e4;
}
.app-admin__advanced summary {
  width: fit-content;
  padding: 12px 0 0;
  color: var(--ac-blue);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.app-admin__advanced summary span {
  margin-left: 7px;
  color: #087461;
  font-family: var(--ac-font-code);
  font-size: 8px;
}
.app-admin__advanced > div {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding-top: 13px;
}
.app-admin__filter-actions {
  display: flex;
  gap: 9px;
  justify-content: flex-end;
  margin-top: 16px;
}
.app-admin__filter-actions .ant-btn {
  min-width: 88px;
  height: 40px;
  font-weight: 650;
  border-radius: 8px;
}

.app-admin__directory {
  margin-top: 24px;
  overflow: hidden;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}
.app-admin__directory-title {
  padding: 20px 20px 17px;
}
.app-admin__error {
  margin: 0 20px 16px;
  border-radius: 8px;
}
.app-admin__table :deep(.ant-table-thead > tr > th) {
  color: var(--ac-muted);
  font-size: 10px;
  font-weight: 750;
  background: #f3f6fa;
  border-bottom-color: var(--ac-line);
}
.app-admin__table :deep(.ant-table-tbody > tr > td) {
  border-bottom-color: #eaf0f6;
}
.app-admin__table :deep(.ant-table-tbody > tr:hover > td) {
  background: #f7fbff;
}

.app-admin-identity {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
}
.app-admin-identity__cover {
  flex: 0 0 auto;
  width: 62px;
  overflow: hidden;
  border: 1px solid var(--ac-line);
  border-radius: 6px;
}
.app-admin-identity > div:last-child {
  display: grid;
  min-width: 0;
}
.app-admin-identity strong {
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.app-admin-identity small {
  margin-top: 3px;
  overflow: hidden;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 8px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.app-admin__code,
.app-admin__date {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
  overflow-wrap: anywhere;
}
.app-admin__actions {
  display: flex;
  justify-content: flex-end;
}
.app-admin__actions .ant-btn {
  padding-inline: 5px;
}
.app-admin__mobile {
  display: none;
}
.app-admin__pagination {
  display: flex;
  justify-content: flex-end;
  padding: 18px 20px;
  border-top: 1px solid var(--ac-line);
}

@media (max-width: 1180px) {
  .app-admin__filter-grid {
    grid-template-columns: repeat(3, minmax(140px, 1fr));
  }
}

@media (max-width: 820px) {
  .app-admin__directory {
    overflow: visible;
    background: transparent;
    border: 0;
    border-radius: 0;
  }

  .app-admin__directory-title {
    padding: 0 0 15px;
  }

  .app-admin__filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .app-admin__table {
    display: none;
  }
  .app-admin__mobile {
    display: grid;
    gap: 12px;
    padding: 0 0 18px;
  }
}

@media (max-width: 560px) {
  .app-admin__filter-grid,
  .app-admin__advanced > div {
    grid-template-columns: 1fr;
  }
  .app-admin__filter-actions .ant-btn {
    flex: 1;
  }
  .app-admin__directory-title {
    padding: 0 0 15px;
  }
  .app-admin__pagination {
    justify-content: center;
    overflow-x: auto;
    padding-inline: 12px;
  }
  .app-admin__pagination :deep(.ant-pagination-total-text),
  .app-admin__pagination :deep(.ant-pagination-options) {
    display: none;
  }
}
</style>
