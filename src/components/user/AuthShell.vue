<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { message, theme as antTheme } from 'ant-design-vue'
import AntdIcon from '@ant-design/icons-vue/es/components/AntdIcon'
import MoonOutlinedIcon from '@ant-design/icons-svg/es/asn/MoonOutlined'
import SunOutlinedIcon from '@ant-design/icons-svg/es/asn/SunOutlined'
import { useRoute, useRouter } from 'vue-router'

import logoUrl from '@/assets/logo.png'
import { useLoginUserStore } from '@/stores/loginUser'
import { getErrorMessage } from '@/utils/api'

type AuthPhase = 'idle' | 'identity' | 'secure'
type ThemeMode = 'light' | 'dark'

const props = defineProps<{
  mode: 'login' | 'register' | 'password'
}>()

defineSlots<{
  default(props: { setPhase: (phase: AuthPhase) => void }): unknown
}>()

const route = useRoute()
const router = useRouter()
const loginUserStore = useLoginUserStore()
const stageRef = ref<HTMLElement | null>(null)
const phase = ref<AuthPhase>('idle')
const themeMode = ref<ThemeMode>('light')
const promptCopy = ref('')
const driftX = ref(0)
const driftY = ref(0)
const promptText = computed(() =>
  props.mode === 'password'
    ? '更新初始密码，继续进入你的创作工作台'
    : '创建一个门店巡检应用，员工可以拍照提交异常',
)

let typingDelay: ReturnType<typeof window.setTimeout> | undefined
let typingTimer: ReturnType<typeof window.setInterval> | undefined
let pointerFrame: number | undefined
let reduceMotion = false

const switchTarget = computed(() => ({
  path: props.mode === 'login' ? '/user/register' : '/user/login',
  query: route.query.redirect ? { redirect: route.query.redirect } : undefined,
}))
const switchCopy = computed(() => {
  if (props.mode === 'password') return '不是你的账号？'
  return props.mode === 'login' ? '还没有账号？' : '已经有账号？'
})
const switchAction = computed(() => {
  if (props.mode === 'password') return '退出并切换'
  return props.mode === 'login' ? '创建账号' : '返回登录'
})
const nextThemeLabel = computed(() =>
  themeMode.value === 'dark' ? '切换到日间模式' : '切换到夜间模式',
)
const buildState = computed(() => {
  if (props.mode === 'password') return phase.value === 'secure' ? 'ROTATING KEY' : 'LOCKED'
  if (phase.value === 'identity') return 'LINKING'
  if (phase.value === 'secure') return 'SECURING'
  return 'BUILDING'
})
const blueprintStyle = computed(() => ({
  '--drift-x': `${driftX.value}px`,
  '--drift-y': `${driftY.value}px`,
}))
const authTheme = computed(() => ({
  algorithm: themeMode.value === 'dark' ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
  token: {
    colorPrimary: themeMode.value === 'dark' ? '#5b9cf5' : '#1769e0',
    colorSuccess: themeMode.value === 'dark' ? '#2ac3a3' : '#10a88a',
    colorError: themeMode.value === 'dark' ? '#ff9b9b' : '#bd3b3b',
    colorBgContainer: themeMode.value === 'dark' ? '#121a22' : '#ffffff',
    colorText: themeMode.value === 'dark' ? '#edf3f7' : '#152235',
    colorTextPlaceholder: themeMode.value === 'dark' ? '#74838f' : '#97a4b0',
    colorBorder: themeMode.value === 'dark' ? '#3a4854' : '#b8c9d4',
    borderRadius: 8,
    controlHeight: 50,
    fontFamily: "Aptos, 'PingFang SC', 'Microsoft YaHei', sans-serif",
  },
}))

function setPhase(nextPhase: AuthPhase) {
  phase.value = nextPhase
}

function toggleTheme() {
  themeMode.value = themeMode.value === 'dark' ? 'light' : 'dark'

  try {
    window.localStorage.setItem('auto-code-auth-theme', themeMode.value)
  } catch {
    // Theme switching still works when storage is unavailable.
  }
}

