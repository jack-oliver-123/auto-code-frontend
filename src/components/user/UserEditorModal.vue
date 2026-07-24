<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { FormInstance } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'

import { getSafeAvatarUrl, getUserDisplayName, getUserInitial, userRoleOptions } from '@/utils/user'
import type { UserEditableSource, UserEditorValues } from '@/utils/user'
import { validateAccountLength } from '@/utils/validation'

const props = defineProps<{
  open: boolean
  mode: 'create' | 'edit'
  user?: UserEditableSource | null
  confirmLoading?: boolean
  lockRole?: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  submit: [value: UserEditorValues]
}>()

const formRef = ref<FormInstance>()
const formModel = reactive<UserEditorValues>({
  userAccount: '',
  userName: '',
  userAvatar: '',
  userProfile: '',
  userRole: 'user',
})

const title = computed(() => (props.mode === 'create' ? '创建用户' : '编辑用户'))
const avatarUrl = computed(() => getSafeAvatarUrl(formModel.userAvatar))

const rules = computed<Record<string, Rule[]>>(() => ({
  userAccount:
    props.mode === 'create'
      ? [
          { required: true, message: '请输入账号', trigger: 'blur' },
          { validator: validateAccountLength, trigger: 'blur' },
          { max: 256, message: '账号不能超过 256 个字符', trigger: 'blur' },
        ]
      : [],
  userName: [{ max: 256, message: '昵称不能超过 256 个字符', trigger: 'blur' }],
  userAvatar: [
    { max: 1024, message: '头像链接不能超过 1024 个字符', trigger: 'blur' },
    {
      validator: async (_rule, value: string) => {
        if (value && !getSafeAvatarUrl(value.trim())) {
          throw new Error('请输入以 http:// 或 https:// 开头的头像链接')
        }
      },
      trigger: 'blur',
    },
  ],
  userProfile: [{ max: 512, message: '简介不能超过 512 个字符', trigger: 'blur' }],
  userRole: [{ required: true, message: '请选择角色', trigger: 'change' }],
}))

function resetForm() {
  Object.assign(formModel, {
    userAccount: props.user?.userAccount || '',
    userName: props.user?.userName || '',
    userAvatar: props.user?.userAvatar || '',
    userProfile: props.user?.userProfile || '',
    userRole: props.user?.userRole === 'admin' ? 'admin' : 'user',
  } satisfies UserEditorValues)

  void nextTick(() => formRef.value?.clearValidate())
}

async function handleOk() {
  try {
    await formRef.value?.validate()
    emit('submit', {
      userAccount: formModel.userAccount.trim(),
      userName: formModel.userName.trim(),
      userAvatar: formModel.userAvatar.trim(),
      userProfile: formModel.userProfile.trim(),
      userRole: formModel.userRole,
    })
  } catch {
    // Ant Design renders field-level validation messages.
  }
}

function handleCancel() {
  if (!props.confirmLoading) {
    emit('update:open', false)
  }
}

watch(
  () => [props.open, props.mode, props.user] as const,
  ([open]) => {
    if (open) {
      resetForm()
    }
  },
  { immediate: true },
)
</script>

<template>
  <a-modal
    :open="open"
    :title="title"
    :width="620"
    :confirm-loading="confirmLoading"
    :mask-closable="!confirmLoading"
    :closable="!confirmLoading"
    ok-text="保存用户"
    cancel-text="取消"
    wrap-class-name="user-editor-modal"
    @ok="handleOk"
    @cancel="handleCancel"
  >
    <div class="user-editor__identity">
      <a-avatar class="user-editor__avatar" :size="52" :src="avatarUrl">
        {{ getUserInitial(formModel) }}
      </a-avatar>
      <div>
        <small>{{ mode === 'create' ? 'NEW IDENTITY' : 'EDIT IDENTITY' }}</small>
        <strong>{{ getUserDisplayName(formModel) }}</strong>
        <span>{{ formModel.userAccount ? `@${formModel.userAccount}` : '等待填写账号' }}</span>
      </div>
    </div>

    <a-alert
      v-if="mode === 'create'"
      class="user-editor__notice"
      type="info"
      show-icon
      message="系统会生成一次性初始密码。创建成功后请立即保存，关闭提示后将无法再次查看。"
    />

    <a-form ref="formRef" :model="formModel" :rules="rules" layout="vertical">
      <div class="user-editor__grid">
        <a-form-item label="账号" name="userAccount">
          <a-input
            v-model:value="formModel.userAccount"
            :disabled="mode === 'edit'"
            :maxlength="256"
            placeholder="至少 4 个字符"
          />
        </a-form-item>

        <a-form-item label="昵称" name="userName">
          <a-input v-model:value="formModel.userName" :maxlength="256" placeholder="例如：陈默" />
        </a-form-item>
      </div>

      <a-form-item label="头像链接" name="userAvatar">
        <a-input
          v-model:value="formModel.userAvatar"
          :maxlength="1024"
          placeholder="https://example.com/avatar.png"
        />
      </a-form-item>

      <a-form-item label="个人简介" name="userProfile">
        <a-textarea
          v-model:value="formModel.userProfile"
          :maxlength="512"
          :auto-size="{ minRows: 3, maxRows: 5 }"
          show-count
          placeholder="用一句话说明这个账号的职责"
        />
      </a-form-item>

      <a-form-item label="角色" name="userRole">
        <a-radio-group v-model:value="formModel.userRole" :disabled="lockRole" button-style="solid">
          <a-radio-button
            v-for="option in userRoleOptions"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </a-radio-button>
        </a-radio-group>
        <p v-if="lockRole" class="user-editor__role-note">
          为避免当前会话失效，不能在这里修改自己的角色。
        </p>
      </a-form-item>
    </a-form>
  </a-modal>
</template>

<style scoped>
.user-editor__identity {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 20px;
  padding: 14px;
  background: #f6f9fd;
  border: 1px solid var(--ac-line);
  border-radius: 8px;
}

.user-editor__avatar {
  color: var(--ac-white);
  font-family: var(--ac-font-display);
  font-weight: 700;
  background: linear-gradient(145deg, var(--ac-blue), var(--ac-cyan));
}

.user-editor__identity div {
  display: grid;
  min-width: 0;
}

.user-editor__identity small {
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.user-editor__identity strong {
  margin-top: 3px;
  overflow: hidden;
  font-size: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-editor__identity span {
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 11px;
}

.user-editor__notice {
  margin-bottom: 20px;
}

.user-editor__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.user-editor__role-note {
  margin: 8px 0 0;
  color: var(--ac-muted);
  font-size: 12px;
}

:global(.user-editor-modal .ant-modal-content) {
  padding: 24px;
  border-radius: 8px;
}

:global(.user-editor-modal .ant-modal-title) {
  font-family: var(--ac-font-display);
  font-size: 22px;
}

:global(.user-editor-modal .ant-input),
:global(.user-editor-modal .ant-input-affix-wrapper) {
  min-height: 42px;
  border-radius: 8px;
}

@media (max-width: 600px) {
  .user-editor__grid {
    grid-template-columns: 1fr;
    gap: 0;
  }

  :global(.user-editor-modal .ant-modal) {
    width: calc(100% - 24px) !important;
    max-width: none;
    margin: 12px auto;
    padding-bottom: 12px;
  }
}
</style>
