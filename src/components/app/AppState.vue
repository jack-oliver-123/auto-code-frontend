<script setup lang="ts">
defineProps<{
  kind: 'loading' | 'empty' | 'error'
  title: string
  description?: string
  actionLabel?: string
}>()

const emit = defineEmits<{
  action: []
}>()
</script>

<template>
  <div class="app-state" :class="`app-state--${kind}`" :role="kind === 'error' ? 'alert' : 'status'">
    <template v-if="kind === 'loading'">
      <span class="app-state__loader" aria-hidden="true"></span>
      <div>
        <strong>{{ title }}</strong>
        <p v-if="description">{{ description }}</p>
      </div>
    </template>
    <template v-else>
      <span class="app-state__mark" aria-hidden="true">{{ kind === 'error' ? '!' : '+' }}</span>
      <div>
        <strong>{{ title }}</strong>
        <p v-if="description">{{ description }}</p>
      </div>
      <a-button v-if="actionLabel" type="link" @click="emit('action')">
        {{ actionLabel }}
      </a-button>
    </template>
  </div>
</template>

<style scoped>
.app-state {
  display: flex;
  gap: 14px;
  align-items: center;
  min-height: 120px;
  padding: 24px 4px;
  color: var(--ac-muted);
  border-top: 1px solid var(--ac-line);
  border-bottom: 1px solid var(--ac-line);
}

.app-state > div {
  min-width: 0;
}

.app-state strong {
  color: var(--ac-ink);
  font-size: 14px;
}

.app-state p {
  margin: 4px 0 0;
  font-size: 12px;
}

.app-state .ant-btn {
  margin-left: auto;
  padding-inline: 8px;
  font-weight: 650;
}

.app-state__mark,
.app-state__loader {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 30px;
  height: 30px;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-weight: 700;
  background: rgb(18 107 238 / 8%);
  border: 1px solid rgb(18 107 238 / 20%);
  border-radius: 50%;
}

.app-state--error .app-state__mark {
  color: var(--ac-danger);
  background: rgb(217 74 74 / 7%);
  border-color: rgb(217 74 74 / 22%);
}

.app-state__loader {
  border: 2px solid var(--ac-line);
  border-top-color: var(--ac-blue);
  animation: app-state-spin 800ms linear infinite;
}

@keyframes app-state-spin {
  to { transform: rotate(1turn); }
}

@media (prefers-reduced-motion: reduce) {
  .app-state__loader { animation: none; }
}
</style>