async function navigateToSwitchTarget() {
  if (props.mode !== 'password') {
    await router.push(switchTarget.value)
    return
  }

  try {
    await loginUserStore.logout()
    await router.replace('/user/login')
  } catch (error) {
    message.error(getErrorMessage(error, '退出登录失败'))
  }
}

function handlePointerMove(event: PointerEvent) {
  if (reduceMotion || !stageRef.value) return

  if (pointerFrame) window.cancelAnimationFrame(pointerFrame)
  pointerFrame = window.requestAnimationFrame(() => {
    if (!stageRef.value) return
    const bounds = stageRef.value.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    driftX.value = x * 8
    driftY.value = y * 6
  })
}

function resetPointerDrift() {
  driftX.value = 0
  driftY.value = 0
}

function startPromptTyping() {
  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reduceMotion) {
    promptCopy.value = promptText.value
    return
  }

  let characterIndex = 0
  typingDelay = window.setTimeout(() => {
    typingTimer = window.setInterval(() => {
      characterIndex += 1
      promptCopy.value = promptText.value.slice(0, characterIndex)

      if (characterIndex >= promptText.value.length && typingTimer) {
        window.clearInterval(typingTimer)
        typingTimer = undefined
      }
    }, 42)
  }, 340)
}

onMounted(async () => {
  try {
    const savedTheme = window.localStorage.getItem('auto-code-auth-theme')
    if (savedTheme === 'light' || savedTheme === 'dark') themeMode.value = savedTheme
  } catch {
    // Fall back to the light theme when storage is unavailable.
  }

  startPromptTyping()

  try {
    const loginUser = await loginUserStore.ensureSession(true)

    if (loginUser && route.meta.guestOnly) {
      await router.replace('/')
    }
  } catch {
    // The form stays usable while the backend is temporarily unavailable.
  }
})

onUnmounted(() => {
  if (typingDelay) window.clearTimeout(typingDelay)
  if (typingTimer) window.clearInterval(typingTimer)
  if (pointerFrame) window.cancelAnimationFrame(pointerFrame)
})
</script>

<template>
  <a-config-provider :theme="authTheme">
    <section class="auth-shell" :data-theme="themeMode" :data-phase="phase">
      <header class="auth-topbar">
        <router-link class="auth-brand" to="/" aria-label="返回 Auto Code 首页">
          <img :src="logoUrl" alt="" />
          <span class="auth-brand__copy">
            <strong>Auto Code</strong>
            <span>NO-CODE WORKSPACE</span>
          </span>
        </router-link>

        <div class="auth-topbar__actions">
          <a-tooltip :title="nextThemeLabel">
            <a-button
              class="auth-theme-toggle"
              type="text"
              :aria-label="nextThemeLabel"
              @click="toggleTheme"
            >
              <AntdIcon
                :icon="themeMode === 'dark' ? SunOutlinedIcon : MoonOutlinedIcon"
                aria-hidden="true"
              />
            </a-button>
          </a-tooltip>

          <div class="auth-account-switch">
            <span class="auth-account-switch__copy">{{ switchCopy }}</span>
            <a-button
              class="auth-account-switch__action"
              type="link"
              @click="navigateToSwitchTarget"
            >
              {{ switchAction }}
            </a-button>
          </div>
        </div>
      </header>

      <section
        ref="stageRef"
        class="auth-stage"
        @pointermove="handlePointerMove"
        @pointerleave="resetPointerDrift"
      >
        <section class="auth-surface" :aria-labelledby="`${mode}-title`">
          <slot :set-phase="setPhase" />
        </section>

        <aside class="auth-blueprint" :style="blueprintStyle" aria-hidden="true">
          <p class="auth-blueprint__label">
            <span>LIVE BLUEPRINT</span>
            <b><i></i>{{ buildState }}</b>
          </p>

          <div class="auth-app-outline">
            <div class="auth-build-scanner"></div>
            <div class="auth-app-outline__top"><i></i><i></i><i></i></div>
            <div class="auth-app-outline__body">
              <div class="auth-app-outline__rail"><span></span><span></span><span></span></div>
              <div class="auth-app-outline__content">
                <div class="auth-skeleton-title"></div>
                <div class="auth-skeleton-subtitle"></div>
                <div class="auth-skeleton-toolbar"><span></span><span></span></div>
                <div class="auth-skeleton-table"><span></span><span></span><span></span></div>
              </div>
            </div>
          </div>

          <div class="auth-prompt">
            <small>PROMPT / 需求</small>
            <strong>
              <span>{{ promptCopy }}</span
              ><span class="auth-prompt__caret"></span>
            </strong>
          </div>
        </aside>
      </section>

      <footer class="auth-footer">
        <code>PROMPT -&gt; PRODUCT</code>
        <span>{{ mode === 'password' ? '更新凭据后，当前会话将继续有效。' : '一句话开始，回来继续做。' }}</span>
      </footer>
    </section>
  </a-config-provider>
