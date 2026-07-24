<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import axios from 'axios'
import { storeToRefs } from 'pinia'
import { message } from 'ant-design-vue'
import type { TableColumnsType, TableProps } from 'ant-design-vue'
import { useRouter } from 'vue-router'

import InitialPasswordModal from '@/components/user/InitialPasswordModal.vue'
import type { CreatedUserCredential } from '@/components/user/InitialPasswordModal.vue'
import UserEditorModal from '@/components/user/UserEditorModal.vue'
import { createUser, editUser, queryUsers, removeUser } from '@/services/user'
import { useLoginUserStore } from '@/stores/loginUser'
import { ApiError, getErrorMessage } from '@/utils/api'
import {
  formatUserDate,
  getSafeAvatarUrl,
  getUserDisplayName,
  getUserInitial,
  getUserRoleLabel,
  userRoleOptions,
} from '@/utils/user'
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
    <header class="user-manage__header">
      <div class="user-manage__heading">
        <p>ADMIN / USER DIRECTORY</p>
        <h1>用户与权限</h1>
        <span>查找账号、调整角色并维护可访问工作区的身份。</span>
      </div>

      <div class="user-manage__header-actions">
        <span>{{ pageSummary }}</span>
        <a-button type="primary" size="large" @click="openCreateEditor">创建用户</a-button>
      </div>
    </header>

    <form class="user-command" @submit.prevent="handleSearch">
      <div class="user-command__header">
        <div>
          <p>FILTER / DIRECTORY</p>
          <h2>筛选用户</h2>
        </div>
      </div>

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
      <div class="user-directory__header">
        <div>
          <p>RESULT / CURRENT BRANCH</p>
          <h2 id="user-directory-title">身份记录</h2>
        </div>
        <span>{{ pageSummary }}</span>
      </div>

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
            <div class="user-identity">
              <a-avatar
                class="user-identity__avatar"
                :size="40"
                :src="getSafeAvatarUrl(record.userAvatar)"
              >
                {{ getUserInitial(record) }}
              </a-avatar>
              <div>
                <strong>
                  {{ getUserDisplayName(record) }}
                  <span v-if="isCurrentUser(record)">当前账号</span>
                </strong>
                <small>@{{ record.userAccount || '-' }}</small>
              </div>
            </div>
          </template>

          <template v-else-if="column.key === 'id'">
            <code class="user-id">#{{ record.id ?? '-' }}</code>
          </template>

          <template v-else-if="column.key === 'userRole'">
            <span class="role-tag" :class="`role-tag--${record.userRole || 'unknown'}`">
              {{ getUserRoleLabel(record.userRole) }}
            </span>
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

        <article v-for="record in records" v-else :key="record.id" class="user-card">
          <div class="user-card__top">
            <div class="user-identity">
              <a-avatar
                class="user-identity__avatar"
                :size="44"
                :src="getSafeAvatarUrl(record.userAvatar)"
              >
                {{ getUserInitial(record) }}
              </a-avatar>
              <div>
                <strong>{{ getUserDisplayName(record) }}</strong>
                <small>@{{ record.userAccount || '-' }}</small>
              </div>
            </div>
            <span class="role-tag" :class="`role-tag--${record.userRole || 'unknown'}`">
              {{ getUserRoleLabel(record.userRole) }}
            </span>
          </div>

          <p class="user-card__profile">{{ record.userProfile || '未填写简介' }}</p>

          <dl>
            <div>
              <dt>ID</dt>
              <dd>#{{ record.id ?? '-' }}</dd>
            </div>
            <div>
              <dt>创建时间</dt>
              <dd>{{ formatUserDate(record.createTime) }}</dd>
            </div>
          </dl>

          <div class="user-card__actions">
            <span v-if="isCurrentUser(record)">当前账号受保护</span>
            <div>
              <a-button size="small" @click="openEditEditor(record)">编辑</a-button>
              <a-popconfirm
                :disabled="isCurrentUser(record)"
                :title="`删除 ${getUserDisplayName(record)}？`"
                description="删除后无法恢复。"
                ok-text="确认删除"
                cancel-text="取消"
                :ok-button-props="{ danger: true, loading: deletingId === record.id }"
                @confirm="handleDeleteUser(record)"
              >
                <a-button size="small" danger :disabled="isCurrentUser(record)">删除</a-button>
              </a-popconfirm>
            </div>
          </div>
        </article>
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
  gap: 24px;
  animation: manage-page-in 460ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.user-manage__hero {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr) auto;
  gap: clamp(22px, 3vw, 42px);
  align-items: center;
  min-height: 190px;
  padding: clamp(28px, 4vw, 48px);
  color: var(--ac-white);
  background:
    radial-gradient(circle at 78% 15%, rgb(8 207 169 / 18%), transparent 15rem),
    linear-gradient(125deg, #0c2d59, #1058b7 72%, #087e91 130%);
  border-radius: 8px;
  box-shadow: 0 18px 48px rgb(16 54 102 / 18%);
}

.permission-rail {
  display: grid;
  grid-template-rows: auto 42px auto auto;
  justify-items: center;
}

