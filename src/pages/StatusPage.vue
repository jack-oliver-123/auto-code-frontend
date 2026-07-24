<script setup lang="ts">
defineProps<{
  code: string
  title: string
  description: string
}>()
</script>

<template>
  <section class="status-page">
    <div class="status-page__track" aria-hidden="true">
      <span class="status-page__node"></span>
      <span class="status-page__line"></span>
      <strong>{{ code }}</strong>
    </div>

    <div>
      <p class="status-page__eyebrow">ROUTE / INTERRUPTED</p>
      <h1>{{ title }}</h1>
      <p class="status-page__description">{{ description }}</p>
      <router-link class="status-page__action" to="/">返回首页</router-link>
    </div>
  </section>
</template>

<style scoped>
.status-page {
  display: grid;
  grid-template-columns: 116px minmax(0, 580px);
  gap: clamp(32px, 6vw, 84px);
  align-items: center;
  justify-content: center;
  min-height: clamp(460px, 68vh, 720px);
}

.status-page__track {
  display: grid;
  justify-items: center;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
}

.status-page__track strong {
  font-size: 46px;
  letter-spacing: 0;
}

.status-page__node {
  width: 14px;
  height: 14px;
  background: var(--ac-cyan);
  border: 4px solid var(--ac-white);
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--ac-cyan);
}

.status-page__line {
  width: 2px;
  height: 72px;
  background: linear-gradient(var(--ac-cyan), var(--ac-blue));
}

.status-page__eyebrow {
  margin: 0 0 14px;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.status-page h1 {
  max-width: 12em;
  margin: 0;
  font-family: var(--ac-font-display);
  font-size: 56px;
  line-height: 1.06;
  letter-spacing: 0;
}

.status-page__description {
  max-width: 42em;
  margin: 22px 0 32px;
  color: var(--ac-muted);
  font-size: 16px;
  line-height: 1.8;
}

.status-page__action {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 22px;
  color: var(--ac-white);
  font-weight: 700;
  text-decoration: none;
  background: var(--ac-blue);
  border-radius: 8px;
}

.status-page__action:focus-visible {
  outline: 3px solid rgb(18 107 238 / 24%);
  outline-offset: 4px;
}

@media (max-width: 640px) {
  .status-page {
    grid-template-columns: 1fr;
    gap: 30px;
    align-content: center;
  }

  .status-page__track {
    grid-template-columns: auto 56px auto;
    justify-content: start;
    align-items: center;
  }

  .status-page__line {
    width: 56px;
    height: 2px;
  }

  .status-page h1 {
    font-size: 40px;
  }
}
</style>
