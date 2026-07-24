<script setup lang="ts">
import { reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'
import { ArrowRightOutlined } from '@ant-design/icons-vue'
import { useRoute, useRouter } from 'vue-router'

import '@/assets/auth-form.css'
import AuthShell from '@/components/user/AuthShell.vue'
import { registerUser } from '@/services/user'
import { getErrorMessage } from '@/utils/api'
import { getSafeRedirect } from '@/utils/navigation'
import {
  validateAccountLength,
  validateMatchingPassword,
  validatePasswordLength,
} from '@/utils/validation'

const route = useRoute()
const router = useRouter()

const formModel = reactive({
  userAccount: '',
  userPassword: '',
  checkPassword: '',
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
  checkPassword: [
    { required: true, message: '请再次输入密码', trigger: 'blur' },
    {
      validator: async (_rule, value: string) => {
        await validateMatchingPassword(value, formModel.userPassword)
      },
      trigger: ['blur', 'change'],
    },
  ],
}

async function handleSubmit() {
  submitError.value = ''
  submitting.value = true

  try {
    await registerUser({
      userAccount: formModel.userAccount.trim(),
      userPassword: formModel.userPassword,
      checkPassword: formModel.checkPassword,
    })

    message.success('账号已创建，请登录')
    const query: Record<string, string> = { account: formModel.userAccount.trim() }

    if (route.query.redirect) {
      query.redirect = getSafeRedirect(route.query.redirect)
    }

    await router.replace({ path: '/user/login', query })
  } catch (error) {
    submitError.value = getErrorMessage(error, '注册失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthShell v-slot="{ setPhase }" mode="register">
    <div class="auth-form">
      <p class="auth-form__eyebrow">START BUILDING</p>
      <h1 id="register-title">创建你的<br /><span>创作空间</span></h1>
      <p class="auth-form__intro">用一个账号保存你的想法、应用和每一次迭代。</p>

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
            placeholder="至少 4 个字符"
            :maxlength="256"
            @focus="setPhase('identity')"
          />
        </a-form-item>

        <a-form-item label="密码" name="userPassword">
          <a-input-password
            v-model:value="formModel.userPassword"
            autocomplete="new-password"
            placeholder="至少 8 个字符"
            @focus="setPhase('secure')"
          />
        </a-form-item>

        <a-form-item label="确认密码" name="checkPassword">
          <a-input-password
            v-model:value="formModel.checkPassword"
            autocomplete="new-password"
            placeholder="再次输入密码"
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
          <span>创建账号并继续</span>
          <span class="auth-form__submit-arrow" aria-hidden="true">
            <ArrowRightOutlined />
          </span>
        </a-button>

        <p class="auth-form__hint">账号创建后即可登录，管理权限由管理员授予</p>
      </a-form>
    </div>
  </AuthShell>
</template>
