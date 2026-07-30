<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import type { TableColumnsType } from 'ant-design-vue'
import { useRouter } from 'vue-router'

import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AdminSectionHeading from '@/components/admin/AdminSectionHeading.vue'
import AppStatusBadge from '@/components/app/AppStatusBadge.vue'
import ChatHistoryCard from '@/components/chat/ChatHistoryCard.vue'
import ChatHistoryDetailModal from '@/components/chat/ChatHistoryDetailModal.vue'
import { ADMIN_CHAT_HISTORY_PAGE_SIZE_MAX, queryAdminChatHistory } from '@/services/chatHistory'
import { getErrorMessage, isForbiddenError } from '@/utils/api'
import { formatChatHistoryDate, getChatHistoryTypeLabel } from '@/utils/chatHistory'
import type { ChatHistoryMessageType, ChatHistoryRecord } from '@/utils/chatHistory'

const router = useRouter()
const filters = reactive<{
  appId: string
  userId: string
  messageType?: ChatHistoryMessageType
}>({
  appId: '',
  userId: '',
  messageType: undefined,
})
const pagination = reactive({ current: 1, pageSize: 20, total: 0 })
const records = ref<ChatHistoryRecord[]>([])
const loading = ref(false)
const loadError = ref('')
const selectedRecord = ref<ChatHistoryRecord | null>(null)
let listRequestId = 0

const messageTypeOptions = [
  { label: '用户', value: 'user' },
  { label: 'AI', value: 'ai' },
]
const columns: TableColumnsType<ChatHistoryRecord> = [
  { title: '消息内容', dataIndex: 'message', key: 'message', width: 430 },
  { title: '发送方', dataIndex: 'messageType', key: 'messageType', width: 100 },
  { title: '记录 ID', dataIndex: 'id', key: 'id', width: 152 },
  { title: '应用 ID', dataIndex: 'appId', key: 'appId', width: 140 },
  { title: '用户 ID', dataIndex: 'userId', key: 'userId', width: 140 },
  { title: '创建时间', dataIndex: 'createTime', key: 'createTime', width: 188 },
  { title: '操作', key: 'actions', width: 130, align: 'right', fixed: 'right' },
]

const activeFilterCount = computed(
  () =>
    [filters.appId, filters.userId, filters.messageType].filter(
      (value) => value !== undefined && String(value).trim() !== '',
    ).length,
)
const pageSummary = computed(() => {
  if (!pagination.total) return '暂无对话记录'
  const start = (pagination.current - 1) * pagination.pageSize + 1
  const end = Math.min(pagination.current * pagination.pageSize, pagination.total)
  return `显示 ${start}–${end}，共 ${pagination.total} 条`
})

const rowKey = (record: ChatHistoryRecord) => record.id
const showTotal = (total: number) => `共 ${total} 条`

