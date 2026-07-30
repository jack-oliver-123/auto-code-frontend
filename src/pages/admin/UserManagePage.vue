<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import axios from 'axios'
import { storeToRefs } from 'pinia'
import { message } from 'ant-design-vue'
import type { TableColumnsType, TableProps } from 'ant-design-vue'
import { useRouter } from 'vue-router'

import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AdminSectionHeading from '@/components/admin/AdminSectionHeading.vue'
import InitialPasswordModal from '@/components/user/InitialPasswordModal.vue'
import type { CreatedUserCredential } from '@/components/user/InitialPasswordModal.vue'
import UserDirectoryCard from '@/components/user/UserDirectoryCard.vue'
import UserEditorModal from '@/components/user/UserEditorModal.vue'
import UserIdentity from '@/components/user/UserIdentity.vue'
import UserRoleBadge from '@/components/user/UserRoleBadge.vue'
import { createUser, editUser, queryUsers, removeUser } from '@/services/user'
import { useLoginUserStore } from '@/stores/loginUser'
import { ApiError, getErrorMessage } from '@/utils/api'
import { formatUserDate, getUserDisplayName, userRoleOptions } from '@/utils/user'
import type { UserEditorValues, UserRole } from '@/utils/user'
import type { UserId, UserRecord } from '@/utils/user'

type SortOrder = 'ascend' | 'descend'

const router = useRouter()
const loginUserStore = useLoginUserStore()
const { currentUser } = storeToRefs(loginUserStore)

const filters = reactive<{
  id: string
  userAccount: string
  userName: string
  userRole?: UserRole
}>({
  id: '',
  userAccount: '',
  userName: '',
  userRole: undefined,
})

const pagination = reactive({
  current: 1,
  pageSize: 10,
  total: 0,
})
const records = ref<UserRecord[]>([])
const loading = ref(false)
const loadError = ref('')
const sortField = ref<'id' | 'createTime'>('createTime')
const sortOrder = ref<SortOrder>('descend')
const editorOpen = ref(false)
const editorMode = ref<'create' | 'edit'>('create')
const editingUser = ref<UserRecord | null>(null)
const savingUser = ref(false)
const deletingId = ref<UserId>()
const createdCredential = ref<CreatedUserCredential | null>(null)
let listRequestId = 0

const columns = computed<TableColumnsType<UserRecord>>(() => [
  {
    title: '用户',
    key: 'identity',
    width: 260,
  },
  {
    title: 'ID',
    dataIndex: 'id',
    key: 'id',
    width: 92,
    sorter: true,
    sortOrder: sortField.value === 'id' ? sortOrder.value : null,
  },
  {
    title: '角色',
    dataIndex: 'userRole',
    key: 'userRole',
    width: 116,
  },
  {
    title: '简介',
    dataIndex: 'userProfile',
    key: 'userProfile',
    ellipsis: true,
  },
  {
    title: '创建时间',
    dataIndex: 'createTime',
    key: 'createTime',
    width: 176,
    sorter: true,
    sortOrder: sortField.value === 'createTime' ? sortOrder.value : null,
  },
  {
    title: '操作',
    key: 'actions',
    width: 144,
    align: 'right',
  },
])

const editorLocksRole = computed(
  () => editorMode.value === 'edit' && editingUser.value?.id === currentUser.value?.id,
)

const pageSummary = computed(() => {
  if (!pagination.total) {
    return '等待身份记录'
  }

  const start = (pagination.current - 1) * pagination.pageSize + 1
  const end = Math.min(pagination.current * pagination.pageSize, pagination.total)
  return `显示 ${start}–${end}，共 ${pagination.total} 条`
})

const rowKey = (record: UserRecord) => record.id ?? record.userAccount ?? ''
const showTotal = (total: number) => `共 ${total} 条`

function isCurrentUser(user: UserRecord): boolean {
  return !!user.id && user.id === currentUser.value?.id
}

function isForbiddenResponse(error: unknown): boolean {
  if (error instanceof ApiError && error.code === 40101) {
    return true
  }

  if (!axios.isAxiosError(error)) {
    return false
  }

  const responseData = error.response?.data as { code?: number } | undefined
  return error.response?.status === 403 || responseData?.code === 40101
}

