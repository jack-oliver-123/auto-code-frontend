<script setup lang="ts">
import { computed } from 'vue'
import type { MenuProps } from 'ant-design-vue'
import { useRoute, useRouter } from 'vue-router'

import logoUrl from '@/assets/logo.png'
import { globalMenuItems } from '@/config/menu'

const route = useRoute()
const router = useRouter()

const menuItems: MenuProps['items'] = globalMenuItems.map(({ key, label }) => ({
  key,
  label,
}))

const selectedKeys = computed(() => {
  const activeItem = globalMenuItems
    .filter(({ path }) => path === '/' || route.path === path || route.path.startsWith(`${path}/`))
    .sort((first, second) => second.path.length - first.path.length)[0]

  return activeItem ? [activeItem.key] : []
})

const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
  const targetItem = globalMenuItems.find((item) => item.key === key)

  if (targetItem && targetItem.path !== route.path) {
    void router.push(targetItem.path)
  }
}
</script>

<template>
  <a-layout-header class="global-header">
    <div class="global-header__inner">
      <router-link class="global-header__brand" to="/" aria-label="返回 Auto Code 首页">
        <img class="global-header__logo" :src="logoUrl" alt="Auto Code" />
        <span class="global-header__title">Auto Code</span>
      </router-link>

      <nav class="global-header__nav" aria-label="主导航">
        <a-menu
          class="global-header__menu"
          mode="horizontal"
          :items="menuItems"
          :selected-keys="selectedKeys"
          @click="handleMenuClick"
        />
      </nav>

      <a-button class="global-header__login" type="primary">登录</a-button>
    </div>
  </a-layout-header>
</template>

<style scoped>
.global-header {
  position: relative;
  z-index: 10;
  height: 72px;
  padding: 0;
  color: var(--ac-ink);
  background: rgb(255 255 255 / 94%);
  border-bottom: 1px solid var(--ac-line);
}

.global-header::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    var(--ac-blue) 0,
    var(--ac-cyan) 168px,
    rgb(18 191 174 / 18%) 260px,
    transparent 420px
  );
  content: '';
  pointer-events: none;
}

.global-header__inner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  width: min(100% - 48px, 1440px);
  height: 100%;
  margin: 0 auto;
}

.global-header__brand {
  display: inline-flex;
  gap: 11px;
  align-items: center;
  color: var(--ac-ink);
  text-decoration: none;
  border-radius: 10px;
}

.global-header__brand:focus-visible {
  outline: 3px solid rgb(22 119 255 / 24%);
  outline-offset: 4px;
}

.global-header__logo {
  display: block;
  width: 42px;
  height: 42px;
  object-fit: cover;
  border-radius: 12px;
}

.global-header__title {
  font-family: Bahnschrift, 'Aptos Display', 'Microsoft YaHei', sans-serif;
  font-size: 20px;
  font-weight: 650;
  line-height: 1;
  letter-spacing: -0.025em;
  white-space: nowrap;
}

.global-header__nav {
  min-width: 0;
  height: 100%;
  margin-left: clamp(28px, 4vw, 68px);
}

.global-header__menu {
  height: 100%;
  color: var(--ac-muted);
  font-weight: 550;
  line-height: 71px;
  background: transparent;
  border-bottom: 0;
}

.global-header__menu :deep(.ant-menu-item) {
  min-width: 74px;
  padding-inline: 20px;
  text-align: center;
}

.global-header__menu :deep(.ant-menu-item-selected) {
  color: var(--ac-blue);
}

.global-header__menu :deep(.ant-menu-item::after) {
  right: 20px;
  bottom: 8px;
  left: 20px;
  border-bottom-width: 3px;
  border-radius: 999px;
}

.global-header__login {
  min-width: 76px;
  height: 38px;
  font-weight: 600;
  border-radius: 10px;
  box-shadow: none;
}

@media (max-width: 767px) {
  .global-header {
    height: 118px;
  }

  .global-header__inner {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: 64px 52px;
    width: min(100% - 32px, 1440px);
  }

  .global-header__logo {
    width: 38px;
    height: 38px;
    border-radius: 10px;
  }

  .global-header__title {
    font-size: 18px;
  }

  .global-header__nav {
    grid-row: 2;
    grid-column: 1 / -1;
    height: 52px;
    margin-left: 0;
  }

  .global-header__menu {
    justify-content: center;
    height: 52px;
    line-height: 51px;
  }

  .global-header__menu :deep(.ant-menu-item) {
    flex: 0 0 96px;
    min-width: 96px;
    padding-inline: 14px;
  }

  .global-header__menu :deep(.ant-menu-item::after) {
    right: 14px;
    bottom: 6px;
    left: 14px;
  }

  .global-header__login {
    min-width: 68px;
    height: 36px;
  }
}

@media (max-width: 374px) {
  .global-header__inner {
    width: min(100% - 24px, 1440px);
  }

  .global-header__brand {
    gap: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .global-header *,
  .global-header *::before,
  .global-header *::after {
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
