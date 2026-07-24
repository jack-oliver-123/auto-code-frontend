<script setup lang="ts">
import { computed } from 'vue'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import { RouterView, useRoute } from 'vue-router'

import BasicLayout from '@/layouts/BasicLayout.vue'

const route = useRoute()
const isStandalonePage = computed(() => route.meta.layout === 'standalone')

const theme = {
  token: {
    colorPrimary: '#126bee',
    colorInfo: '#126bee',
    colorSuccess: '#08b99b',
    colorError: '#d94a4a',
    colorText: '#10233f',
    colorTextSecondary: '#62738a',
    colorBorder: '#dbe6f2',
    borderRadius: 8,
    fontFamily: "Aptos, 'PingFang SC', 'Microsoft YaHei', sans-serif",
  },
}
</script>

<template>
  <a-config-provider :locale="zhCN" :theme="theme">
    <RouterView v-if="isStandalonePage" />
    <BasicLayout v-else />
  </a-config-provider>
</template>
