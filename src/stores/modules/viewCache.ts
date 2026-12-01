import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useViewCacheStore = defineStore('viewCache', () => {
  // 临时排除缓存的组件名集合（仅用于刷新）
  const excludeCachedViews = ref<Set<string>>(new Set())
  // 控制 router-view 是否渲染（刷新用）
  const renderRouteView = ref(true)

  const cacheExclude = computed(() => {
    const arr = Array.from(excludeCachedViews.value)
    return arr.length > 0 ? arr.join(',') : undefined
  })

  // 临时加入 exclude（刷新时调用）
  function addExcludeView(name: string) {
    if (name) excludeCachedViews.value.add(name)
  }

  // 从 exclude 移除（刷新完成后调用）
  function removeExcludeView(name: string) {
    if (name) excludeCachedViews.value.delete(name)
  }

  function clearAll() {
    excludeCachedViews.value.clear()
    renderRouteView.value = true
  }

  return {
    excludeCachedViews,
    renderRouteView,
    cacheExclude,
    addExcludeView,
    removeExcludeView,
    clearAll,
  }
})
