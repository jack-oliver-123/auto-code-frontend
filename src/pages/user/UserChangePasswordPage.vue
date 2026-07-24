<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ArrowRightOutlined } from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'
import { useRoute, useRouter } from 'vue-router'

import '@/assets/auth-form.css'
import AuthShell from '@/components/user/AuthShell.vue'
import { changeUserPassword } from '@/services/user'
import { useLoginUserStore } from '@/stores/loginUser'
import { getErrorMessage } from '@/utils/api'
import { getSafeRedirect } from '@/utils/navigation'
import {
  validateDifferentPassword,
  validateMatchingPassword,
  validatePasswordLength,
} from '@/utils/validation'

const route = useRoute()
const router = useRouter()
const loginUserStore = useLoginUserStore()

const formModel = reactive({
  oldPassword: '',
  newPassword: '',
  checkPassword: '',
})
const submitting = ref(false)
const submitError = ref('')

const rules = computed<Record<string, Rule[]>>(() => ({
  oldPassword: [
    { required: true, message: '请输入初始密码', trigger: 'blur' },
    { validator: validatePasswordLength, trigger: 'blur' },
  ],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { validator: validatePasswordLength, trigger: 'blur' },
    {
      validator: async (_rule, value: string) => {
        await validateDifferentPassword(value, formModel.oldPassword)
      },
      trigger: ['blur', 'change'],
    },
  ],
  checkPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    { validator: validatePasswordLength, trigger: 'blur' },
    {
      validator: async (_rule, value: string) => {
        await validateMatchingPassword(value, formModel.newPassword, '两次输入的新密码不一致')
      },
      trigger: ['blur', 'change'],
    },
  ],
}))

async function handleSubmit() {
  if (submitting.value) {
    return
  }

  submitError.value = ''
  submitting.value = true

  try {
    await changeUserPassword({
      oldPassword: formModel.oldPassword,
      newPassword: formModel.newPassword,
      checkPassword: formModel.checkPassword,
    })
  } catch (error) {
    submitError.value = getErrorMessage(error, '修改密码失败，请稍后重试')
    submitting.value = false
    return
  }

  formModel.oldPassword = ''
  formModel.newPassword = ''
  formModel.checkPassword = ''

  const redirect = getSafeRedirect(route.query.redirect)
  const loginUser = loginUserStore.currentUser
  const navigationTarget = loginUser
    ? redirect
    : {
        path: '/user/login',
        query: redirect === '/' ? undefined : { redirect },
      }

  if (!loginUser) {
    loginUserStore.clearLoginUser()
    message.success('密码已更新，请使用新密码重新登录')
  } else {
    loginUserStore.setLoginUser({ ...loginUser, needChangePassword: false })
    message.success('密码已更新')
  }

  try {
    await router.replace(navigationTarget)
  } catch (error) {
    submitError.value = getErrorMessage(error, '密码已更新，但页面跳转失败，请手动返回首页')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthShell v-slot="{ setPhase }" mode="password">
    <div class="auth-form password-form">
      <p class="auth-form__eyebrow">SECURE YOUR WORKSPACE</p>
      <h1 id="password-title">先更新<br /><span>初始密码</span></h1>
      <p class="auth-form__intro">
        管理员分配的密码仅用于首次登录。设置只有你知道的新密码后，当前会话会继续进入工作台。
      </p>

      <a-alert
        v-if="submitError"
        class="auth-form__alert"
        type="error"
        show-icon
        :message="submitError"
      />

      <a-form :model="formModel" :rules="rules" layout="vertical" @finish="handleSubmit">
        <a-form-item label="初始密码" name="oldPassword">
          <a-input-password
            v-model:value="formModel.oldPassword"
            autocomplete="current-password"
            placeholder="输入管理员提供的初始密码"
            @focus="setPhase('secure')"
          />
        </a-form-item>

        <a-form-item label="新密码" name="newPassword">
          <a-input-password
            v-model:value="formModel.newPassword"
            autocomplete="new-password"
            placeholder="至少 8 个字符"
            @focus="setPhase('secure')"
          />
        </a-form-item>

        <a-form-item label="确认新密码" name="checkPassword">
          <a-input-password
            v-model:value="formModel.checkPassword"
            autocomplete="new-password"
            placeholder="再次输入新密码"
            @focus="setPhase('secure')"
          />
        </a-form-item>

        <a-button
          class="auth-form__submit"
          type="primary"
          html-type="submit"
          block
          :loading="submitting"
        >
          <span>更新密码并继续</span>
          <span class="auth-form__submit-arrow" aria-hidden="true">
            <ArrowRightOutlined />
          </span>
        </a-button>

        <p class="auth-form__hint">新密码不会写入浏览器存储</p>
      </a-form>
    </div>
  </AuthShell>
</template>

<style scoped>
.password-form :deep(.ant-form-item) {
  margin-bottom: 15px;
}
</style>
