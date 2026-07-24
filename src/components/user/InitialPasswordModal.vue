<script setup lang="ts">
import { ref, watch } from 'vue'
import { CheckOutlined, CopyOutlined, SafetyCertificateOutlined } from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'

export interface CreatedUserCredential {
  userId: string
  userAccount: string
  initialPassword: string
}

const props = defineProps<{
  open: boolean
  credential: CreatedUserCredential | null
}>()

const emit = defineEmits<{
  close: []
}>()

const copied = ref(false)

watch(
  () => props.open,
  (open) => {
    if (open) copied.value = false
  },
)

async function copyPassword() {
  if (!props.credential) return

  try {
    await navigator.clipboard.writeText(props.credential.initialPassword)
    copied.value = true
  } catch {
    message.error('无法复制，请手动记录初始密码')
  }
}

function closeModal() {
  copied.value = false
  emit('close')
}
</script>

<template>
  <a-modal
    :open="open"
    :closable="false"
    :keyboard="false"
    :mask-closable="false"
    :footer="null"
    :width="520"
    wrap-class-name="initial-password-modal"
  >
    <div v-if="credential" class="credential-result">
      <div class="credential-result__icon" aria-hidden="true">
        <SafetyCertificateOutlined />
      </div>

      <p class="credential-result__eyebrow">ONE-TIME CREDENTIAL</p>
      <h2>用户已创建</h2>
      <p class="credential-result__intro">
        初始密码只在这里显示一次。请先交给用户，再关闭此窗口。
      </p>

      <dl class="credential-result__values">
        <div>
          <dt>账号</dt>
          <dd>{{ credential.userAccount }}</dd>
        </div>
        <div>
          <dt>初始密码</dt>
          <dd>
            <code>{{ credential.initialPassword }}</code>
            <a-tooltip :title="copied ? '已复制' : '复制初始密码'">
              <a-button
                class="credential-result__copy"
                type="text"
                :aria-label="copied ? '初始密码已复制' : '复制初始密码'"
                @click="copyPassword"
              >
                <CheckOutlined v-if="copied" />
                <CopyOutlined v-else />
              </a-button>
            </a-tooltip>
          </dd>
        </div>
        <div>
          <dt>用户 ID</dt>
          <dd>#{{ credential.userId }}</dd>
        </div>
      </dl>

      <p class="credential-result__status" aria-live="polite">
        {{ copied ? '初始密码已复制到剪贴板' : '关闭后无法再次查看此密码' }}
      </p>

      <a-button type="primary" size="large" block @click="closeModal">
        我已保存，关闭
      </a-button>
    </div>
  </a-modal>
</template>

<style scoped>
.credential-result {
  padding: 8px 6px 4px;
  text-align: center;
}

.credential-result__icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin: 0 auto 16px;
  color: #087a68;
  font-size: 24px;
  background: rgb(8 168 138 / 12%);
  border: 1px solid rgb(8 168 138 / 24%);
  border-radius: 8px;
}

.credential-result__eyebrow {
  margin: 0;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.credential-result h2 {
  margin: 7px 0 0;
  font-family: var(--ac-font-display);
  font-size: 30px;
}

.credential-result__intro {
  margin: 10px auto 22px;
  color: var(--ac-muted);
  font-size: 14px;
}

.credential-result__values {
  margin: 0 0 18px;
  text-align: left;
  border-top: 1px solid var(--ac-line);
}

.credential-result__values > div {
  display: grid;
  grid-template-columns: 100px minmax(0, 1fr);
  gap: 18px;
  align-items: center;
  min-height: 52px;
  border-bottom: 1px solid var(--ac-line);
}

.credential-result__values dt {
  color: var(--ac-muted);
  font-size: 12px;
}

.credential-result__values dd {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  font-weight: 700;
}

.credential-result__values code {
  color: var(--ac-ink);
  font-family: var(--ac-font-code);
  font-size: 15px;
}

.credential-result__copy.ant-btn {
  flex: 0 0 auto;
  color: var(--ac-blue);
}

.credential-result__status {
  min-height: 20px;
  margin: 0 0 16px;
  color: var(--ac-muted);
  font-size: 12px;
}

:global(.initial-password-modal .ant-modal-content) {
  border-radius: 8px;
}

@media (max-width: 520px) {
  :global(.initial-password-modal .ant-modal) {
    width: calc(100% - 24px) !important;
    max-width: none;
  }

  .credential-result__values > div {
    grid-template-columns: 82px minmax(0, 1fr);
    gap: 10px;
  }
}
</style>
