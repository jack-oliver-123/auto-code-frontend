<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { RouterView, useRoute } from 'vue-router'

import GlobalFooter from '@/components/GlobalFooter.vue'
import GlobalHeader from '@/components/GlobalHeader.vue'
import { useLoginUserStore } from '@/stores/loginUser'

const loginUserStore = useLoginUserStore()
const route = useRoute()
const { currentUser, status } = storeToRefs(loginUserStore)
const isWorkspace = computed(() => !!currentUser.value)
const isFullWorkspace = computed(() => route.meta.layout === 'workspace')
const isHome = computed(() => route.path === '/')
const showPublicFooter = computed(() => status.value === 'guest' && !currentUser.value)
</script>

<template>
  <a-layout
    class="basic-layout"
    :class="{
      'basic-layout--workspace': isWorkspace,
      'basic-layout--full-workspace': isFullWorkspace,
      'basic-layout--home': isHome,
    }"
  >
    <a class="skip-link" href="#main-content">跳到主要内容</a>
    <GlobalHeader v-if="!isFullWorkspace" />

    <a-layout-content id="main-content" class="basic-layout__content" role="main" tabindex="-1">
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
  scrollbar-width: none;
  -ms-overflow-style: none;
}

html::-webkit-scrollbar {
  display: none;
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

.basic-layout--home .basic-layout__content {
  max-width: none;
  padding: 0;
}

.skip-link {
  position: fixed;
  top: 12px;
  left: 12px;
  z-index: 100;
  padding: 10px 14px;
  color: var(--ac-white);
  font-weight: 700;
  text-decoration: none;
  background: var(--ac-ink);
  border-radius: 8px;
  transform: translateY(-160%);
  transition: transform 160ms ease;
}

.skip-link:focus {
  transform: translateY(0);
}

.skip-link:focus-visible {
  outline: 3px solid rgb(255 255 255 / 92%);
  outline-offset: 3px;
}

.basic-layout--full-workspace {
  height: 100vh;
  overflow: hidden;
}

.basic-layout--full-workspace .basic-layout__content {
  flex: 1 1 auto;
  min-height: 0;
  max-width: none;
  padding: 0;
  overflow: hidden;
}

a,
button,
input,
textarea,
select {
  -webkit-tap-highlight-color: transparent;
}

:focus-visible {
  outline: 3px solid rgb(18 107 238 / 30%);
  outline-offset: 2px;
}

@supports (min-height: 100dvh) {
  body,
  .basic-layout {
    min-height: 100dvh;
  }

  .basic-layout--full-workspace {
    height: 100dvh;
  }
}

@media (max-width: 767px) {
  .basic-layout--full-workspace .basic-layout__content {
    padding: 0;
  }
}
</style>
