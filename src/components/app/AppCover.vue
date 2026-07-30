<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { getApplicationInitial, getSafeCoverUrl } from '@/utils/app'

const props = withDefaults(
  defineProps<{
    name?: string
    cover?: string
    eager?: boolean
  }>(),
  {
    name: '',
    cover: '',
    eager: false,
  },
)

const imageFailed = ref(false)
const coverUrl = computed(() => getSafeCoverUrl(props.cover))
const showImage = computed(() => !!coverUrl.value && !imageFailed.value)
const initial = computed(() => getApplicationInitial({ appName: props.name }))

watch(coverUrl, () => {
  imageFailed.value = false
})
</script>

<template>
  <div class="app-cover" :class="{ 'app-cover--fallback': !showImage }">
    <img
      v-if="showImage"
      :src="coverUrl"
      :alt="`${name || '应用'}封面`"
      :loading="eager ? 'eager' : 'lazy'"
      @error="imageFailed = true"
    />
    <span v-else aria-hidden="true">{{ initial }}</span>
  </div>
</template>

<style scoped>
.app-cover {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: #e4edf5;
}

.app-cover::before {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(to top, rgb(10 32 55 / 16%), transparent 34%);
  content: '';
  opacity: 0;
  pointer-events: none;
  transition: opacity 220ms ease;
}

.app-cover:hover::before {
  opacity: 1;
}

.app-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.app-cover:hover img {
  transform: scale(1.025);
}

.app-cover--fallback {
  display: grid;
  place-items: center;
  color: var(--ac-white);
  background:
    radial-gradient(circle at 74% 24%, rgb(91 226 199 / 34%), transparent 26%),
    radial-gradient(circle at 18% 88%, rgb(53 118 224 / 50%), transparent 36%),
    linear-gradient(135deg, #112f4f, #1c5684);
}

.app-cover--fallback::after {
  position: absolute;
  inset: 15px;
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 8px;
  content: '';
}

.app-cover--fallback span::after {
  display: block;
  width: 34px;
  height: 3px;
  margin: 12px auto 0;
  background: #73e4ce;
  content: '';
}

.app-cover span {
  position: relative;
  z-index: 2;
  font-family: var(--ac-font-display);
  font-size: 48px;
  font-weight: 650;
  line-height: 1;
  text-shadow: 0 8px 24px rgb(3 24 44 / 22%);
}

@media (prefers-reduced-motion: reduce) {
  .app-cover::before,
  .app-cover img {
    transition: none;
  }

  .app-cover:hover img {
    transform: none;
  }
}
</style>
