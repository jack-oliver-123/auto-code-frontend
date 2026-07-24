<script setup lang="ts">
import { reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'
import { ArrowRightOutlined } from '@ant-design/icons-vue'
import { useRoute, useRouter } from 'vue-router'

import '@/assets/auth-form.css'
import AuthShell from '@/components/user/AuthShell.vue'
import { loginUser as submitLogin } from '@/services/user'
import { useLoginUserStore } from '@/stores/loginUser'
import { getErrorMessage } from '@/utils/api'
import { getSafeRedirect } from '@/utils/navigation'
import { getUserDisplayName } from '@/utils/user'
import { validateAccountLength, validatePasswordLength } from '@/utils/validation'

const route = useRoute()
const router = useRouter()
const loginUserStore = useLoginUserStore()
const queryAccount = Array.isArray(route.query.account)
  ? route.query.account[0]
  : route.query.account

const formModel = reactive({
  userAccount: typeof queryAccount === 'string' ? queryAccount : '',
  userPassword: '',
})
const submitting = ref(false)
const submitError = ref('')

const rules: Record<string, Rule[]> = {
  userAccount: [
    { required: true, message: '请输入账号', trigger: 'blur' },
    { validator: validateAccountLength, trigger: 'blur' },
  ],
  userPassword: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { validator: validatePasswordLength, trigger: 'blur' },
  ],
}

async function handleSubmit() {
  submitError.value = ''
  submitting.value = true

  try {
    const loginUser = await submitLogin({
      userAccount: formModel.userAccount.trim(),
      userPassword: formModel.userPassword,
    })

    loginUserStore.setLoginUser(loginUser)
    message.success(`欢迎回来，${getUserDisplayName(loginUser)}`)
    const redirect = getSafeRedirect(route.query.redirect)

    if (loginUser.needChangePassword) {
      await router.replace({
        path: '/user/change-password',
        query: redirect === '/' ? undefined : { redirect },
      })
    } else {
      await router.replace(redirect)
    }
  } catch (error) {
    submitError.value = getErrorMessage(error, '登录失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthShell v-slot="{ setPhase }" mode="login">
    <div class="auth-form">
      <p class="auth-form__eyebrow">CONTINUE BUILDING</p>
      <h1 id="login-title">回到你的<br /><span>创作空间</span></h1>
      <p class="auth-form__intro">登录后继续上次的应用、数据与每一次修改。</p>

      <a-alert
        v-if="submitError"
        class="auth-form__alert"
        type="error"
        show-icon
        :message="submitError"
      />

      <a-form :model="formModel" :rules="rules" layout="vertical" @finish="handleSubmit">
        <a-form-item label="账号" name="userAccount">
          <a-input
            v-model:value="formModel.userAccount"
            autocomplete="username"
            placeholder="输入你的账号"
            :maxlength="256"
            @focus="setPhase('identity')"
          />
        </a-form-item>

        <a-form-item label="密码" name="userPassword">
          <a-input-password
            v-model:value="formModel.userPassword"
            autocomplete="current-password"
            placeholder="输入至少 8 位密码"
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
          <span>进入创作空间</span>
          <span class="auth-form__submit-arrow" aria-hidden="true">
            <ArrowRightOutlined />
          </span>
        </a-button>

        <p class="auth-form__hint">安全会话，不在浏览器保存密码</p>
      </a-form>
    </div>
  </AuthShell>
</template>
