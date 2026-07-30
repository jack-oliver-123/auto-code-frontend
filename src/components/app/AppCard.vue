<script setup lang="ts">
import { computed } from 'vue'

import AppCover from '@/components/app/AppCover.vue'
import AppLifecycleBadges from '@/components/app/AppLifecycleBadges.vue'
import AppStatusBadge from '@/components/app/AppStatusBadge.vue'
import {
  FEATURED_APPLICATION_PRIORITY,
  formatApplicationDate,
  getApplicationName,
} from '@/utils/app'
import { getSafeAvatarUrl, getUserDisplayName, getUserInitial } from '@/utils/user'
import type { ApplicationCreator, ApplicationRecord } from '@/utils/app'

const props = withDefaults(
  defineProps<{
    app: ApplicationRecord
    owner?: boolean
    creator?: ApplicationCreator
    deleting?: boolean
  }>(),
  { owner: false, deleting: false },
)

const emit = defineEmits<{
  open: [app: ApplicationRecord]
  edit: [app: ApplicationRecord]
  delete: [app: ApplicationRecord]
}>()

const appName = computed(() => getApplicationName(props.app))
const appCreator = computed<ApplicationCreator>(() => ({
  userAccount: props.app.userAccount?.trim() || props.creator?.userAccount?.trim(),
  userName: props.app.userName?.trim() || props.creator?.userName?.trim(),
}))
const creatorName = computed(() => getUserDisplayName(appCreator.value))
const creatorInitial = computed(() => getUserInitial(appCreator.value))
const creatorAvatar = computed(
  () => getSafeAvatarUrl(props.app.userAvatar) || getSafeAvatarUrl(props.creator?.userAvatar),
)
</script>

<template>
  <article class="app-card">
    <button
      class="app-card__cover"
      type="button"
      :aria-label="`打开${appName}`"
      @click="emit('open', app)"
    >
      <AppCover :name="appName" :cover="app.cover" />
    </button>

    <div class="app-card__body">
      <div class="app-card__heading">
        <a-avatar
          class="app-card__avatar"
          :size="40"
          :src="creatorAvatar"
          :alt="`${creatorName}的头像`"
        >
          {{ creatorInitial }}
        </a-avatar>

        <div class="app-card__identity">
          <div class="app-card__title-row">
            <button type="button" :title="appName" @click="emit('open', app)">
              {{ appName }}
            </button>
            <AppStatusBadge
              v-if="app.priority === FEATURED_APPLICATION_PRIORITY"
              label="精选"
              tone="warning"
            />
          </div>
          <span :title="creatorName">{{ creatorName }}</span>
        </div>
      </div>

      <AppLifecycleBadges class="app-card__status" :app="app" />

      <div class="app-card__footer">
        <span>{{ formatApplicationDate(app.updateTime || app.createTime) }}</span>
        <div class="app-card__actions">
          <a-button type="link" size="small" @click="emit('open', app)">查看</a-button>
          <a-button v-if="owner" type="link" size="small" @click="emit('edit', app)">编辑</a-button>
          <a-popconfirm
            v-if="owner"
            :title="`删除 ${appName}？`"
            description="删除后无法恢复。"
            ok-text="确认删除"
            cancel-text="取消"
            :ok-button-props="{ danger: true, loading: deleting }"
            @confirm="emit('delete', app)"
          >
            <a-button type="link" size="small" danger :disabled="deleting">删除</a-button>
          </a-popconfirm>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.app-card {
  min-width: 0;
}

.app-card__cover {
  display: block;
  width: 100%;
  overflow: hidden;
  padding: 0;
  text-align: inherit;
  background: transparent;
  border: 1px solid #d6e1eb;
  border-radius: 8px;
  box-shadow: 0 12px 34px rgb(25 61 98 / 7%);
  cursor: pointer;
  transition:
    border-color 200ms ease,
    box-shadow 220ms ease,
    transform 220ms ease;
}

.app-card:hover .app-card__cover {
  border-color: rgb(18 107 238 / 34%);
  box-shadow: 0 24px 52px rgb(25 61 98 / 14%);
  transform: translateY(-4px);
}

.app-card__cover:focus-visible,
.app-card__heading button:focus-visible {
  outline: 3px solid rgb(18 107 238 / 28%);
  outline-offset: 3px;
}

.app-card__body {
  padding: 16px 3px 0;
}

.app-card__heading {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  gap: 11px;
  align-items: center;
  min-height: 40px;
}

.app-card__avatar {
  color: #f7fbff;
  font-family: var(--ac-font-display);
  font-size: 15px;
  font-weight: 700;
  background: #12304f;
  border: 1px solid rgb(18 107 238 / 18%);
  box-shadow: 0 5px 14px rgb(25 61 98 / 12%);
}

.app-card__identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.app-card__title-row {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.app-card__title-row button {
  min-width: 0;
  flex: 1 1 auto;
  padding: 0;
  overflow: hidden;
  color: var(--ac-ink);
  font-family: var(--ac-font-display);
  font-size: 17px;
  font-weight: 650;
  line-height: 1.3;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color 160ms ease;
}

.app-card__title-row button:hover {
  color: var(--ac-blue-deep);
}

.app-card__identity > span {
  overflow: hidden;
  color: var(--ac-muted);
  font-size: 12px;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-card__title-row :deep(.app-status-badge) {
  flex: 0 0 auto;
}

.app-card__status {
  min-height: 25px;
  margin-top: 14px;
}

.app-card__footer {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px solid #e7edf3;
}

.app-card__footer > span {
  overflow: hidden;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 8px;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-card__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
}

.app-card__actions .ant-btn {
  height: 28px;
  padding-inline: 6px;
  font-size: 11px;
  font-weight: 650;
}

@media (prefers-reduced-motion: reduce) {
  .app-card__cover,
  .app-card__title-row button {
    transition: none;
  }

  .app-card:hover .app-card__cover {
    transform: none;
  }
}
</style>
