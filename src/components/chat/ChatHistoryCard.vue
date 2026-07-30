<script setup lang="ts">
import AppStatusBadge from '@/components/app/AppStatusBadge.vue'
import { formatChatHistoryDate, getChatHistoryTypeLabel } from '@/utils/chatHistory'
import type { ChatHistoryRecord } from '@/utils/chatHistory'

defineProps<{
  record: ChatHistoryRecord
}>()

const emit = defineEmits<{
  inspect: [record: ChatHistoryRecord]
  openApplication: [record: ChatHistoryRecord]
}>()
</script>

<template>
  <article class="chat-history-card">
    <div class="chat-history-card__top">
      <div>
        <small>MESSAGE / {{ record.id }}</small>
        <strong>{{ getChatHistoryTypeLabel(record.messageType) }}消息</strong>
        <span>{{ formatChatHistoryDate(record.createTime) }}</span>
      </div>
      <AppStatusBadge
        :label="getChatHistoryTypeLabel(record.messageType)"
        :tone="record.messageType === 'ai' ? 'progress' : 'neutral'"
      />
    </div>

    <p
      class="chat-history-card__message"
      :class="`chat-history-card__message--${record.messageType}`"
    >
      {{ record.message }}
    </p>

    <dl>
      <div>
        <dt>应用 ID</dt>
        <dd>{{ record.appId }}</dd>
      </div>
      <div>
        <dt>用户 ID</dt>
        <dd>{{ record.userId || '-' }}</dd>
      </div>
    </dl>

    <div class="chat-history-card__actions">
      <a-button size="small" @click="emit('inspect', record)">查看全文</a-button>
      <a-button size="small" @click="emit('openApplication', record)">查看应用</a-button>
    </div>
  </article>
</template>

<style scoped>
.chat-history-card {
  padding: 15px;
  background: #f9fbfe;
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.chat-history-card__top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: start;
}

.chat-history-card__top > div {
  display: grid;
  min-width: 0;
}

.chat-history-card__top small,
.chat-history-card__top span {
  overflow: hidden;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 8px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-history-card__top strong {
  margin: 4px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-history-card__message {
  position: relative;
  display: -webkit-box;
  margin: 14px 0 0;
  padding: 0 0 0 13px;
  overflow: hidden;
  color: var(--ac-ink);
  font-size: 12px;
  line-height: 1.65;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  border-left: 3px solid #aebdcb;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.chat-history-card__message--ai {
  border-left-color: var(--ac-blue);
}

.chat-history-card dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 15px 0 0;
  padding: 13px 0;
  border-top: 1px solid var(--ac-line);
  border-bottom: 1px solid var(--ac-line);
}

.chat-history-card dt {
  color: var(--ac-muted);
  font-size: 9px;
}

.chat-history-card dd {
  margin: 3px 0 0;
  overflow-wrap: anywhere;
  font-family: var(--ac-font-code);
  font-size: 9px;
}

.chat-history-card__actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 13px;
}

.chat-history-card__actions :deep(.ant-btn) {
  min-height: 44px;
}

@media (max-width: 560px) {
  .chat-history-card__actions .ant-btn {
    flex: 1;
  }
}
</style>