async function loadUsers() {
  const requestId = ++listRequestId
  loading.value = true
  loadError.value = ''

  try {
    const page = await queryUsers({
      pageNum: pagination.current,
      pageSize: pagination.pageSize,
      sortField: sortField.value,
      sortOrder: sortOrder.value,
      id: filters.id || undefined,
      userAccount: filters.userAccount.trim() || undefined,
      userName: filters.userName.trim() || undefined,
      userRole: filters.userRole,
    })

    if (requestId !== listRequestId) {
      return
    }

    records.value = page.records ?? []
    pagination.total = page.total ?? 0

    if (!records.value.length && pagination.current > 1 && pagination.total > 0) {
      pagination.current = Math.max(1, Math.ceil(pagination.total / pagination.pageSize))
      await loadUsers()
    }
  } catch (error) {
    if (requestId !== listRequestId) {
      return
    }

    if (isForbiddenResponse(error)) {
      await router.replace('/403')
      return
    }

    records.value = []
    pagination.total = 0
    loadError.value = getErrorMessage(error, '用户列表加载失败')
  } finally {
    if (requestId === listRequestId) {
      loading.value = false
    }
  }
}

function handleSearch() {
  pagination.current = 1
  void loadUsers()
}

function handleReset() {
  filters.id = ''
  filters.userAccount = ''
  filters.userName = ''
  filters.userRole = undefined
  pagination.current = 1
  sortField.value = 'createTime'
  sortOrder.value = 'descend'
  void loadUsers()
}

function handlePageChange(page: number, pageSize: number) {
  if (pageSize !== pagination.pageSize) {
    pagination.pageSize = pageSize
    pagination.current = 1
  } else {
    pagination.current = page
  }

  void loadUsers()
}

const handleTableChange: TableProps<UserRecord>['onChange'] = (_page, _filters, sorter) => {
  const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter
  const field = activeSorter?.field

  if ((field === 'id' || field === 'createTime') && activeSorter.order) {
    sortField.value = field
    sortOrder.value = activeSorter.order
  } else {
    sortField.value = 'createTime'
    sortOrder.value = 'descend'
  }

  pagination.current = 1
  void loadUsers()
}

function openCreateEditor() {
  editorMode.value = 'create'
  editingUser.value = null
  editorOpen.value = true
}

function openEditEditor(user: UserRecord) {
  editorMode.value = 'edit'
  editingUser.value = user
  editorOpen.value = true
}

async function handleSaveUser(values: UserEditorValues) {
  if (savingUser.value) {
    return
  }

  savingUser.value = true

  try {
    if (editorMode.value === 'create') {
      const result = await createUser({
        userAccount: values.userAccount,
        userName: values.userName || undefined,
        userAvatar: values.userAvatar || undefined,
        userProfile: values.userProfile || undefined,
        userRole: values.userRole,
      })

      editorOpen.value = false
      createdCredential.value = {
        userId: result.userId,
        userAccount: values.userAccount,
        initialPassword: result.initialPassword,
      }
      message.success('用户已创建，请立即保存初始密码')
      pagination.current = 1
      await loadUsers()
      return
    } else {
      const id = editingUser.value?.id

      if (!id) {
        throw new Error('缺少要编辑的用户 ID')
      }

      const updated = await editUser({
        id,
        userName: values.userName,
        userAvatar: values.userAvatar,
        userProfile: values.userProfile,
        userRole: editorLocksRole.value
          ? (editingUser.value?.userRole ?? values.userRole)
          : values.userRole,
      })

      if (!updated) {
        throw new Error('用户信息未更新')
      }

      message.success('用户信息已更新')

      if (id === currentUser.value?.id) {
        try {
          await loginUserStore.ensureSession(true)
        } catch {
          message.warning('用户信息已更新，但当前会话信息刷新失败，请稍后重新加载页面')
        }
      }
    }

    editorOpen.value = false
    await loadUsers()
  } catch (error) {
    message.error(getErrorMessage(error, '保存用户失败'))
  } finally {
    savingUser.value = false
  }
}

function closeCreatedCredential() {
  createdCredential.value = null
}

async function handleDeleteUser(user: UserRecord) {
  if (!user.id || isCurrentUser(user)) {
    return
  }

  deletingId.value = user.id

  try {
    const removed = await removeUser(user.id)

    if (!removed) {
      throw new Error('用户未被删除')
    }

    message.success(`已删除用户 ${getUserDisplayName(user)}`)

    if (records.value.length === 1 && pagination.current > 1) {
      pagination.current -= 1
    }

    await loadUsers()
  } catch (error) {
    message.error(getErrorMessage(error, '删除用户失败'))
  } finally {
    deletingId.value = undefined
  }
}

onMounted(() => {
  void loadUsers()
})
</script>

