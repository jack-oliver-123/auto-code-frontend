<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  description: string
  metricLabel?: string
  metricValue?: string | number
}>()
</script>

<template>
  <header class="admin-page-header">
    <div class="admin-page-header__copy">
      <p>{{ eyebrow }}</p>
      <h1>{{ title }}</h1>
      <span>{{ description }}</span>
    </div>

    <div v-if="$slots.actions" class="admin-page-header__actions">
      <slot name="actions" />
    </div>
    <div v-else-if="metricValue !== undefined" class="admin-page-header__metric">
      <small>{{ metricLabel }}</small>
      <strong>{{ metricValue }}</strong>
    </div>
  </header>
</template>

<style scoped>
.admin-page-header {
  display: flex;
  gap: 28px;
  align-items: end;
  justify-content: space-between;
  padding: 4px 0 24px;
  border-bottom: 1px solid var(--ac-line);
}

.admin-page-header__copy p {
  margin: 0 0 6px;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.admin-page-header__copy h1 {
  margin: 0;
  font-family: var(--ac-font-display);
  font-size: 38px;
  line-height: 1.08;
  letter-spacing: 0;
}

.admin-page-header__copy > span {
  display: block;
  margin-top: 7px;
  color: var(--ac-muted);
  font-size: 13px;
}

.admin-page-header__metric {
  display: grid;
  flex: 0 0 auto;
  justify-items: end;
}

.admin-page-header__metric small {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 8px;
}

.admin-page-header__metric strong {
  margin-top: 3px;
  color: var(--ac-green);
  font-family: var(--ac-font-code);
  font-size: 24px;
}

.admin-page-header__actions {
  display: flex;
  gap: 16px;
  align-items: center;
  flex: 0 0 auto;
}

.admin-page-header__actions :slotted(span) {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
}

@media (max-width: 560px) {
  .admin-page-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .admin-page-header__copy h1 {
    font-size: 32px;
  }

  .admin-page-header__metric {
    display: none;
  }

  .admin-page-header__actions {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