.permission-rail span {
  width: 13px;
  height: 13px;
  background: var(--ac-cyan);
  border: 3px solid #c7fff5;
  border-radius: 50%;
  box-shadow: 0 0 0 6px rgb(8 207 169 / 12%);
}

.permission-rail i {
  width: 1px;
  background: linear-gradient(var(--ac-cyan), rgb(255 255 255 / 32%));
}

.permission-rail span:nth-of-type(2) {
  background: #4d7fb9;
  border-color: #b7cce4;
  box-shadow: none;
}

.permission-rail code {
  margin-top: 14px;
  color: rgb(255 255 255 / 52%);
  font-family: var(--ac-font-code);
  font-size: 9px;
  letter-spacing: 0.08em;
  writing-mode: vertical-rl;
}

.user-manage__heading p,
.user-command__header p,
.user-directory__header p {
  margin: 0 0 8px;
  font-family: var(--ac-font-code);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.user-manage__heading p {
  color: #8af4df;
}

.user-manage__heading h1 {
  margin: 0;
  font-family: var(--ac-font-display);
  font-size: 54px;
  font-weight: 650;
  line-height: 1;
  letter-spacing: 0;
}

.user-manage__heading > span {
  display: block;
  max-width: 44em;
  margin-top: 16px;
  color: rgb(255 255 255 / 68%);
  font-size: 14px;
  line-height: 1.7;
}

.user-manage__session {
  display: grid;
  min-width: 210px;
  padding: 18px 20px;
  background: rgb(255 255 255 / 9%);
  border: 1px solid rgb(255 255 255 / 15%);
  border-radius: 8px;
  backdrop-filter: blur(8px);
}

.user-manage__session small {
  color: #8af4df;
  font-family: var(--ac-font-code);
  font-size: 9px;
  letter-spacing: 0.12em;
}

.user-manage__session strong {
  margin: 8px 0 2px;
  overflow: hidden;
  font-size: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-manage__session span {
  color: rgb(255 255 255 / 60%);
  font-family: var(--ac-font-code);
  font-size: 10px;
}

.user-command,
.user-directory {
  padding: clamp(22px, 3vw, 32px);
  background: var(--ac-white);
  border: 1px solid rgb(16 35 63 / 8%);
  border-radius: 8px;
  box-shadow: 0 12px 36px rgb(16 35 63 / 6%);
}

.user-command__header,
.user-directory__header {
  display: flex;
  gap: 20px;
  align-items: center;
  justify-content: space-between;
}

.user-command__header p,
.user-directory__header p {
  color: var(--ac-blue);
}

.user-command__header h2,
.user-directory__header h2 {
  margin: 0;
  font-family: var(--ac-font-display);
  font-size: 24px;
  letter-spacing: 0;
}

.user-command__header .ant-btn {
  min-width: 112px;
  font-weight: 700;
  border-radius: 8px;
}

.user-command__fields {
  display: grid;
  grid-template-columns: minmax(120px, 0.7fr) repeat(3, minmax(150px, 1fr)) auto;
  gap: 14px;
  align-items: end;
  margin-top: 24px;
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

.user-directory__header {
  margin-bottom: 22px;
}

.user-directory__header > span {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 11px;
}

.user-directory__error {
  margin-bottom: 18px;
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
  background: #f4f8fc;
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

.user-identity {
  display: flex;
  gap: 11px;
  align-items: center;
  min-width: 0;
}

.user-identity__avatar {
  flex: 0 0 auto;
  color: var(--ac-white);
  font-family: var(--ac-font-display);
  font-weight: 700;
  background: linear-gradient(145deg, var(--ac-blue), var(--ac-cyan));
}

.user-identity > div {
  display: grid;
  min-width: 0;
}

.user-identity strong {
  display: flex;
  gap: 7px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-identity strong span {
  padding: 2px 6px;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 8px;
  background: rgb(18 107 238 / 9%);
  border-radius: 999px;
}

.user-identity small {
  margin-top: 3px;
  overflow: hidden;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-id,
.user-date {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 10px;
}

.role-tag {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  padding: 0 9px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 999px;
}

.role-tag--admin {
  color: #075d50;
  background: rgb(8 207 169 / 14%);
  border: 1px solid rgb(8 181 151 / 20%);
}

.role-tag--user {
  color: #175bad;
  background: rgb(18 107 238 / 10%);
  border: 1px solid rgb(18 107 238 / 16%);
}

.role-tag--unknown {
  color: var(--ac-muted);
  background: #edf2f7;
  border: 1px solid var(--ac-line);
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
  margin-top: 24px;
  padding-top: 22px;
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
  .user-manage__hero {
    grid-template-columns: 56px 1fr;
  }

  .user-manage__session {
    grid-column: 2;
    min-width: 0;
  }

  .permission-rail {
    grid-row: 1 / span 2;
  }

  .user-command__fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .user-manage {
    gap: 16px;
  }

  .user-manage__hero {
    grid-template-columns: 1fr;
    padding: 28px 24px;
    border-radius: 8px;
  }

  .permission-rail {
    grid-row: auto;
    grid-template-rows: auto;
    grid-template-columns: auto 48px auto 1fr;
    justify-content: start;
    align-items: center;
  }

  .permission-rail i {
    width: 48px;
    height: 1px;
  }

  .permission-rail code {
    margin: 0 0 0 12px;
    writing-mode: initial;
  }

  .user-manage__heading h1 {
    font-size: 40px;
  }

  .user-manage__session {
    grid-column: auto;
  }

  .user-command,
  .user-directory {
    padding: 20px 16px;
    border-radius: 8px;
  }

  .user-directory__table {
    display: none;
  }

  .user-directory__mobile {
    display: grid;
    gap: 12px;
  }

  .user-card {
    padding: 16px;
    background: #f9fbfe;
    border: 1px solid var(--ac-line);
    border-radius: 8px;
  }

  .user-card__top {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    justify-content: space-between;
  }

  .user-card__profile {
    margin: 15px 0;
    color: #42536a;
    font-size: 13px;
    line-height: 1.65;
  }

  .user-card dl {
    display: grid;
    grid-template-columns: 0.7fr 1.3fr;
    gap: 12px;
    margin: 0;
    padding: 13px 0;
    border-top: 1px solid var(--ac-line);
    border-bottom: 1px solid var(--ac-line);
  }

  .user-card dl div {
    min-width: 0;
  }

  .user-card dt {
    color: var(--ac-muted);
    font-size: 10px;
  }

  .user-card dd {
    margin: 4px 0 0;
    overflow: hidden;
    font-family: var(--ac-font-code);
    font-size: 10px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .user-card__actions {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin-top: 14px;
  }

  .user-card__actions > span {
    color: var(--ac-muted);
    font-size: 10px;
  }

  .user-card__actions > div {
    display: flex;
    gap: 8px;
    margin-left: auto;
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
  .user-command__header,
  .user-directory__header {
    align-items: flex-start;
  }

  .user-command__header {
    flex-direction: column;
  }

  .user-command__header .ant-btn {
    width: 100%;
  }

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
    gap: 8px;
  }

  .user-directory__header > span {
    max-width: 12em;
    text-align: right;
  }
}

@media (prefers-reduced-motion: reduce) {
  .user-manage {
    animation: none;
  }
}

/* Compact directory layout: keep the table in the first working viewport. */
.user-manage {
  gap: 0;
  width: min(100%, 1320px);
  margin: 0 auto;
}

.user-manage__header {
  display: flex;
  gap: 32px;
  align-items: end;
  justify-content: space-between;
  padding: 4px 0 24px;
  border-bottom: 1px solid var(--ac-line);
}

.user-manage__heading p {
  margin: 0 0 8px;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.user-manage__heading h1 {
  color: var(--ac-ink);
  font-size: 38px;
  line-height: 1.08;
}

.user-manage__heading > span {
  max-width: none;
  margin-top: 8px;
  color: var(--ac-muted);
  font-size: 14px;
  line-height: 1.6;
}

.user-manage__header-actions {
  display: flex;
  gap: 18px;
  align-items: center;
  flex: 0 0 auto;
}

.user-manage__header-actions > span {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 10px;
}

.user-manage__header-actions .ant-btn {
  min-width: 112px;
  height: 42px;
  font-weight: 700;
  border-radius: 8px;
}

.user-command {
  padding: 20px 0 24px;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--ac-line);
  border-radius: 0;
  box-shadow: none;
}

.user-command__header h2 {
  font-size: 19px;
}

.user-command__header p {
  margin-bottom: 5px;
}

.user-command__fields {
  margin-top: 16px;
}

.user-directory {
  margin-top: 24px;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--ac-line);
  box-shadow: none;
}

.user-directory__header {
  margin-bottom: 18px;
  padding: 20px 20px 0;
}

.user-directory__header h2 {
  font-size: 21px;
}

.user-directory__error {
  margin: 0 20px 18px;
}

.user-directory__table :deep(.ant-table-thead > tr > th) {
  background: #f3f6fa;
}

.user-directory__pagination {
  margin-top: 0;
  padding: 18px 20px;
}

@media (max-width: 820px) {
  .user-manage__header {
    align-items: stretch;
    flex-direction: column;
    gap: 18px;
  }

  .user-manage__header-actions {
    justify-content: space-between;
  }

  .user-command {
    padding: 20px 0 24px;
  }

  .user-directory {
    padding: 0;
  }

  .user-directory__mobile {
    padding: 0 16px 18px;
  }
}

@media (max-width: 560px) {
  .user-manage__heading h1 {
    font-size: 32px;
  }

  .user-manage__header-actions {
    align-items: stretch;
    flex-direction: column-reverse;
    gap: 10px;
  }

  .user-manage__header-actions .ant-btn {
    width: 100%;
  }

  .user-manage__header-actions > span {
    text-align: left;
  }

  .user-directory__header {
    padding: 18px 16px 0;
  }

  .user-directory__error {
    margin-inline: 16px;
  }
}
</style>