<template>
  <section class="user-manage">
    <AdminPageHeader
      eyebrow="ADMIN / USER DIRECTORY"
      title="用户与权限"
      description="查找账号、调整角色并维护可访问工作区的身份。"
    >
      <template #actions>
        <span>{{ pageSummary }}</span>
        <a-button type="primary" size="large" @click="openCreateEditor">创建用户</a-button>
      </template>
    </AdminPageHeader>

    <form class="user-command" @submit.prevent="handleSearch">
      <AdminSectionHeading eyebrow="FILTER / DIRECTORY" title="筛选用户" />

      <div class="user-command__fields">
        <label>
          <span>用户 ID</span>
          <a-input
            :value="filters.id"
            inputmode="numeric"
            :maxlength="19"
            placeholder="精确 ID"
            @update:value="filters.id = $event.replace(/\D/g, '')"
          />
        </label>

        <label>
          <span>账号</span>
          <a-input v-model:value="filters.userAccount" allow-clear placeholder="按账号搜索" />
        </label>

        <label>
          <span>昵称</span>
          <a-input v-model:value="filters.userName" allow-clear placeholder="按昵称搜索" />
        </label>

        <label>
          <span>角色</span>
          <a-select
            v-model:value="filters.userRole"
            allow-clear
            placeholder="全部角色"
            :options="userRoleOptions"
          />
        </label>

        <div class="user-command__actions">
          <a-button html-type="button" @click="handleReset">重置</a-button>
          <a-button type="primary" html-type="submit" :loading="loading">查询</a-button>
        </div>
      </div>
    </form>

    <section class="user-directory" aria-labelledby="user-directory-title">
      <AdminSectionHeading
        class="user-directory__header"
        eyebrow="RESULT / CURRENT BRANCH"
        title="身份记录"
        title-id="user-directory-title"
        :description="pageSummary"
      />

      <a-alert
        v-if="loadError"
        class="user-directory__error"
        type="error"
        show-icon
        :message="loadError"
      >
        <template #action>
          <a-button size="small" @click="loadUsers">重新加载</a-button>
        </template>
      </a-alert>

      <a-table
        class="user-directory__table"
        :columns="columns"
        :data-source="records"
        :loading="loading"
        :pagination="false"
        :row-key="rowKey"
        :scroll="{ x: 980 }"
        :locale="{ emptyText: loadError ? '加载失败，请重试' : '没有符合条件的用户' }"
        @change="handleTableChange"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'identity'">
            <UserIdentity :user="record" :current="isCurrentUser(record)" />
          </template>

          <template v-else-if="column.key === 'id'">
            <code class="user-id">#{{ record.id ?? '-' }}</code>
          </template>

          <template v-else-if="column.key === 'userRole'">
            <UserRoleBadge :role="record.userRole" />
          </template>

          <template v-else-if="column.key === 'userProfile'">
            <span class="user-profile">{{ record.userProfile || '未填写简介' }}</span>
          </template>

          <template v-else-if="column.key === 'createTime'">
            <span class="user-date">{{ formatUserDate(record.createTime) }}</span>
          </template>

          <template v-else-if="column.key === 'actions'">
            <div class="user-actions">
              <a-button type="link" size="small" @click="openEditEditor(record)">编辑</a-button>
              <a-popconfirm
                :disabled="isCurrentUser(record)"
                :title="`删除 ${getUserDisplayName(record)}？`"
                description="删除后无法恢复。"
                ok-text="确认删除"
                cancel-text="取消"
                :ok-button-props="{ danger: true, loading: deletingId === record.id }"
                @confirm="handleDeleteUser(record)"
              >
                <a-button
                  type="link"
                  danger
                  size="small"
                  :disabled="isCurrentUser(record)"
                  :aria-label="
                    isCurrentUser(record)
                      ? '不能删除当前账号'
                      : `删除 ${getUserDisplayName(record)}`
                  "
                >
                  删除
                </a-button>
              </a-popconfirm>
            </div>
          </template>
        </template>
      </a-table>

      <div class="user-directory__mobile">
        <template v-if="loading">
          <div v-for="index in 3" :key="index" class="user-card user-card--skeleton">
            <a-skeleton active :paragraph="{ rows: 2 }" />
          </div>
        </template>

        <a-empty
          v-else-if="!records.length"
          :description="loadError ? '加载失败，请重试' : '没有符合条件的用户'"
        >
          <a-button v-if="!loadError" type="primary" @click="openCreateEditor"
            >创建第一个用户</a-button
          >
        </a-empty>

        <UserDirectoryCard
          v-for="record in records"
          v-else
          :key="record.id"
          :user="record"
          :current="isCurrentUser(record)"
          :deleting="deletingId === record.id"
          @edit="openEditEditor"
          @delete="handleDeleteUser"
        />
      </div>

      <div v-if="pagination.total > 0" class="user-directory__pagination">
        <a-pagination
          :current="pagination.current"
          :page-size="pagination.pageSize"
          :total="pagination.total"
          :show-total="showTotal"
          :page-size-options="['10', '20', '50']"
          show-size-changer
          @change="handlePageChange"
        />
      </div>
    </section>

    <UserEditorModal
      v-model:open="editorOpen"
      :mode="editorMode"
      :user="editingUser"
      :confirm-loading="savingUser"
      :lock-role="editorLocksRole"
      @submit="handleSaveUser"
    />

    <InitialPasswordModal
      :open="!!createdCredential"
      :credential="createdCredential"
      @close="closeCreatedCredential"
    />
  </section>
