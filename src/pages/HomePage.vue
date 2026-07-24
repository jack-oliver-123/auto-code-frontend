<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'

import { useLoginUserStore } from '@/stores/loginUser'
import { getUserDisplayName, getUserRoleLabel } from '@/utils/user'

const loginUserStore = useLoginUserStore()
const { currentUser, isAdmin, status } = storeToRefs(loginUserStore)

const isSessionLoading = computed(() => status.value === 'idle' || status.value === 'loading')
const displayName = computed(() => getUserDisplayName(currentUser.value))
const roleLabel = computed(() => getUserRoleLabel(currentUser.value?.userRole))
</script>

<template>
  <section v-if="currentUser" class="workspace-page">
    <header class="workspace-intro">
      <div>
        <p>WORKSPACE / CONNECTED</p>
        <h1>{{ displayName }}，工作区已就绪。</h1>
        <span>从一个真实问题开始，把需求逐步推进到可预览的应用。</span>
      </div>

      <div class="workspace-session" aria-label="当前工作区状态">
        <i aria-hidden="true"></i>
        <div>
          <small>SESSION</small>
          <strong>连接正常</strong>
        </div>
        <code>{{ currentUser.userRole }}</code>
      </div>
    </header>

    <div class="workspace-grid">
      <section class="workspace-launch" aria-labelledby="workspace-launch-title">
        <div class="workspace-section-label">
          <span>START WITH INTENT</span>
          <code>READY</code>
        </div>

        <h2 id="workspace-launch-title">一句清晰的描述，是应用的第一块结构。</h2>
        <p>
          先确认使用者、要解决的问题和最关键的流程。Auto Code 会让这些信息沿着同一条构建轨迹继续生长。
        </p>

        <div class="prompt-dock" aria-label="创作需求示例">
          <span class="prompt-dock__mark" aria-hidden="true">›</span>
          <strong>创建一个门店巡检应用，员工可以拍照提交异常</strong>
          <small>PROMPT EXAMPLE</small>
        </div>

        <div class="workspace-launch__footer">
          <router-link v-if="isAdmin" class="workspace-primary-action" to="/admin/userManage">
            管理用户与权限
          </router-link>
          <span v-else>创作会话已连接</span>
          <p>{{ isAdmin ? '管理员工具已就绪' : '账号权限已确认' }}</p>
        </div>
      </section>

      <aside class="build-trace" aria-label="工作区状态轨迹">
        <div class="build-trace__header">
          <div>
            <small>BUILD TRACE</small>
            <strong>当前工作区</strong>
          </div>
          <span>LIVE</span>
        </div>

        <ol>
          <li class="build-trace__step build-trace__step--complete">
            <i aria-hidden="true"></i>
            <div>
              <small>IDENTITY</small>
              <strong>身份已确认</strong>
              <span>{{ displayName }} · {{ roleLabel }}</span>
            </div>
          </li>
          <li class="build-trace__step build-trace__step--complete">
            <i aria-hidden="true"></i>
            <div>
              <small>WORKSPACE</small>
              <strong>会话已连接</strong>
              <span>安全状态由服务端会话维护</span>
            </div>
          </li>
          <li class="build-trace__step">
            <i aria-hidden="true"></i>
            <div>
              <small>NEXT</small>
              <strong>等待新的创作指令</strong>
              <span>从目标、用户和流程开始描述</span>
            </div>
          </li>
        </ol>

        <dl>
          <div>
            <dt>账号</dt>
            <dd>@{{ currentUser.userAccount }}</dd>
          </div>
          <div>
            <dt>角色</dt>
            <dd>{{ roleLabel }}</dd>
          </div>
        </dl>
      </aside>
    </div>
  </section>

  <section v-else class="public-home" :class="{ 'public-home--loading': isSessionLoading }">
    <div class="public-home__copy">
      <p>IDEA TO APP / AUTO CODE</p>
      <h1>把一句需求，推进成可以使用的应用。</h1>
      <span>
        用自然语言说明目标、用户与流程，在同一个工作区里生成、预览并继续调整。
      </span>

      <div class="public-home__actions">
        <router-link class="workspace-primary-action" to="/user/login">登录</router-link>
        <router-link class="public-home__secondary" to="/user/register">创建账号</router-link>
      </div>
    </div>

    <aside class="public-trace" aria-label="Auto Code 创作流程">
      <div class="public-trace__top">
        <span>AUTO CODE / BUILD TRACE</span>
        <code>01—03</code>
      </div>
      <ol>
        <li><span>01</span><strong>描述真实需求</strong><small>PROMPT</small></li>
        <li><span>02</span><strong>生成应用结构</strong><small>BUILD</small></li>
        <li><span>03</span><strong>预览并继续调整</strong><small>REFINE</small></li>
      </ol>
    </aside>
  </section>