</template>

<style scoped>
.auth-shell {
  --auth-canvas: #f5f8fa;
  --auth-surface: #ffffff;
  --auth-ink: #152235;
  --auth-muted: #617184;
  --auth-line: #d7e2e9;
  --auth-line-strong: #b8c9d4;
  --auth-blue: #1769e0;
  --auth-green: #10a88a;
  --auth-yellow: #f2b84b;
  --auth-button-hover: #22354e;
  --auth-focus-ring: rgb(23 105 224 / 12%);
  --auth-outline-surface: rgb(255 255 255 / 62%);
  --auth-outline-shadow: 0 24px 64px rgb(51 75 94 / 10%);
  --auth-glow-blue: rgb(23 105 224 / 7%);
  --auth-glow-green: rgb(16 168 138 / 6%);
  --auth-display: Bahnschrift, 'Aptos Display', 'Microsoft YaHei', sans-serif;
  --auth-body: Aptos, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  --auth-utility: 'Cascadia Code', Consolas, monospace;
  display: grid;
  grid-template-rows: auto 1fr auto;
  min-width: 0;
  min-height: 100vh;
  min-height: 100dvh;
  overflow-x: hidden;
  color: var(--auth-ink);
  background:
    radial-gradient(circle at 19% 38%, var(--auth-glow-green), transparent 29%),
    radial-gradient(circle at 78% 58%, var(--auth-glow-blue), transparent 32%), var(--auth-canvas);
  font-family: var(--auth-body);
  transition:
    color 260ms ease,
    background-color 260ms ease;
}

.auth-shell[data-theme='dark'] {
  color-scheme: dark;
  --auth-canvas: #0b1117;
  --auth-surface: #121a22;
  --auth-ink: #edf3f7;
  --auth-muted: #96a4af;
  --auth-line: #25313b;
  --auth-line-strong: #3a4854;
  --auth-blue: #5b9cf5;
  --auth-green: #2ac3a3;
  --auth-yellow: #f2c35e;
  --auth-button-hover: #d8e4eb;
  --auth-focus-ring: rgb(91 156 245 / 18%);
  --auth-outline-surface: rgb(18 26 34 / 76%);
  --auth-outline-shadow: 0 24px 64px rgb(0 0 0 / 28%);
  --auth-glow-blue: rgb(91 156 245 / 8%);
  --auth-glow-green: rgb(42 195 163 / 7%);
}

.auth-shell,
.auth-shell *,
.auth-shell *::before,
.auth-shell *::after {
  box-sizing: border-box;
}

.auth-topbar,
.auth-stage,
.auth-footer {
  width: min(calc(100% - 64px), 1240px);
  margin-inline: auto;
}

.auth-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 88px;
  border-bottom: 1px solid var(--auth-line);
  transition: border-color 260ms ease;
}

.auth-brand {
  display: inline-flex;
  gap: 12px;
  align-items: center;
  color: var(--auth-ink);
  text-decoration: none;
  border-radius: 8px;
}

.auth-brand img {
  width: 40px;
  height: 40px;
  object-fit: cover;
  background: var(--auth-surface);
  border: 1px solid var(--auth-line);
  border-radius: 8px;
  transition:
    background-color 260ms ease,
    border-color 260ms ease;
}

