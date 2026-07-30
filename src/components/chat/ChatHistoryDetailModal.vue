<script setup lang="ts">
import AppStatusBadge from '@/components/app/AppStatusBadge.vue'
import { formatChatHistoryDate, getChatHistoryTypeLabel } from '@/utils/chatHistory'
import type { ChatHistoryRecord } from '@/utils/chatHistory'

defineProps<{
  record: ChatHistoryRecord | null
}>()

defineEmits<{
  close: []
}>()
</script>

<template>
  <a-modal
    :open="!!record"
    width="min(720px, calc(100vw - 32px))"
    :footer="null"
    title="对话详情"
    @cancel="$emit('close')"
  >
    <article v-if="record" class="chat-history-detail">
      <header>
        <AppStatusBadge
          :label="getChatHistoryTypeLabel(record.messageType)"
          :tone="record.messageType === 'ai' ? 'progress' : 'neutral'"
        />
        <code>#{{ record.id }}</code>
        <time>{{ formatChatHistoryDate(record.createTime) }}</time>
      </header>
      <p>{{ record.message }}</p>
      <footer>
        <span>应用 #{{ record.appId }}</span>
        <span>用户 #{{ record.userId || '-' }}</span>
      </footer>
    </article>
  </a-modal>
</template>

<style scoped>
.chat-history-detail {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.chat-history-detail header,
.chat-history-detail footer {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
}

.chat-history-detail header time {
  margin-left: auto;
}

.chat-history-detail p {
  max-height: min(58vh, 560px);
  margin: 0;
  padding: 16px;
  overflow: auto;
  color: var(--ac-ink);
  font-size: 13px;
  line-height: 1.75;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  background: #f7f9fc;
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.chat-history-detail footer {
  padding-top: 2px;
}

@media (max-width: 560px) {
  .chat-history-detail header time {
    width: 100%;
    margin-left: 0;
  }
}
</style>
