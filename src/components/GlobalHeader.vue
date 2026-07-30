<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { message } from 'ant-design-vue'
import type { MenuProps } from 'ant-design-vue'
import { useRoute, useRouter } from 'vue-router'

import logoUrl from '@/assets/logo.png'
import { getAvailableMenuItems } from '@/config/menu'
import { useLoginUserStore } from '@/stores/loginUser'
import { getErrorMessage } from '@/utils/api'
import { getSafeAvatarUrl, getUserDisplayName, getUserInitial } from '@/utils/user'

const route = useRoute()
const router = useRouter()
const loginUserStore = useLoginUserStore()
const { currentUser, status, isAdmin, logoutLoading } = storeToRefs(loginUserStore)

const availableMenuItems = computed(() => getAvailableMenuItems(isAdmin.value))

const menuItems = computed<MenuProps['items']>(() =>
  availableMenuItems.value.map(({ key, label }) => ({ key, label })),
)

const selectedKeys = computed(() => {
  const activeItem = availableMenuItems.value
    .filter(
      ({ path }) => route.path === path || (path !== '/' && route.path.startsWith(`${path}/`)),
    )
    .sort((first, second) => second.path.length - first.path.length)[0]

  return activeItem ? [activeItem.key] : []
})

const isSessionLoading = computed(() => status.value === 'idle' || status.value === 'loading')
const avatarUrl = computed(() => getSafeAvatarUrl(currentUser.value?.userAvatar))
const guestActionLabel = computed(() => (route.path === '/user/login' ? '创建账号' : '登录'))

const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
  const targetItem = availableMenuItems.value.find((item) => item.key === key)

  if (targetItem && targetItem.path !== route.path) {
    void router.push(targetItem.path)
  }
}

const handleGuestAction = () => {
  const target = route.path === '/user/login' ? '/user/register' : '/user/login'
  const query =
    target === '/user/login' && route.path !== '/' ? { redirect: route.fullPath } : undefined
  void router.push({ path: target, query })
}

const handleAccountMenuClick: MenuProps['onClick'] = async ({ key }) => {
  if (key === 'users') {
    await router.push('/admin/userManage')
    return
  }

  if (key === 'apps') {
    await router.push('/admin/appManage')
    return
  }

  if (key === 'chats') {
    await router.push('/admin/chatManage')
    return
  }

  if (key !== 'logout' || logoutLoading.value) {
    return
  }

  try {
    await loginUserStore.logout()
    message.success('已退出登录')
    await router.replace('/user/login')
  } catch (error) {
    message.error(getErrorMessage(error, '退出登录失败'))
  }
}

async function refreshVisibleSession() {
  try {
    const loginUser = await loginUserStore.ensureSession(true)

    if (!loginUser && route.meta.requiresAuth) {
      await router.replace({ path: '/user/login', query: { redirect: route.fullPath } })
    } else if (loginUser?.needChangePassword && route.path !== '/user/change-password') {
      await router.replace({
        path: '/user/change-password',
        query: route.path === '/' ? undefined : { redirect: route.fullPath },
      })
    } else if (route.meta.requiresAdmin && loginUser?.userRole !== 'admin') {
      await router.replace('/403')
    }
  } catch {
    // Keep the current page usable during a transient connectivity failure.
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    void refreshVisibleSession()
  }
}

onMounted(() => {
  void loginUserStore.ensureSession().catch(() => undefined)
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>

<template>
  <a-layout-header class="global-header">
    <div class="global-header__inner">
      <router-link class="global-header__brand" to="/" aria-label="返回 Auto Code 首页">
        <img class="global-header__logo" :src="logoUrl" alt="" />
        <span class="global-header__brand-copy">
          <strong class="global-header__title">Auto Code</strong>
          <small>{{ currentUser ? 'BUILD WORKSPACE' : 'NO-CODE STUDIO' }}</small>
        </span>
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

      <div class="global-header__account">
        <span
          v-if="isSessionLoading"
          class="global-header__account-skeleton"
          role="status"
          aria-label="正在确认登录状态"
        ></span>

        <a-dropdown v-else-if="currentUser" placement="bottomRight" :trigger="['click']">
          <button class="global-header__identity" type="button" aria-label="打开账号菜单">
            <a-avatar class="global-header__avatar" :size="34" :src="avatarUrl">
              {{ getUserInitial(currentUser) }}
            </a-avatar>
            <span class="global-header__identity-copy">
              <strong>{{ getUserDisplayName(currentUser) }}</strong>
              <small>{{ isAdmin ? '管理员' : '普通用户' }}</small>
            </span>
            <svg class="global-header__chevron" viewBox="0 0 12 8" aria-hidden="true">
              <path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" stroke-linecap="round" />
            </svg>
          </button>

          <template #overlay>
            <div class="account-menu">
              <div class="account-menu__summary">
                <span>当前会话</span>
                <strong>{{ getUserDisplayName(currentUser) }}</strong>
                <small>@{{ currentUser.userAccount }}</small>
              </div>
              <a-menu @click="handleAccountMenuClick">
                <a-menu-item v-if="isAdmin" key="apps">应用管理</a-menu-item>
                <a-menu-item v-if="isAdmin" key="chats">对话管理</a-menu-item>
                <a-menu-item v-if="isAdmin" key="users">用户管理</a-menu-item>
                <a-menu-divider v-if="isAdmin" />
                <a-menu-item key="logout" :disabled="logoutLoading">
                  {{ logoutLoading ? '正在退出…' : '退出登录' }}
                </a-menu-item>
              </a-menu>
            </div>
          </template>
        </a-dropdown>

        <a-button v-else class="global-header__login" type="primary" @click="handleGuestAction">
          {{ guestActionLabel }}
        </a-button>
      </div>
    </div>
  </a-layout-header>
</template>

<style scoped>
.global-header {
  position: sticky;
  top: 0;
  z-index: 30;
  height: 72px;
  padding: 0;
  color: var(--ac-ink);
  background: rgb(250 252 254 / 86%);
  border-bottom: 1px solid rgb(162 183 204 / 28%);
  backdrop-filter: blur(20px) saturate(130%);
}

.global-header::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgb(18 107 238 / 22%), transparent);
  content: '';
  pointer-events: none;
}

