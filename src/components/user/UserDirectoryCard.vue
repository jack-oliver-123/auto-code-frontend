<script setup lang="ts">
import UserIdentity from '@/components/user/UserIdentity.vue'
import UserRoleBadge from '@/components/user/UserRoleBadge.vue'
import { formatUserDate, getUserDisplayName } from '@/utils/user'
import type { UserRecord } from '@/utils/user'

defineProps<{
  user: UserRecord
  current?: boolean
  deleting?: boolean
}>()

const emit = defineEmits<{
  edit: [user: UserRecord]
  delete: [user: UserRecord]
}>()
</script>

<template>
  <article class="user-directory-card">
    <div class="user-directory-card__top">
      <UserIdentity :user="user" :current="current" :size="44" />
      <UserRoleBadge :role="user.userRole" />
    </div>

    <p class="user-directory-card__profile">{{ user.userProfile || '未填写简介' }}</p>

    <dl>
      <div>
        <dt>ID</dt>
        <dd>#{{ user.id ?? '-' }}</dd>
      </div>
      <div>
        <dt>创建时间</dt>
        <dd>{{ formatUserDate(user.createTime) }}</dd>
      </div>
    </dl>

    <div class="user-directory-card__actions">
      <span v-if="current">当前账号受保护</span>
      <div>
        <a-button size="small" @click="emit('edit', user)">编辑</a-button>
        <a-popconfirm
          :disabled="current"
          :title="`删除 ${getUserDisplayName(user)}？`"
          description="删除后无法恢复。"
          ok-text="确认删除"
          cancel-text="取消"
          :ok-button-props="{ danger: true, loading: deleting }"
          @confirm="emit('delete', user)"
        >
          <a-button size="small" danger :disabled="current || deleting">删除</a-button>
        </a-popconfirm>
      </div>
    </div>
  </article>
</template>

<style scoped>
.user-directory-card {
  padding: 16px;
  background: #f9fbfe;
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.user-directory-card__top {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
}

.user-directory-card__profile {
  margin: 15px 0;
  color: #42536a;
  font-size: 13px;
  line-height: 1.65;
}

.user-directory-card dl {
  display: grid;
  grid-template-columns: 0.7fr 1.3fr;
  gap: 12px;
  margin: 0;
  padding: 13px 0;
  border-top: 1px solid var(--ac-line);
  border-bottom: 1px solid var(--ac-line);
}

.user-directory-card dt {
  color: var(--ac-muted);
  font-size: 10px;
}

.user-directory-card dd {
  margin: 3px 0 0;
  overflow: hidden;
  font-family: var(--ac-font-code);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-directory-card__actions {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
}

.user-directory-card__actions > span {
  color: var(--ac-muted);
  font-size: 10px;
}

.user-directory-card__actions > div {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.user-directory-card__actions :deep(.ant-btn) {
  min-height: 44px;
}
</style>
