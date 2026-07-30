<script setup lang="ts">
import AppStatusBadge from '@/components/app/AppStatusBadge.vue'
import {
  getDeploymentStatus,
  getDeploymentStatusLabel,
  getGenerationStatus,
  getGenerationStatusLabel,
} from '@/utils/app'

defineProps<{
  app: {
    codeGenType?: string
    deployKey?: string
    deployUrl?: string
  }
  showFeatured?: boolean
}>()
</script>

<template>
  <div class="app-lifecycle-badges" aria-label="应用状态">
    <AppStatusBadge v-if="showFeatured" label="精选" tone="warning" />
    <AppStatusBadge
      :label="getGenerationStatusLabel(app)"
      :tone="getGenerationStatus(app) === 'ready' ? 'success' : 'progress'"
    />
    <AppStatusBadge
      :label="getDeploymentStatusLabel(app)"
      :tone="getDeploymentStatus(app) === 'deployed' ? 'success' : 'neutral'"
    />
  </div>
</template>

<style scoped>
.app-lifecycle-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}
</style>