.global-header__inner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  width: min(100% - 48px, 1320px);
  height: 100%;
  margin: 0 auto;
}

.global-header__brand {
  display: inline-flex;
  gap: 11px;
  align-items: center;
  color: var(--ac-ink);
  text-decoration: none;
  border-radius: 8px;
}

.global-header__brand:focus-visible,
.global-header__identity:focus-visible {
  outline: 3px solid rgb(18 107 238 / 24%);
  outline-offset: 4px;
}

.global-header__logo {
  display: block;
  width: 40px;
  height: 40px;
  object-fit: cover;
  border-radius: 8px;
}

.global-header__title {
  font-family: var(--ac-font-display);
  font-size: 20px;
  font-weight: 650;
  line-height: 1;
  letter-spacing: 0;
  white-space: nowrap;
}

.global-header__brand-copy {
  display: grid;
  line-height: 1;
}

.global-header__brand-copy small {
  margin-top: 6px;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 8px;
  letter-spacing: 0.08em;
}

.global-header__nav {
  min-width: 0;
  height: 100%;
  margin-left: clamp(28px, 5vw, 78px);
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
  bottom: 10px;
  left: 20px;
  border-bottom-width: 2px;
  border-radius: 999px;
}

.global-header__account {
  display: flex;
  justify-content: flex-end;
  min-width: 88px;
}

.global-header__account-skeleton {
  width: 112px;
  height: 38px;
  background: linear-gradient(90deg, #edf2f8 20%, #f8fafd 50%, #edf2f8 80%);
  background-size: 240% 100%;
  border-radius: 999px;
  animation: account-loading 1.4s ease infinite;
}

.global-header__identity {
  display: inline-grid;
  grid-template-columns: auto minmax(0, auto) auto;
  gap: 10px;
  align-items: center;
  min-height: 44px;
  padding: 4px 10px 4px 5px;
  color: var(--ac-ink);
  text-align: left;
  background: rgb(255 255 255 / 68%);
  border: 1px solid rgb(154 178 203 / 35%);
  border-radius: 11px;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    background 160ms ease;
}

.global-header__identity:hover {
  background: var(--ac-white);
  border-color: rgb(18 107 238 / 38%);
}

.global-header__avatar {
  color: var(--ac-white);
  font-family: var(--ac-font-display);
  font-weight: 700;
  background: linear-gradient(145deg, var(--ac-blue), var(--ac-cyan));
}

.global-header__identity-copy {
  display: grid;
  line-height: 1.12;
}

.global-header__identity-copy strong {
  max-width: 120px;
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.global-header__identity-copy small {
  margin-top: 4px;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
  letter-spacing: 0.05em;
}

.global-header__chevron {
  width: 10px;
  color: var(--ac-muted);
}

.global-header__login {
  min-width: 88px;
  height: 40px;
  font-weight: 700;
  background: #102940;
  border-color: #102940;
  border-radius: 10px;
  box-shadow: none;
}

.global-header__login:not(:disabled):hover {
  background: var(--ac-blue-deep);
  border-color: var(--ac-blue-deep);
}

.account-menu {
  min-width: 220px;
  padding: 8px;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
  box-shadow: 0 18px 50px rgb(16 35 63 / 16%);
}

.account-menu__summary {
  display: grid;
  padding: 10px 12px 12px;
  border-bottom: 1px solid var(--ac-line);
}

.account-menu__summary span,
.account-menu__summary small {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 10px;
}

.account-menu__summary strong {
  margin: 5px 0 2px;
}

.account-menu :deep(.ant-menu) {
  margin-top: 6px;
  border-inline-end: 0;
}

.account-menu :deep(.ant-menu-item) {
  margin-inline: 0;
  width: 100%;
}

@keyframes account-loading {
  to {
    background-position: -140% 0;
  }
}

@media (max-width: 767px) {
  .global-header {
    height: 64px;
  }

  .global-header__inner {
    grid-template-columns: minmax(0, 1fr) auto;
    width: min(100% - 32px, 1440px);
  }

  .global-header__logo {
    width: 38px;
    height: 38px;
    border-radius: 8px;
  }

  .global-header__title {
    font-size: 18px;
  }

  .global-header__nav {
    display: none;
  }

  .global-header__identity-copy {
    display: none;
  }

  .global-header__identity {
    grid-template-columns: auto auto;
    gap: 7px;
  }

  .global-header__account-skeleton {
    width: 76px;
    height: 36px;
  }

  .global-header__login {
    min-width: 76px;
    height: 36px;
  }

  .global-header__brand-copy small {
    display: none;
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
  .global-header__account-skeleton {
    animation: none;
  }

  .global-header__identity {
    transition: none;
  }
}
</style>
