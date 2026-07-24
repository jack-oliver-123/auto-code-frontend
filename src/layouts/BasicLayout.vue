<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { RouterView } from 'vue-router'

import GlobalFooter from '@/components/GlobalFooter.vue'
import GlobalHeader from '@/components/GlobalHeader.vue'
import { useLoginUserStore } from '@/stores/loginUser'

const loginUserStore = useLoginUserStore()
const { currentUser, status } = storeToRefs(loginUserStore)
const isWorkspace = computed(() => !!currentUser.value)
const showPublicFooter = computed(() => status.value === 'guest' && !currentUser.value)
</script>

<template>
  <a-layout class="basic-layout" :class="{ 'basic-layout--workspace': isWorkspace }">
    <GlobalHeader />

    <a-layout-content class="basic-layout__content">
      <RouterView />
    </a-layout-content>

    <GlobalFooter v-if="showPublicFooter" />
  </a-layout>
</template>

<style>
:root {
  --ac-blue: #126bee;
  --ac-blue-deep: #0751bd;
  --ac-green: #08a88a;
  --ac-cyan: var(--ac-green);
  --ac-yellow: #d9a441;
  --ac-ink: #10233f;
  --ac-muted: #62738a;
  --ac-mist: #f4f7fb;
  --ac-line: #dbe6f2;
  --ac-white: #ffffff;
  --ac-danger: #d94a4a;
  --ac-shadow: 0 24px 70px rgb(16 35 63 / 10%);
  --ac-font-display: Bahnschrift, 'Aptos Display', 'Microsoft YaHei', sans-serif;
  --ac-font-body: Aptos, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  --ac-font-code: 'Cascadia Code', 'SFMono-Regular', Consolas, monospace;
  --color-background: var(--ac-white);
  --color-border: var(--ac-line);
  --color-heading: var(--ac-ink);
  --color-text: var(--ac-ink);
  --section-gap: 64px;
  color: var(--ac-ink);
  background: var(--ac-mist);
  font-family: var(--ac-font-body);
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body,
#app {
  width: 100%;
  min-width: 0;
  min-height: 100%;
  margin: 0;
}

html {
  background: var(--ac-mist);
}

body {
  min-height: 100vh;
  overflow-x: hidden;
  background: var(--ac-mist);
  line-height: 1.5;
}

::selection {
  color: var(--ac-ink);
  background: rgb(8 207 169 / 28%);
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

.basic-layout--workspace .basic-layout__content {
  padding-top: 32px;
}

a,
button,
input,
textarea,
select {
  -webkit-tap-highlight-color: transparent;
}

:focus-visible {
  outline-color: var(--ac-blue);
}

@supports (min-height: 100dvh) {
  body,
  .basic-layout {
    min-height: 100dvh;
  }
}
</style>
