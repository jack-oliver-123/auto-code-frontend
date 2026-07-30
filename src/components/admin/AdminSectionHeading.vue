<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  titleId?: string
  description?: string
}>()
</script>

<template>
  <header class="admin-section-heading">
    <div>
      <p>{{ eyebrow }}</p>
      <h2 :id="titleId">{{ title }}</h2>
    </div>
    <span v-if="description">{{ description }}</span>
  </header>
</template>

<style scoped>
.admin-section-heading {
  display: flex;
  gap: 18px;
  align-items: end;
  justify-content: space-between;
}

.admin-section-heading p {
  margin: 0 0 6px;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.admin-section-heading h2 {
  margin: 0;
  font-family: var(--ac-font-display);
  font-size: 20px;
  letter-spacing: 0;
}

.admin-section-heading > span {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
}

@media (max-width: 560px) {
  .admin-section-heading > span {
    max-width: 11em;
    text-align: right;
  }
}
</style>
