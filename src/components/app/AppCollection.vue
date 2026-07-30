<script setup lang="ts">
import AppCard from '@/components/app/AppCard.vue'
import AppState from '@/components/app/AppState.vue'
import type { ApplicationCreator, ApplicationRecord } from '@/utils/app'

withDefaults(
  defineProps<{
    eyebrow: string
    title: string
    description?: string
    searchValue: string
    searchPlaceholder?: string
    records: ApplicationRecord[]
    current: number
    pageSize: number
    total: number
    loading?: boolean
    error?: string
    owner?: boolean
    creator?: ApplicationCreator
    deletingId?: string
    emptyTitle: string
    emptyDescription: string
  }>(),
  {
    description: '',
    searchPlaceholder: '按应用名称查找',
    loading: false,
    error: '',
    owner: false,
    deletingId: '',
  },
)

const emit = defineEmits<{
  'update:searchValue': [value: string]
  search: []
  reset: []
  retry: []
  pageChange: [page: number, pageSize: number]
  open: [app: ApplicationRecord]
  edit: [app: ApplicationRecord]
  delete: [app: ApplicationRecord]
}>()

const showTotal = (total: number) => `共 ${total} 个应用`
</script>

<template>
  <section class="app-collection" :class="{ 'app-collection--owner': owner }" :aria-busy="loading">
    <header class="app-collection__header">
      <div class="app-collection__heading">
        <div class="app-collection__eyebrow">
          <p>{{ eyebrow }}</p>
          <span v-if="total > 0">{{ total }} ITEMS</span>
        </div>
        <h2>{{ title }}</h2>
        <span v-if="description">{{ description }}</span>
      </div>

      <form class="app-collection__search" role="search" @submit.prevent="emit('search')">
        <a-input
          :value="searchValue"
          :placeholder="searchPlaceholder"
          allow-clear
          :aria-label="`${title}名称筛选`"
          @update:value="emit('update:searchValue', $event)"
          @press-enter="emit('search')"
        />
        <a-button html-type="submit" :loading="loading">查询</a-button>
        <a-button v-if="searchValue" type="text" @click="emit('reset')">重置</a-button>
      </form>
    </header>

    <AppState
      v-if="error && !records.length"
      kind="error"
      title="加载失败"
      :description="error"
      action-label="重新加载"
      @action="emit('retry')"
    />
    <AppState
      v-else-if="loading && !records.length"
      kind="loading"
      title="正在读取应用"
      description="结果很快就会出现。"
    />
    <AppState
      v-else-if="!records.length"
      kind="empty"
      :title="emptyTitle"
      :description="emptyDescription"
    />

    <template v-else>
      <a-alert
        v-if="error"
        class="app-collection__alert"
        type="error"
        show-icon
        :message="error"
        action="保留当前结果，可重新加载"
      />
      <div class="app-collection__grid">
        <AppCard
          v-for="app in records"
          :key="app.id"
          :app="app"
          :owner="owner"
          :creator="creator"
          :deleting="deletingId === app.id"
          @open="emit('open', $event)"
          @edit="emit('edit', $event)"
          @delete="emit('delete', $event)"
        />
      </div>
    </template>

    <footer v-if="total > 0" class="app-collection__pagination">
      <a-pagination
        :current="current"
        :page-size="pageSize"
        :total="total"
        :show-total="showTotal"
        :show-size-changer="false"
        @change="emit('pageChange', $event, pageSize)"
      />
    </footer>
  </section>
</template>

<style scoped>
.app-collection {
  min-width: 0;
}

.app-collection + .app-collection {
  padding-top: clamp(52px, 7vw, 88px);
  border-top: 1px solid var(--ac-line);
}

.app-collection__header {
  display: flex;
  gap: 32px;
  align-items: end;
  justify-content: space-between;
  margin-bottom: 28px;
}

.app-collection__heading {
  min-width: 0;
}

.app-collection__eyebrow {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 18px;
}

.app-collection__eyebrow p {
  margin: 0;
  color: var(--ac-blue-deep);
  font-family: var(--ac-font-code);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.13em;
}

.app-collection__eyebrow p::before {
  display: inline-block;
  width: 18px;
  height: 2px;
  margin-right: 8px;
  vertical-align: middle;
  background: var(--ac-green);
  content: '';
}

.app-collection__eyebrow span {
  color: #8494a7;
  font-family: var(--ac-font-code);
  font-size: 8px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.08em;
}

.app-collection__header h2 {
  margin: 8px 0 0;
  font-family: var(--ac-font-display);
  font-size: clamp(30px, 3vw, 42px);
  font-weight: 650;
  line-height: 1.06;
  letter-spacing: -0.03em;
}

.app-collection__heading > span {
  display: block;
  margin-top: 8px;
  color: var(--ac-muted);
  font-size: 12px;
  line-height: 1.65;
}

.app-collection__search {
  display: grid;
  grid-template-columns: minmax(190px, 260px) auto auto;
  gap: 6px;
  flex: 0 0 auto;
  align-items: center;
  padding: 5px;
  background: var(--ac-white);
  border: 1px solid var(--ac-line);
  border-radius: 8px;
  box-shadow: 0 10px 30px rgb(21 57 93 / 6%);
}

.app-collection__search :deep(.ant-input-affix-wrapper) {
  height: 38px;
  background: #f6f8fb;
  border: 0;
  border-radius: 8px;
  box-shadow: none;
}

.app-collection__search .ant-btn {
  height: 38px;
  padding-inline: 15px;
  font-weight: 650;
  border-radius: 8px;
  box-shadow: none;
}

.app-collection__search .ant-btn[type='submit'] {
  color: var(--ac-white);
  background: #12304f;
  border-color: #12304f;
}

.app-collection__search .ant-btn[type='submit']:not(:disabled):hover {
  background: var(--ac-blue-deep);
  border-color: var(--ac-blue-deep);
}

.app-collection__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(22px, 2.4vw, 34px) 18px;
}

.app-collection__alert {
  margin-bottom: 18px;
  border-radius: 8px;
}

.app-collection__pagination {
  display: flex;
  justify-content: flex-end;
  min-height: 58px;
  margin-top: 32px;
  padding-top: 20px;
  overflow-x: auto;
  border-top: 1px solid var(--ac-line);
}

.app-collection__pagination :deep(.ant-pagination-item),
.app-collection__pagination :deep(.ant-pagination-prev button),
.app-collection__pagination :deep(.ant-pagination-next button) {
  border-radius: 8px;
}

@media (max-width: 1020px) {
  .app-collection__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 780px) {
  .app-collection__header {
    align-items: stretch;
    flex-direction: column;
  }

  .app-collection__search {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }
}

@media (max-width: 560px) {
  .app-collection__header h2 {
    font-size: 30px;
  }

  .app-collection__search {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .app-collection__search .ant-btn[type='button'] {
    grid-column: 1 / -1;
  }

  .app-collection__grid {
    grid-template-columns: 1fr;
  }

  .app-collection__pagination {
    justify-content: center;
  }

  .app-collection__pagination :deep(.ant-pagination-total-text) {
    display: none;
  }
}
</style>