async function loadHistory() {
  const requestId = ++listRequestId
  loading.value = true
  loadError.value = ''

  try {
    const page = await queryAdminChatHistory({
      pageNum: pagination.current,
      pageSize: pagination.pageSize,
      appId: filters.appId.trim() || undefined,
      userId: filters.userId.trim() || undefined,
      messageType: filters.messageType,
    })

    if (requestId !== listRequestId) {
      return
    }

    records.value = page.records
    pagination.total = page.total

    if (!page.records.length && pagination.current > 1 && page.total > 0) {
      pagination.current = Math.max(1, Math.ceil(page.total / pagination.pageSize))
      await loadHistory()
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
    loadError.value = getErrorMessage(error, '对话列表加载失败')
  } finally {
    if (requestId === listRequestId) {
      loading.value = false
    }
  }
}

function handleSearch() {
  pagination.current = 1
  void loadHistory()
}

function handleReset() {
  filters.appId = ''
  filters.userId = ''
  filters.messageType = undefined
  pagination.current = 1
  pagination.pageSize = 20
  void loadHistory()
}

function handlePageChange(page: number, pageSize: number) {
  if (pageSize !== pagination.pageSize) {
    pagination.pageSize = Math.min(pageSize, ADMIN_CHAT_HISTORY_PAGE_SIZE_MAX)
    pagination.current = 1
  } else {
    pagination.current = page
  }

  void loadHistory()
}

function inspectRecord(record: ChatHistoryRecord) {
  selectedRecord.value = record
}

function openApplication(record: ChatHistoryRecord) {
  void router.push(`/admin/app/${record.appId}/edit`)
}

onMounted(loadHistory)
</script>

<template>
  <main class="chat-admin">
    <AdminPageHeader
      eyebrow="ADMIN / CONVERSATION DIRECTORY"
      title="对话管理"
      description="查询和审阅站内应用的对话记录。"
      metric-label="ACTIVE FILTERS"
      :metric-value="activeFilterCount"
    />

    <section class="chat-admin__filters" aria-labelledby="chat-filter-title">
      <AdminSectionHeading
        eyebrow="QUERY"
        title="筛选对话"
        title-id="chat-filter-title"
        description="按应用、用户和发送方定位"
      />

      <form @submit.prevent="handleSearch">
        <div class="chat-admin__filter-grid">
          <label>
            <span>应用 ID</span>
            <a-input v-model:value="filters.appId" placeholder="精确 ID" />
          </label>
          <label>
            <span>用户 ID</span>
            <a-input v-model:value="filters.userId" placeholder="精确 ID" />
          </label>
          <label>
            <span>发送方</span>
            <a-select
              v-model:value="filters.messageType"
              :options="messageTypeOptions"
              allow-clear
              placeholder="全部"
            />
          </label>
          <label>
            <span>每页数量</span>
            <a-input-number
              v-model:value="pagination.pageSize"
              :min="1"
              :max="ADMIN_CHAT_HISTORY_PAGE_SIZE_MAX"
              placeholder="1–100"
            />
          </label>
        </div>

        <div class="chat-admin__filter-actions">
          <a-button @click="handleReset">重置</a-button>
          <a-button type="primary" html-type="submit" :loading="loading">查询</a-button>
        </div>
      </form>
    </section>

    <section class="chat-admin__directory" aria-labelledby="chat-directory-title">
      <AdminSectionHeading
        class="chat-admin__directory-title"
        eyebrow="RESULTS"
        title="对话目录"
        title-id="chat-directory-title"
        :description="pageSummary"
      />

      <a-alert
        v-if="loadError"
        class="chat-admin__error"
        type="error"
        show-icon
        :message="loadError"
      >
        <template #action>
          <a-button size="small" @click="loadHistory">重试</a-button>
        </template>
      </a-alert>

      <a-table
        class="chat-admin__table"
        :columns="columns"
        :data-source="records"
        :loading="loading"
        :pagination="false"
        :row-key="rowKey"
        :scroll="{ x: 1380 }"
      >
        <template #emptyText>
          <span>{{ loading ? '正在加载' : '没有符合条件的对话' }}</span>
        </template>
        <template #bodyCell="{ column, record }">
          <div
            v-if="column.key === 'message'"
            class="chat-admin-message"
            :class="`chat-admin-message--${record.messageType}`"
          >
            <p>{{ record.message }}</p>
          </div>
          <AppStatusBadge
            v-else-if="column.key === 'messageType'"
            :label="getChatHistoryTypeLabel(record.messageType)"
            :tone="record.messageType === 'ai' ? 'progress' : 'neutral'"
          />
          <code v-else-if="column.key === 'id'" class="chat-admin__code">{{ record.id }}</code>
          <code v-else-if="column.key === 'appId'" class="chat-admin__code">{{
            record.appId
          }}</code>
          <code v-else-if="column.key === 'userId'" class="chat-admin__code">{{
            record.userId || '-'
          }}</code>
          <code v-else-if="column.key === 'createTime'" class="chat-admin__date">
            {{ formatChatHistoryDate(record.createTime) }}
          </code>
          <div v-else-if="column.key === 'actions'" class="chat-admin__actions">
            <a-button type="link" size="small" @click="inspectRecord(record)">全文</a-button>
            <a-button type="link" size="small" @click="openApplication(record)">应用</a-button>
          </div>
        </template>
      </a-table>

      <div class="chat-admin__mobile">
        <ChatHistoryCard
          v-for="record in records"
          :key="record.id"
          :record="record"
          @inspect="inspectRecord"
          @open-application="openApplication"
        />
      </div>

      <footer v-if="pagination.total > 0" class="chat-admin__pagination">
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

    <ChatHistoryDetailModal :record="selectedRecord" @close="selectedRecord = null" />
  </main>
</template>

<style scoped>
.chat-admin {
  display: grid;
  gap: 0;
  width: min(100%, 1320px);
  margin: 0 auto;
}
.chat-admin__filters {
  padding: 20px 0 24px;
  border-bottom: 1px solid var(--ac-line);
}
.chat-admin__filters form {
  margin-top: 16px;
}
.chat-admin__filter-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(150px, 1fr));
  gap: 12px;
}
.chat-admin__filters label {
  display: grid;
  gap: 7px;
  min-width: 0;
}
.chat-admin__filters label > span {
  color: var(--ac-muted);
  font-size: 11px;
  font-weight: 700;
}
.chat-admin__filters :deep(.ant-input),
.chat-admin__filters :deep(.ant-input-number),
.chat-admin__filters :deep(.ant-select) {
  width: 100%;
  min-height: 40px;
  border-radius: 8px;
}
.chat-admin__filters :deep(.ant-select-selector) {
  min-height: 40px;
  align-items: center;
  border-radius: 8px;
}
.chat-admin__filter-actions {
  display: flex;
  gap: 9px;
  justify-content: flex-end;
  margin-top: 16px;
}
.chat-admin__filter-actions .ant-btn {
  min-width: 88px;
  height: 40px;
  font-weight: 650;
  border-radius: 8px;
}

