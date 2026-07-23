<script setup lang="ts">
const currentYear = new Date().getFullYear()
</script>

<template>
  <a-layout-footer class="global-footer">
    <span>© {{ currentYear }}</span>
    <a
      class="global-footer__link"
      href="https://jack-oliver-123.github.io/"
      target="_blank"
      rel="noopener noreferrer"
    >
      Jack
    </a>
  </a-layout-footer>
</template>

<style scoped>
.global-footer {
  display: flex;
  flex: 0 0 auto;
  gap: 6px;
  align-items: center;
  justify-content: center;
  min-height: 64px;
  padding: 18px 24px;
  color: var(--ac-muted);
  font-family: 'Cascadia Code', 'SFMono-Regular', Consolas, monospace;
  font-size: 12px;
  letter-spacing: 0.035em;
  background: var(--ac-white);
  border-top: 1px solid var(--ac-line);
}

.global-footer__link {
  color: var(--ac-ink);
  font-weight: 650;
  text-decoration: none;
  border-bottom: 1px solid rgb(16 35 63 / 28%);
  transition:
    color 160ms ease,
    border-color 160ms ease;
}

.global-footer__link:hover {
  color: var(--ac-blue);
  border-color: currentcolor;
}

.global-footer__link:focus-visible {
  color: var(--ac-blue);
  outline: 3px solid rgb(22 119 255 / 22%);
  outline-offset: 4px;
  border-radius: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .global-footer__link {
    transition: none;
  }
}
</style>
