import { readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { getDictDataByType } from '@/api/management/dict'

export interface DictOption {
  label: string
  value: string
  listClass?: string
  cssClass?: string
  isDefault?: string
  status?: number
}

/** 全局字典缓存，避免重复请求。 */
const dictCache = new Map<string, { data: DictOption[]; timestamp: number }>()
const pendingRequests = new Map<string, Promise<DictOption[]>>()
const cacheRevision = shallowRef(0)
const CACHE_TTL = 5 * 60 * 1000 // 5 分钟

function fetchDict(type: string) {
  const pending = pendingRequests.get(type)
  if (pending) return pending

  const request = getDictDataByType(type)
    .then((res) => {
      const data = res.data as unknown
      if (!Array.isArray(data)) return []
      return data
        .filter(item => item && typeof item === 'object')
        .map((item: any) => ({
          ...item,
          label: String(item.label ?? ''),
          value: String(item.value ?? ''),
          status: item.status == null ? undefined : Number(item.status),
        })) as DictOption[]
    })
  pendingRequests.set(type, request)
  const cleanup = () => {
    if (pendingRequests.get(type) === request) pendingRequests.delete(type)
  }
  request.then(cleanup, cleanup)
  return request
}

/** 字典维护完成后使缓存失效。 */
export function invalidateDictCache(type?: string) {
  if (type) {
    dictCache.delete(type)
    pendingRequests.delete(type)
  } else {
    dictCache.clear()
    pendingRequests.clear()
  }
  cacheRevision.value += 1
}

/**
 * 加载并缓存字典数据的组合式函数。
 * @param type - 字典类型字符串或响应式取值函数
 */
export function useDict(type: MaybeRefOrGetter<string>) {
  const dictData = shallowRef<DictOption[]>([])
  const loading = shallowRef(false)
  const error = shallowRef('')
  let loadSequence = 0

  async function load(force = false) {
    const currentType = toValue(type)?.trim()
    const sequence = ++loadSequence
    const revision = cacheRevision.value
    error.value = ''
    if (!currentType) {
      dictData.value = []
      loading.value = false
      return
    }

    // 检查缓存
    const cached = dictCache.get(currentType)
    if (!force && cached && Date.now() - cached.timestamp < CACHE_TTL) {
      dictData.value = cached.data
      loading.value = false
      return
    }

    dictData.value = []
    loading.value = true
    try {
      const list = await fetchDict(currentType)
      if (sequence !== loadSequence || revision !== cacheRevision.value || currentType !== toValue(type)?.trim()) return
      dictData.value = list
      dictCache.set(currentType, { data: list, timestamp: Date.now() })
    } catch (cause) {
      if (sequence === loadSequence) {
        dictData.value = []
        error.value = cause instanceof Error && cause.message ? cause.message : '选项加载失败'
      }
    } finally {
      if (sequence === loadSequence) loading.value = false
    }
  }

  watch(
    [() => toValue(type), cacheRevision],
    () => void load(),
    { immediate: true },
  )

  return {
    dictData: readonly(dictData),
    loading: readonly(loading),
    error: readonly(error),
    refresh: () => load(true),
  }
}

/**
 * 按字典类型和值同步获取字典项（只从缓存读取）。
 */
export function getDictItem(type: string, value: string | number) {
  const cached = dictCache.get(type)
  if (!cached) return null
  return cached.data.find(d => d.value === String(value)) || null
}

/**
 * 预加载字典数据（应用启动时调用一次，适合常用字典）。
 */
export async function preloadDict(...types: string[]) {
  const revision = cacheRevision.value
  await Promise.all(types.map(async (type) => {
    const currentType = type?.trim()
    if (!currentType || dictCache.has(currentType)) return
    try {
      const list = await fetchDict(currentType)
      if (revision === cacheRevision.value) dictCache.set(currentType, { data: list, timestamp: Date.now() })
    } catch { /* 忽略预加载失败 */ }
  }))
}
