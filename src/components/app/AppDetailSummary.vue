<script setup lang="ts">
import AppCover from '@/components/app/AppCover.vue'

withDefaults(
  defineProps<{
    name: string
    cover?: string
    items: ReadonlyArray<{
      label: string
      value: string | number
    }>
    eager?: boolean
  }>(),
  { eager: true },
)
</script>

<template>
  <aside class="app-detail-summary">
    <AppCover :name="name" :cover="cover" :eager="eager" />
    <dl>
      <div v-for="item in items" :key="item.label">
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </div>
    </dl>
    <slot />
  </aside>
</template>

<style scoped>
.app-detail-summary {
  overflow: hidden;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.app-detail-summary dl {
  display: grid;
  gap: 0;
  margin: 0;
  padding: 8px 18px 18px;
}

.app-detail-summary dl div {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #eaf0f6;
}

.app-detail-summary dt {
  color: var(--ac-muted);
  font-size: 11px;
}

.app-detail-summary dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-family: var(--ac-font-code);
  font-size: 10px;
  text-align: right;
}
</style>
