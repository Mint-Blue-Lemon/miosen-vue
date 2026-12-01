import { shallowRef } from 'vue'

/**
 * 防重复点击 / 防重复提交
 *
 * 用法：
 * const { loading, run } = useSingleFlight()
 * await run(async () => { ... })
 */
export function useSingleFlight() {
  const loading = shallowRef(false)

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    if (loading.value) return undefined
    loading.value = true
    try {
      return await fn()
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    run,
  }
}