</template>

<style scoped>
.user-manage {
  display: grid;
  gap: 0;
  width: min(100%, 1320px);
  margin: 0 auto;
  animation: manage-page-in 460ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.user-command {
  padding: 20px 0 24px;
  background: transparent;
  border-bottom: 1px solid var(--ac-line);
}

.user-command__fields {
  display: grid;
  grid-template-columns: minmax(120px, 0.7fr) repeat(3, minmax(150px, 1fr)) auto;
  gap: 14px;
  align-items: end;
  margin-top: 16px;
}

.user-command__fields label {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.user-command__fields label > span {
  color: var(--ac-muted);
  font-size: 12px;
  font-weight: 700;
}

.user-command__fields :deep(.ant-input),
.user-command__fields :deep(.ant-input-number),
.user-command__fields :deep(.ant-select-selector) {
  width: 100%;
  min-height: 42px;
  border-radius: 8px;
}

.user-command__fields :deep(.ant-select-selector) {
  align-items: center;
}

.user-command__actions {
  display: flex;
  gap: 8px;
}

.user-command__actions .ant-btn {
  height: 42px;
  padding-inline: 18px;
  font-weight: 650;
  border-radius: 8px;
}

.user-directory {
  margin-top: 24px;
  overflow: hidden;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.user-directory__header {
  padding: 20px 20px 18px;
}

.user-directory__error {
  margin: 0 20px 18px;
}

.user-directory__table :deep(.ant-table) {
  color: var(--ac-ink);
  background: transparent;
}

.user-directory__table :deep(.ant-table-thead > tr > th) {
  color: var(--ac-muted);
  font-size: 11px;
  font-weight: 750;
  letter-spacing: 0.05em;
  background: #f3f6fa;
  border-bottom-color: var(--ac-line);
}

.user-directory__table :deep(.ant-table-tbody > tr > td) {
  border-bottom-color: #eaf0f6;
}

.user-directory__table :deep(.ant-table-tbody > tr:hover > td) {
  background: #f7fbff;
}

.user-directory__table :deep(.ant-table-content) {
  scrollbar-color: #b9c8da transparent;
  scrollbar-width: thin;
}

.user-id,
.user-date {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 10px;
}

.user-profile {
  color: #42536a;
  font-size: 13px;
}

.user-actions {
  display: flex;
  justify-content: flex-end;
}

.user-actions .ant-btn {
  padding-inline: 7px;
}

.user-directory__mobile {
  display: none;
}

.user-directory__pagination {
  display: flex;
  justify-content: flex-end;
  padding: 18px 20px;
  border-top: 1px solid var(--ac-line);
}

@keyframes manage-page-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

@media (max-width: 1100px) {
  .user-command__fields {
    grid-template-columns: repeat(4, minmax(130px, 1fr));
  }

  .user-command__actions {
    grid-column: 1 / -1;
    justify-content: flex-end;
  }
}

@media (max-width: 820px) {
  .user-directory {
    overflow: visible;
    background: transparent;
    border: 0;
    border-radius: 0;
  }

  .user-directory__header {
    padding: 0 0 15px;
  }

  .user-command__fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .user-directory__table {
    display: none;
  }

  .user-directory__mobile {
    display: grid;
    gap: 12px;
    padding: 0 0 18px;
  }

  .user-card--skeleton {
    padding: 16px;
    background: var(--ac-white);
    border: 1px solid var(--ac-line);
    border-radius: 8px;
  }

  .user-directory__pagination {
    justify-content: center;
    overflow-x: auto;
  }

  .user-directory__pagination :deep(.ant-pagination-total-text),
  .user-directory__pagination :deep(.ant-pagination-options) {
    display: none;
  }
}

@media (max-width: 560px) {
  .user-command__fields {
    grid-template-columns: 1fr;
  }

  .user-command__actions {
    grid-column: auto;
  }

  .user-command__actions .ant-btn {
    flex: 1;
  }

  .user-directory__header {
    padding: 18px 16px 15px;
  }

  .user-directory__error {
    margin-inline: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .user-manage {
    animation: none;
  }
}
</style>
