<script setup lang="ts">
import AppCover from '@/components/app/AppCover.vue'
import AppStatusBadge from '@/components/app/AppStatusBadge.vue'
import {
  FEATURED_APPLICATION_PRIORITY,
  getApplicationCodeGenTypeLabel,
  getApplicationName,
  getDeploymentStatusLabel,
  getGenerationStatusLabel,
} from '@/utils/app'
import type { ApplicationRecord } from '@/utils/app'

defineProps<{
  app: ApplicationRecord
  featuring?: boolean
  deleting?: boolean
}>()

const emit = defineEmits<{
  view: [app: ApplicationRecord]
  edit: [app: ApplicationRecord]
  feature: [app: ApplicationRecord]
  delete: [app: ApplicationRecord]
}>()
</script>

<template>
  <article class="admin-app-card">
    <div class="admin-app-card__top">
      <div class="admin-app-card__cover">
        <AppCover :name="getApplicationName(app)" :cover="app.cover" />
      </div>
      <div class="admin-app-card__identity">
        <small>APP / {{ app.id }}</small>
        <strong>{{ getApplicationName(app) }}</strong>
        <span>所有者 #{{ app.userId || '-' }}</span>
      </div>
      <AppStatusBadge
        v-if="app.priority === FEATURED_APPLICATION_PRIORITY"
        label="精选"
        tone="warning"
      />
    </div>

    <dl>
      <div>
        <dt>类型</dt>
        <dd>{{ getApplicationCodeGenTypeLabel(app.codeGenType) }}</dd>
      </div>
      <div>
        <dt>优先级</dt>
        <dd>{{ app.priority ?? 0 }}</dd>
      </div>
      <div>
        <dt>生成状态</dt>
        <dd>{{ getGenerationStatusLabel(app) }}</dd>
      </div>
      <div>
        <dt>部署状态</dt>
        <dd>{{ getDeploymentStatusLabel(app) }}</dd>
      </div>
    </dl>

    <div class="admin-app-card__actions">
      <a-button size="small" @click="emit('view', app)">详情</a-button>
      <a-button size="small" @click="emit('edit', app)">编辑</a-button>
      <a-button
        size="small"
        :loading="featuring"
        :disabled="app.priority === FEATURED_APPLICATION_PRIORITY || featuring"
        @click="emit('feature', app)"
      >
        精选
      </a-button>
      <a-popconfirm
        :title="`删除 ${getApplicationName(app)}？`"
        description="删除后无法恢复。"
        ok-text="确认删除"
        cancel-text="取消"
        :ok-button-props="{ danger: true, loading: deleting }"
        @confirm="emit('delete', app)"
      >
        <a-button size="small" danger :disabled="deleting">删除</a-button>
      </a-popconfirm>
    </div>
  </article>
</template>

<style scoped>
.admin-app-card {
  padding: 15px;
  background: #f9fbfe;
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.admin-app-card__top {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: start;
}

.admin-app-card__cover {
  overflow: hidden;
  border: 1px solid var(--ac-line);
  border-radius: 6px;
}

.admin-app-card__identity {
  display: grid;
  min-width: 0;
}

.admin-app-card__identity small,
.admin-app-card__identity span {
  overflow: hidden;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 8px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-app-card__identity strong {
  margin: 4px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-app-card dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 15px 0 0;
  padding: 13px 0;
  border-top: 1px solid var(--ac-line);
  border-bottom: 1px solid var(--ac-line);
}

.admin-app-card dt {
  color: var(--ac-muted);
  font-size: 9px;
}

.admin-app-card dd {
  margin: 3px 0 0;
  font-family: var(--ac-font-code);
  font-size: 9px;
}

.admin-app-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 13px;
}

.admin-app-card__actions :deep(.ant-btn) {
  min-height: 44px;
}

@media (max-width: 560px) {
  .admin-app-card__top {
    grid-template-columns: 62px minmax(0, 1fr);
  }

  .admin-app-card__top > :last-child {
    grid-column: 2;
    width: fit-content;
  }

  .admin-app-card__actions > :deep(*) {
    flex: 1 1 auto;
  }
}
</style>
