<script setup lang="ts">
import { getUserRoleLabel } from '@/utils/user'

defineProps<{
  role?: string
}>()
</script>

<template>
  <span class="user-role-badge" :class="`user-role-badge--${role || 'unknown'}`">
    {{ getUserRoleLabel(role) }}
  </span>
</template>

<style scoped>
.user-role-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  min-height: 26px;
  padding: 0 9px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 999px;
}

.user-role-badge--admin {
  color: #075d50;
  background: rgb(8 207 169 / 14%);
  border: 1px solid rgb(8 181 151 / 20%);
}

.user-role-badge--user {
  color: #175bad;
  background: rgb(18 107 238 / 10%);
  border: 1px solid rgb(18 107 238 / 16%);
}

.user-role-badge--unknown {
  color: var(--ac-muted);
  background: #edf2f7;
  border: 1px solid var(--ac-line);
}
</style>
