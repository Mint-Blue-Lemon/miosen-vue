import { onBeforeUnmount, onMounted, readonly, shallowRef } from 'vue'

export function useMediaQuery(query: string) {
  const media = typeof window === 'undefined' ? undefined : window.matchMedia(query)
  const matches = shallowRef(media?.matches ?? false)
  const update = () => { matches.value = media?.matches ?? false }

  onMounted(() => {
    update()
    media?.addEventListener('change', update)
  })
  onBeforeUnmount(() => media?.removeEventListener('change', update))

  return readonly(matches)
}