.chat-admin__directory {
  margin-top: 24px;
  overflow: hidden;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}
.chat-admin__directory-title {
  padding: 20px 20px 17px;
}
.chat-admin__error {
  margin: 0 20px 16px;
  border-radius: 8px;
}
.chat-admin__table :deep(.ant-table-thead > tr > th) {
  color: var(--ac-muted);
  font-size: 10px;
  font-weight: 750;
  background: #f3f6fa;
  border-bottom-color: var(--ac-line);
}
.chat-admin__table :deep(.ant-table-tbody > tr > td) {
  vertical-align: top;
  border-bottom-color: #eaf0f6;
}
.chat-admin__table :deep(.ant-table-tbody > tr:hover > td) {
  background: #f7fbff;
}

.chat-admin-message {
  position: relative;
  min-width: 0;
  padding-left: 12px;
}
.chat-admin-message::before {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 0;
  width: 3px;
  background: #aebdcb;
  border-radius: 2px;
  content: '';
}
.chat-admin-message--ai::before {
  background: var(--ac-blue);
}
.chat-admin-message p {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--ac-ink);
  font-size: 12px;
  line-height: 1.65;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
.chat-admin__code,
.chat-admin__date {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
  overflow-wrap: anywhere;
}
.chat-admin__actions {
  display: flex;
  justify-content: flex-end;
}
.chat-admin__actions .ant-btn {
  padding-inline: 5px;
}
.chat-admin__mobile {
  display: none;
}
.chat-admin__pagination {
  display: flex;
  justify-content: flex-end;
  padding: 18px 20px;
  border-top: 1px solid var(--ac-line);
}

@media (max-width: 1000px) {
  .chat-admin__filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .chat-admin__directory {
    overflow: visible;
    background: transparent;
    border: 0;
    border-radius: 0;
  }
  .chat-admin__directory-title {
    padding: 0 0 15px;
  }
  .chat-admin__table {
    display: none;
  }
  .chat-admin__mobile {
    display: grid;
    gap: 12px;
    padding: 0 0 18px;
  }
}

@media (max-width: 560px) {
  .chat-admin__filter-grid {
    grid-template-columns: 1fr;
  }
  .chat-admin__filter-actions .ant-btn {
    flex: 1;
  }
  .chat-admin__directory-title {
    padding: 0 0 15px;
  }
  .chat-admin__pagination {
    justify-content: center;
    overflow-x: auto;
    padding-inline: 12px;
    background: var(--ac-white);
    border: 1px solid var(--ac-line);
    border-radius: 8px;
  }
  .chat-admin__pagination :deep(.ant-pagination-total-text),
  .chat-admin__pagination :deep(.ant-pagination-options) {
    display: none;
  }
}
</style>
