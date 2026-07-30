<script setup lang="ts">
import { computed } from 'vue'

import AppDetailSummary from '@/components/app/AppDetailSummary.vue'
import AppLifecycleBadges from '@/components/app/AppLifecycleBadges.vue'
import {
  FEATURED_APPLICATION_PRIORITY,
  formatApplicationDate,
  getApplicationCodeGenTypeLabel,
  getApplicationName,
} from '@/utils/app'
import type { ApplicationRecord } from '@/utils/app'

const props = defineProps<{
  open: boolean
  app: ApplicationRecord | null
}>()

const emit = defineEmits<{
  'update:open': [open: boolean]
  edit: [app: ApplicationRecord]
}>()

const summaryItems = computed(() => {
  if (!props.app) return []

  return [
    { label: '应用 ID', value: props.app.id },
    { label: '所有者', value: `#${props.app.userId || '-'}` },
    { label: '生成类型', value: getApplicationCodeGenTypeLabel(props.app.codeGenType) },
    { label: '优先级', value: props.app.priority ?? 0 },
    { label: '部署标识', value: props.app.deployKey || '未部署' },
    { label: '最近更新', value: formatApplicationDate(props.app.updateTime) },
  ]
})

function close() {
  emit('update:open', false)
}

function editApplication() {
  if (!props.app) return
  emit('edit', props.app)
  close()
}
</script>

<template>
  <a-modal
    :open="open"
    width="min(860px, calc(100vw - 32px))"
    :footer="null"
    title="应用详情"
    @cancel="close"
  >
    <article v-if="app" class="app-detail-modal">
      <header class="app-detail-modal__header">
        <div>
          <small>APP / {{ app.id }}</small>
          <h2>{{ getApplicationName(app) }}</h2>
        </div>
        <AppLifecycleBadges
          :app="app"
          :show-featured="app.priority === FEATURED_APPLICATION_PRIORITY"
        />
      </header>

      <AppDetailSummary
        class="app-detail-modal__summary"
        :name="getApplicationName(app)"
        :cover="app.cover"
        :items="summaryItems"
      />

      <footer>
        <a-button @click="close">关闭</a-button>
        <a-button type="primary" @click="editApplication">编辑应用</a-button>
      </footer>
    </article>
  </a-modal>
</template>

<style scoped>
.app-detail-modal {
  display: grid;
  gap: 18px;
  min-width: 0;
}

.app-detail-modal__header {
  display: flex;
  gap: 18px;
  align-items: end;
  justify-content: space-between;
}

.app-detail-modal__header small {
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 8px;
  font-weight: 700;
}

.app-detail-modal__header h2 {
  margin: 5px 0 0;
  font-family: var(--ac-font-display);
  font-size: 25px;
  letter-spacing: 0;
}

.app-detail-modal__summary {
  display: grid;
  grid-template-columns: minmax(240px, 0.7fr) minmax(280px, 1fr);
}

.app-detail-modal footer {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

@media (max-width: 620px) {
  .app-detail-modal__header {
    align-items: flex-start;
    flex-direction: column;
  }

  .app-detail-modal__summary {
    display: block;
  }

  .app-detail-modal footer .ant-btn {
    flex: 1;
  }
}
</style>
