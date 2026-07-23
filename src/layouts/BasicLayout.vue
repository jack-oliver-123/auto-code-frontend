<script setup lang="ts">
import { RouterView } from 'vue-router'

import GlobalFooter from '@/components/GlobalFooter.vue'
import GlobalHeader from '@/components/GlobalHeader.vue'
</script>

<template>
  <a-layout class="basic-layout">
    <GlobalHeader />

    <a-layout-content class="basic-layout__content">
      <RouterView />
    </a-layout-content>

    <GlobalFooter />
  </a-layout>
</template>

<style>
:root {
  --ac-blue: #1677ff;
  --ac-cyan: #12bfae;
  --ac-ink: #10233f;
  --ac-muted: #5d6b7e;
  --ac-mist: #f4f7fb;
  --ac-line: #dce6f2;
  --ac-white: #ffffff;
  --color-background: var(--ac-white);
  --color-border: var(--ac-line);
  --color-heading: var(--ac-ink);
  --color-text: var(--ac-ink);
  --section-gap: 64px;
  color: var(--ac-ink);
  background: var(--ac-mist);
  font-family: Aptos, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

html,
body,
#app {
  min-width: 320px;
  min-height: 100%;
  margin: 0;
}

body {
  min-height: 100vh;
  background: var(--ac-mist);
}

button,
input,
textarea,
select {
  font: inherit;
}

.basic-layout {
  min-height: 100vh;
  color: var(--ac-ink);
  background: var(--ac-mist);
}

.basic-layout__content {
  flex: 1 0 auto;
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: clamp(24px, 3vw, 44px) clamp(16px, 4vw, 56px) clamp(40px, 5vw, 72px);
}

@supports (min-height: 100dvh) {
  body,
  .basic-layout {
    min-height: 100dvh;
  }
}
</style>