</template>

<style scoped>
.workspace-page,
.public-home {
  width: min(100%, 1240px);
  margin: 0 auto;
}

.workspace-page {
  display: grid;
  gap: 32px;
  animation: workspace-enter 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.workspace-intro {
  display: flex;
  gap: 32px;
  align-items: end;
  justify-content: space-between;
  padding: 8px 0 28px;
  border-bottom: 1px solid var(--ac-line);
}

.workspace-intro p,
.workspace-section-label,
.public-home__copy > p {
  margin: 0;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.11em;
}

.workspace-intro h1 {
  margin: 10px 0 8px;
  font-family: var(--ac-font-display);
  font-size: 42px;
  font-weight: 650;
  line-height: 1.12;
  letter-spacing: 0;
}

.workspace-intro > div > span {
  color: var(--ac-muted);
  font-size: 15px;
}

.workspace-session {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 11px;
  align-items: center;
  min-width: 224px;
  padding: 12px 14px;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.workspace-session > i {
  width: 9px;
  height: 9px;
  background: var(--ac-green);
  border-radius: 50%;
  box-shadow: 0 0 0 5px rgb(8 168 138 / 12%);
}

.workspace-session div {
  display: grid;
}

.workspace-session small,
.workspace-session code {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
}

.workspace-session strong {
  margin-top: 2px;
  font-size: 13px;
}

.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(330px, 0.65fr);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
  box-shadow: 0 20px 52px rgb(16 35 63 / 8%);
}

.workspace-launch {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 520px;
  padding: 44px;
  background: var(--ac-white);
  border-radius: 8px 0 0 8px;
}

.workspace-section-label {
  display: flex;
  justify-content: space-between;
}

.workspace-section-label code {
  color: #087a68;
  font-size: 9px;
}

.workspace-launch h2 {
  max-width: 13em;
  margin: 72px 0 18px;
  font-family: var(--ac-font-display);
  font-size: 46px;
  font-weight: 650;
  line-height: 1.1;
  letter-spacing: 0;
}

.workspace-launch > p {
  max-width: 48em;
  margin: 0;
  color: var(--ac-muted);
  font-size: 15px;
  line-height: 1.8;
}

.prompt-dock {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 13px;
  align-items: center;
  min-height: 66px;
  margin-top: 38px;
  padding: 14px 16px;
  background: #f5f8fb;
  border: 1px solid #c8d5df;
  border-left: 3px solid var(--ac-green);
  border-radius: 8px;
}

.prompt-dock__mark {
  color: var(--ac-green);
  font-family: var(--ac-font-code);
  font-size: 25px;
  line-height: 1;
}

.prompt-dock strong {
  min-width: 0;
  font-size: 14px;
  font-weight: 650;
}

.prompt-dock small {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 8px;
}

.workspace-launch__footer {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 32px;
}

.workspace-launch__footer > span,
.workspace-launch__footer p {
  color: var(--ac-muted);
  font-size: 12px;
}

.workspace-launch__footer p {
  margin: 0;
}

.workspace-primary-action,
.public-home__secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 20px;
  font-weight: 700;
  text-decoration: none;
  border-radius: 8px;
}

.workspace-primary-action {
  color: var(--ac-white);
  background: var(--ac-blue);
}

.workspace-primary-action:hover {
  color: var(--ac-white);
  background: var(--ac-blue-deep);
}

.build-trace {
  min-width: 0;
  padding: 36px 32px 28px;
  color: #edf5ff;
  background:
    linear-gradient(rgb(255 255 255 / 5%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 5%) 1px, transparent 1px), #13335b;
  background-size: 28px 28px;
  border-radius: 0 8px 8px 0;
}

.build-trace__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 22px;
  border-bottom: 1px solid rgb(255 255 255 / 14%);
}

.build-trace__header div {
  display: grid;
}

.build-trace__header small,
.build-trace__header span,
.build-trace__step small {
  color: rgb(255 255 255 / 54%);
  font-family: var(--ac-font-code);
  font-size: 9px;
  letter-spacing: 0.09em;
}

.build-trace__header strong {
  margin-top: 4px;
}

.build-trace__header > span {
  color: #74e0ca;
}

.build-trace ol {
  position: relative;
  display: grid;
  gap: 28px;
  margin: 34px 0;
  padding: 0 0 0 32px;
  list-style: none;
}