.auth-brand__copy {
  display: grid;
}

.auth-brand__copy strong {
  font-family: var(--auth-display);
  font-size: 20px;
  font-weight: 700;
}

.auth-brand__copy span {
  color: var(--auth-muted);
  font-family: var(--auth-utility);
  font-size: 9px;
  letter-spacing: 0.1em;
}

.auth-topbar__actions,
.auth-account-switch {
  display: flex;
  align-items: center;
}

.auth-topbar__actions {
  gap: 18px;
}

.auth-account-switch {
  gap: 10px;
  color: var(--auth-muted);
  font-size: 13px;
}

.auth-theme-toggle.ant-btn {
  display: grid;
  place-items: center;
  width: 34px;
  min-width: 34px;
  height: 34px;
  padding: 0;
  color: var(--auth-ink);
  background: var(--auth-surface);
  border: 1px solid var(--auth-line);
  border-radius: 8px;
  transition:
    color 220ms ease,
    background-color 260ms ease,
    border-color 260ms ease,
    transform 180ms ease;
}

.auth-theme-toggle.ant-btn:hover {
  color: var(--auth-blue);
  background: var(--auth-surface);
  border-color: var(--auth-blue);
}

.auth-theme-toggle.ant-btn:active {
  transform: rotate(12deg) scale(0.96);
}

.auth-theme-toggle :deep(svg) {
  display: block;
}

.auth-account-switch__action.ant-btn {
  height: auto;
  padding: 0;
  color: var(--auth-blue);
  font-weight: 700;
}

.auth-stage {
  position: relative;
  display: grid;
  grid-template-columns: minmax(480px, 1fr) 440px;
  gap: 112px;
  align-items: center;
  min-height: calc(100dvh - 152px);
  padding-block: clamp(34px, 6vh, 52px);
}

