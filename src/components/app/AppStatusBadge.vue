<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    tone?: 'neutral' | 'progress' | 'success' | 'warning'
  }>(),
  { tone: 'neutral' },
)
</script>

<template>
  <span class="app-status" :class="`app-status--${tone}`">
    <i aria-hidden="true"></i>
    {{ label }}
  </span>
</template>

<style scoped>
.app-status {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-height: 25px;
  padding: 0 8px;
  color: var(--ac-muted);
  font-size: 11px;
  font-weight: 650;
  background: #eef3f8;
  border: 1px solid var(--ac-line);
  border-radius: 999px;
  white-space: nowrap;
}

.app-status i {
  width: 6px;
  height: 6px;
  background: #8ea0b5;
  border-radius: 50%;
}

.app-status--progress {
  color: #1458a7;
  background: rgb(18 107 238 / 8%);
  border-color: rgb(18 107 238 / 18%);
}

.app-status--progress i {
  background: var(--ac-blue);
}

.app-status--success {
  color: #087461;
  background: rgb(8 168 138 / 9%);
  border-color: rgb(8 168 138 / 20%);
}

.app-status--success i {
  background: var(--ac-green);
}

.app-status--warning {
  color: #755614;
  background: rgb(217 164 65 / 11%);
  border-color: rgb(217 164 65 / 25%);
}

.app-status--warning i {
  background: var(--ac-yellow);
}
</style>