.build-trace ol::before {
  position: absolute;
  top: 10px;
  bottom: 12px;
  left: 5px;
  width: 1px;
  background: rgb(255 255 255 / 18%);
  content: '';
}

.build-trace__step {
  position: relative;
}

.build-trace__step > i {
  position: absolute;
  top: 6px;
  left: -32px;
  width: 11px;
  height: 11px;
  background: #13335b;
  border: 2px solid #8499b4;
  border-radius: 50%;
}

.build-trace__step--complete > i {
  background: var(--ac-green);
  border-color: #baffef;
  box-shadow: 0 0 0 6px rgb(8 168 138 / 12%);
}

.build-trace__step div {
  display: grid;
}

.build-trace__step strong {
  margin-top: 3px;
  font-size: 14px;
}

.build-trace__step span {
  margin-top: 3px;
  color: rgb(255 255 255 / 58%);
  font-size: 11px;
}

.build-trace dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin: 0;
  padding-top: 22px;
  border-top: 1px solid rgb(255 255 255 / 14%);
}

.build-trace dl div + div {
  padding-left: 18px;
  border-left: 1px solid rgb(255 255 255 / 12%);
}

.build-trace dt {
  color: rgb(255 255 255 / 48%);
  font-size: 10px;
}

.build-trace dd {
  margin: 4px 0 0;
  overflow: hidden;
  font-family: var(--ac-font-code);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.public-home {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(380px, 0.82fr);
  gap: 76px;
  align-items: center;
  min-height: 630px;
}

.public-home--loading {
  opacity: 0.65;
}

.public-home__copy h1 {
  max-width: 11em;
  margin: 14px 0 24px;
  font-family: var(--ac-font-display);
  font-size: 62px;
  font-weight: 650;
  line-height: 1.02;
  letter-spacing: 0;
}

.public-home__copy > span {
  display: block;
  max-width: 40em;
  color: var(--ac-muted);
  font-size: 16px;
  line-height: 1.8;
}

.public-home__actions {
  display: flex;
  gap: 12px;
  margin-top: 32px;
}

.public-home__secondary {
  color: var(--ac-ink);
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
}

.public-trace {
  padding: 34px;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
  box-shadow: var(--ac-shadow);
}

.public-trace__top {
  display: flex;
  justify-content: space-between;
  padding-bottom: 20px;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.09em;
  border-bottom: 1px solid var(--ac-line);
}

.public-trace ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

.public-trace li {
  display: grid;
  grid-template-columns: 34px 1fr auto;
  gap: 14px;
  align-items: center;
  min-height: 88px;
  border-bottom: 1px solid var(--ac-line);
}

.public-trace li > span,
.public-trace li > small {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 9px;
}

.public-trace li > span {
  color: var(--ac-green);
  font-size: 12px;
}

@keyframes workspace-enter {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}

@media (max-width: 900px) {
  .workspace-grid,
  .public-home {
    grid-template-columns: 1fr;
  }

  .workspace-launch {
    border-radius: 8px 8px 0 0;
  }

  .build-trace {
    border-radius: 0 0 8px 8px;
  }

  .public-home {
    width: min(100%, 680px);
    gap: 40px;
    min-height: auto;
  }
}

@media (max-width: 600px) {
  .workspace-page {
    gap: 20px;
  }

  .workspace-intro {
    display: grid;
    gap: 20px;
    align-items: start;
    padding-bottom: 22px;
  }

  .workspace-intro h1 {
    font-size: 32px;
  }

  .workspace-session {
    width: 100%;
  }

  .workspace-launch {
    min-height: auto;
    padding: 28px 22px;
  }

  .workspace-launch h2 {
    margin-top: 46px;
    font-size: 34px;
  }

  .prompt-dock {
    grid-template-columns: auto 1fr;
  }

  .prompt-dock small {
    grid-column: 2;
  }

  .workspace-launch__footer {
    align-items: stretch;
    flex-direction: column;
  }

  .workspace-primary-action {
    width: 100%;
  }

  .workspace-launch__footer p {
    text-align: center;
  }

  .build-trace {
    padding: 28px 22px;
  }

  .public-home__copy h1 {
    font-size: 40px;
  }

  .public-home__copy > span {
    font-size: 14px;
  }

  .public-home__actions {
    flex-direction: column;
  }

  .public-home__secondary {
    width: 100%;
  }

  .public-trace {
    padding: 24px 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .workspace-page {
    animation: none;
  }
}
</style>
