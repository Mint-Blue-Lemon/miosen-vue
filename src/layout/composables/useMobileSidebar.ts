import { onBeforeUnmount, onMounted, readonly, shallowRef, watch } from 'vue'

const MOBILE_SIDEBAR_QUERY = '(max-width: 768px)'

export function useMobileSidebar() {
  const isMobile = shallowRef(
    typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia(MOBILE_SIDEBAR_QUERY).matches,
  )
  const mobileSidebarOpen = shallowRef(false)
  let mediaQuery: MediaQueryList | undefined

  function syncMobileMode(event: MediaQueryListEvent | MediaQueryList) {
    isMobile.value = event.matches
  }

  function toggleMobileSidebar() {
    mobileSidebarOpen.value = !mobileSidebarOpen.value
  }

  function closeMobileSidebar() {
    mobileSidebarOpen.value = false
  }

  watch(isMobile, mobile => {
    if (!mobile) closeMobileSidebar()
  })

  onMounted(() => {
    if (typeof window.matchMedia !== 'function') return
    mediaQuery = window.matchMedia(MOBILE_SIDEBAR_QUERY)
    syncMobileMode(mediaQuery)
    mediaQuery.addEventListener('change', syncMobileMode)
  })

  onBeforeUnmount(() => {
    mediaQuery?.removeEventListener('change', syncMobileMode)
  })

  return {
    isMobile: readonly(isMobile),
    mobileSidebarOpen: readonly(mobileSidebarOpen),
    toggleMobileSidebar,
    closeMobileSidebar,
  }
}
