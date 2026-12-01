<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { ElPagination } from 'element-plus'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  layout?: string
  pagerCount?: number
}>(), {
  layout: 'total, sizes, prev, pager, next, jumper',
  pagerCount: 7,
})

const compact = shallowRef(false)
let media: MediaQueryList | undefined
function syncViewport() { compact.value = media?.matches ?? false }

const layout = computed(() => compact.value
  ? props.layout.split(',').map(item => item.trim()).filter(item => item !== 'jumper').join(', ')
  : props.layout)

onMounted(() => {
  media = window.matchMedia('(max-width: 640px)')
  syncViewport()
  media.addEventListener('change', syncViewport)
})
onBeforeUnmount(() => media?.removeEventListener('change', syncViewport))
</script>

<template>
  <ElPagination
    v-bind="$attrs"
    class="app-pagination"
    :class="{ 'is-compact': compact, 'has-meta': /\b(total|sizes)\b/.test(layout) }"
    :layout="layout"
    :pager-count="compact ? 5 : props.pagerCount"
  />
</template>

<style scoped>
.app-pagination {
  max-width: 100%;
  min-width: 0;
  flex-wrap: wrap;
  row-gap: 10px;
}
.app-pagination.is-compact {
  justify-content: center;
}
.is-compact.has-meta::before {
  content: '';
  flex-basis: 100%;
  order: 1;
}
.is-compact :deep(.btn-prev),
.is-compact :deep(.el-pager),
.is-compact :deep(.btn-next) {
  order: 2;
}
.is-compact :deep(.el-pagination__sizes) {
  margin: 0 4px;
}
.is-compact :deep(.el-pagination__sizes .el-select) {
  width: 110px;
}
.is-compact :deep(.el-pagination__total) {
  margin: 0 6px;
}
</style>
