import { defineStore } from 'pinia'
import { shallowRef, computed } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const requestCount = shallowRef(0)

  const globalLoading = computed(() => requestCount.value > 0)

  function startRequest() {
    requestCount.value += 1
  }

  function finishRequest() {
    requestCount.value = Math.max(0, requestCount.value - 1)
  }

  function resetLoading() {
    requestCount.value = 0
  }

  return {
    requestCount,
    globalLoading,
    startRequest,
    finishRequest,
    resetLoading,
  }
})
