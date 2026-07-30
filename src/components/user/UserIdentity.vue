<script setup lang="ts">
import { getSafeAvatarUrl, getUserDisplayName, getUserInitial } from '@/utils/user'
import type { UserRecord } from '@/utils/user'

withDefaults(
  defineProps<{
    user: UserRecord
    current?: boolean
    size?: number
  }>(),
  { current: false, size: 40 },
)
</script>

<template>
  <div class="user-identity">
    <a-avatar
      class="user-identity__avatar"
      :size="size"
      :src="getSafeAvatarUrl(user.userAvatar)"
      :alt="`${getUserDisplayName(user)}的头像`"
    >
      {{ getUserInitial(user) }}
    </a-avatar>
    <div>
      <strong>
        {{ getUserDisplayName(user) }}
        <span v-if="current">当前账号</span>
      </strong>
      <small>@{{ user.userAccount || '-' }}</small>
    </div>
  </div>
</template>

<style scoped>
.user-identity {
  display: flex;
  gap: 11px;
  align-items: center;
  min-width: 0;
}

.user-identity__avatar {
  flex: 0 0 auto;
  color: var(--ac-white);
  font-family: var(--ac-font-display);
  font-weight: 700;
  background: linear-gradient(145deg, var(--ac-blue), var(--ac-cyan));
}

.user-identity > div {
  display: grid;
  min-width: 0;
}

.user-identity strong {
  display: flex;
  gap: 7px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-identity strong span {
  padding: 2px 6px;
  color: var(--ac-blue);
  font-family: var(--ac-font-code);
  font-size: 8px;
  background: rgb(18 107 238 / 9%);
  border-radius: 999px;
}

.user-identity small {
  margin-top: 3px;
  overflow: hidden;
  color: var(--ac-muted);
  font-family: var(--ac-font-code);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