.auth-surface {
  position: relative;
  z-index: 3;
  grid-column: 2;
  grid-row: 1;
  width: 100%;
  animation: auth-login-enter 620ms 80ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.auth-surface::before {
  position: absolute;
  top: 4px;
  left: -26px;
  width: 4px;
  height: 42px;
  background: var(--auth-green);
  content: '';
}

.auth-blueprint {
  position: relative;
  grid-column: 1;
  grid-row: 1;
  min-width: 0;
  height: 448px;
  color: var(--auth-muted);
  transform: translate3d(var(--drift-x, 0), var(--drift-y, 0), 0);
  transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.auth-blueprint__label {
  position: absolute;
  top: 4px;
  left: 0;
  display: flex;
  gap: 18px;
  align-items: center;
  margin: 0;
  color: var(--auth-blue);
  font-family: var(--auth-utility);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  opacity: 0;
  animation: auth-part-enter 420ms 980ms ease forwards;
}

.auth-blueprint__label b {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  color: var(--auth-muted);
  font-size: 8px;
  font-weight: 700;
}

.auth-blueprint__label b i {
  width: 6px;
  height: 6px;
  background: var(--auth-yellow);
  border-radius: 50%;
  box-shadow: 0 0 0 0 rgb(242 184 75 / 24%);
  animation: auth-status-pulse 2.2s 1.4s ease-out infinite;
}

.auth-app-outline {
  position: absolute;
  top: 50px;
  left: 0;
  width: min(100%, 560px);
  height: 344px;
  background: var(--auth-outline-surface);
  border: 1px solid var(--auth-line-strong);
  border-radius: 8px;
  box-shadow: var(--auth-outline-shadow);
  clip-path: inset(0 100% 0 0);
  opacity: 0;
  animation: auth-blueprint-reveal 860ms 720ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  transition:
    background-color 260ms ease,
    border-color 240ms ease,
    box-shadow 240ms ease;
}

.auth-shell[data-phase='secure'] .auth-app-outline {
  border-color: var(--auth-green);
  box-shadow: 0 24px 64px rgb(16 94 80 / 12%);
}

.auth-app-outline__top {
  display: flex;
  gap: 7px;
  align-items: center;
  height: 38px;
  padding: 0 14px;
  border-bottom: 1px solid var(--auth-line);
}

.auth-app-outline__top i {
  width: 6px;
  height: 6px;
  background: var(--auth-line-strong);
  border-radius: 50%;
  opacity: 0;
  animation: auth-part-enter 260ms ease forwards;
}

.auth-app-outline__top i:first-child {
  background: var(--auth-green);
  animation-delay: 1.24s;
}

.auth-app-outline__top i:nth-child(2) {
  animation-delay: 1.34s;
}

.auth-app-outline__top i:nth-child(3) {
  animation-delay: 1.44s;
}

.auth-app-outline__body {
  display: grid;
  grid-template-columns: 54px 1fr;
  height: calc(100% - 38px);
}

.auth-app-outline__rail {
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 15px;
  padding-top: 20px;
  border-right: 1px solid var(--auth-line);
}

.auth-app-outline__rail span {
  width: 15px;
  height: 15px;
  border: 1px solid var(--auth-line-strong);
  border-radius: 4px;
  opacity: 0;
  transform: translateY(6px);
  animation: auth-part-enter 340ms ease forwards;
}

.auth-app-outline__rail span:first-child {
  background: var(--auth-green);
  border-color: var(--auth-green);
  animation-delay: 1.28s;
}

.auth-app-outline__rail span:nth-child(2) {
  animation-delay: 1.42s;
}

.auth-app-outline__rail span:nth-child(3) {
  animation-delay: 1.56s;
}

.auth-app-outline__content {
  padding: 28px;
}

.auth-skeleton-title {
  width: 42%;
  height: 14px;
  background: var(--auth-ink);
  opacity: 0.82;
  transform-origin: left;
  animation: auth-skeleton-grow 520ms 1.18s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.auth-skeleton-subtitle {
  width: 66%;
  height: 7px;
  margin-top: 12px;
  background: var(--auth-line-strong);
  transform-origin: left;
  animation: auth-skeleton-grow 520ms 1.3s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.auth-skeleton-toolbar {
  display: flex;
  gap: 10px;
  margin-top: 30px;
}

.auth-skeleton-toolbar span {
  width: 84px;
  height: 30px;
  border: 1px solid var(--auth-line-strong);
  border-radius: 6px;
  opacity: 0;
  transform: translateY(6px);
  animation: auth-part-enter 360ms ease forwards;
}

.auth-skeleton-toolbar span:first-child {
  background: var(--auth-blue);
  border-color: var(--auth-blue);
  animation-delay: 1.46s;
}

.auth-skeleton-toolbar span:nth-child(2) {
  animation-delay: 1.58s;
}

.auth-skeleton-table {
  margin-top: 24px;
  border-top: 1px solid var(--auth-line);
}

.auth-skeleton-table span {
  display: block;
  height: 42px;
  border-bottom: 1px solid var(--auth-line);
  opacity: 0;
  animation: auth-part-enter 360ms ease forwards;
}

.auth-skeleton-table span:first-child {
  animation-delay: 1.64s;
}

.auth-skeleton-table span:nth-child(2) {
  animation-delay: 1.76s;
}

.auth-skeleton-table span:nth-child(3) {
  animation-delay: 1.88s;
}

.auth-build-scanner {
  position: absolute;
  top: 39px;
  bottom: 0;
  left: 54px;
  z-index: 2;
  width: 1px;
  background: var(--auth-green);
  box-shadow: 8px 0 18px rgb(16 168 138 / 18%);
  opacity: 0;
  pointer-events: none;
  animation: auth-scanner-pass 1.2s 1.05s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.auth-prompt {
  position: absolute;
  bottom: 8px;
  left: 32px;
  width: min(88%, 430px);
  min-height: 72px;
  padding: 12px 16px;
  background: var(--auth-surface);
  border: 1px solid var(--auth-green);
  border-radius: 8px;
  box-shadow: 0 16px 36px rgb(38 75 68 / 10%);
  opacity: 0;
  transform: translateY(12px);
  animation: auth-prompt-enter 520ms 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  transition:
    background-color 260ms ease,
    border-color 220ms ease,
    box-shadow 220ms ease,
    transform 220ms ease;
}

.auth-shell[data-phase='identity'] .auth-prompt {
  border-color: var(--auth-blue);
  box-shadow: 0 16px 36px rgb(23 105 224 / 12%);
  transform: translateY(8px);
}

.auth-prompt small {
  display: block;
  color: var(--auth-green);
  font-family: var(--auth-utility);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.auth-prompt strong {
  display: block;
  margin-top: 6px;
  color: var(--auth-ink);
  font-size: 13px;
  font-weight: 650;
}

.auth-prompt__caret {
  display: inline-block;
  width: 2px;
  height: 14px;
  margin-left: 4px;
  vertical-align: -2px;
  background: var(--auth-green);
  animation: auth-caret-blink 1.2s steps(1) infinite;
}

.auth-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 64px;
  color: var(--auth-muted);
  font-size: 11px;
  border-top: 1px solid var(--auth-line);
  transition: border-color 260ms ease;
}

.auth-footer code {
  color: var(--auth-ink);
  font-family: var(--auth-utility);
  font-size: 9px;
  letter-spacing: 0.08em;
}

.auth-shell :focus-visible {
  outline: 3px solid rgb(23 105 224 / 24%);
  outline-offset: 4px;
}

@keyframes auth-caret-blink {
  50% {
    opacity: 0;
  }
}

@keyframes auth-login-enter {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

@keyframes auth-prompt-enter {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes auth-blueprint-reveal {
  to {
    clip-path: inset(0 0 0 0);
    opacity: 1;
  }
}

@keyframes auth-skeleton-grow {
  from {
    opacity: 0;
    transform: scaleX(0);
  }
}

@keyframes auth-part-enter {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes auth-scanner-pass {
  0% {
    opacity: 0;
    transform: translateX(0);
  }

  12%,
  76% {
    opacity: 0.8;
  }

  100% {
    opacity: 0;
    transform: translateX(452px);
  }
}

@keyframes auth-status-pulse {
  50% {
    box-shadow: 0 0 0 6px rgb(242 184 75 / 0%);
  }
}

@media (max-width: 980px) {
  .auth-stage {
    grid-template-columns: 1fr minmax(360px, 440px);
    gap: 56px;
  }

  .auth-prompt {
    left: 24px;
  }
}

@media (max-width: 760px) {
  .auth-topbar,
  .auth-stage,
  .auth-footer {
    width: min(calc(100% - 36px), 520px);
  }

  .auth-topbar {
    min-height: 70px;
  }

  .auth-brand img {
    width: 34px;
    height: 34px;
  }

  .auth-brand__copy strong {
    font-size: 18px;
  }

  .auth-brand__copy span,
  .auth-account-switch__copy {
    display: none;
  }

  .auth-topbar__actions {
    gap: 10px;
  }

  .auth-stage {
    grid-template-columns: 1fr;
    gap: 24px;
    align-items: start;
    min-height: auto;
    padding: 28px 0 38px;
  }

  .auth-surface {
    grid-column: 1;
    grid-row: auto;
    width: 100%;
    max-width: 440px;
    margin-inline: auto;
  }

  .auth-surface::before {
    left: -12px;
  }

  .auth-blueprint {
    grid-column: 1;
    grid-row: auto;
    order: -1;
    height: 76px;
  }

  .auth-blueprint__label,
  .auth-app-outline {
    display: none;
  }

  .auth-prompt {
    position: relative;
    right: auto;
    bottom: auto;
    left: auto;
    width: 100%;
    min-height: 68px;
    box-shadow: none;
  }

  .auth-footer {
    min-height: 56px;
  }

  .auth-footer span {
    display: none;
  }
}

@media (max-width: 420px) {
  .auth-topbar,
  .auth-stage,
  .auth-footer {
    width: min(calc(100% - 28px), 520px);
  }

  .auth-stage {
    padding-top: 20px;
  }

  .auth-blueprint {
    height: 68px;
  }

  .auth-prompt {
    min-height: 62px;
    padding: 10px 12px;
  }

  .auth-prompt strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-shell,
  .auth-shell *,
  .auth-shell *::before,
  .auth-shell *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
