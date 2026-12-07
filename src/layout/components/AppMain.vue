<template>
  <div class="app-main" :class="{ 'full-width': appStore.contentFullWidth }">
    <GlobalActivityBar :active="routeLoading || uiStore.globalLoading" />
    <router-view v-slot="{ Component, route }">
      <transition
        :name="transitionName"
        mode="out-in"
        @before-leave="routeLoading = true"
        @after-enter="routeLoading = false"
        @enter-cancelled="routeLoading = false"
      >
        <keep-alive :exclude="viewCacheStore.cacheExclude" v-if="viewCacheStore.renderRouteView && !route.meta.noCache">
          <component :is="Component" />
        </keep-alive>
        <component v-else-if="viewCacheStore.renderRouteView" :is="Component" />
      </transition>
    </router-view>
    <footer v-if="appStore.showFooter" class="app-footer">
      <span>Miosen Core</span>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useAppStore, useUiStore } from '@/stores'
import { useViewCacheStore } from '@/stores/modules/viewCache'
import GlobalActivityBar from '@/components/common/GlobalActivityBar.vue'

const appStore = useAppStore()
const uiStore = useUiStore()
const viewCacheStore = useViewCacheStore()
const routeLoading = shallowRef(false)

const transitionName = computed(() => {
  if (!appStore.enableAnimation) return ''
  return appStore.animationType
})
</script>

<style scoped>
.app-main {
  flex: 1;
  padding: var(--page-gap);
  overflow-y: auto;
  background: var(--content-bg);
  display: flex;
  flex-direction: column;
}

.app-main.full-width {
  padding: 0;
}

.app-footer {
  text-align: center;
  padding: 16px 0;
  margin-top: auto;
  font-size: 12px;
  color: var(--text-secondary);
  border-top: 1px solid var(--border-light);
}

@media (max-width: 768px) {
  .app-main {
    padding: 14px;
  }
}
</style>
