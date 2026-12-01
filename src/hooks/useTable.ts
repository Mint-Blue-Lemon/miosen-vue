import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { ElMessage } from 'element-plus'

interface TableOptions<T = any> {
  /** 返回分页数据的查询函数。 */
  fetchApi: (params: any) => Promise<ApiResponse>
  /** 初始分页大小。 */
  pageSize?: number
  /** 额外的默认查询参数。 */
  defaultParams?: Record<string, any>
  /** 写入表格前转换响应数据。 */
  transform?: (data: any) => T[]
  /** 是否在挂载时自动查询。 */
  immediate?: boolean
}

export function useTable<T = any>(options: TableOptions<T>) {
  const { fetchApi, pageSize = 10, defaultParams = {}, transform, immediate = true } = options

  const loading = shallowRef(false)
  const tableData = ref<T[]>([])
  const total = shallowRef(0)
  const errorMessage = shallowRef('')
  let requestSequence = 0

  const pagination = reactive({
    pageNum: 1,
    pageSize,
  })

  const queryParams = reactive<Record<string, any>>({ ...defaultParams })

  async function fetchData(): Promise<void> {
    const currentSequence = ++requestSequence
    loading.value = true
    errorMessage.value = ''
    try {
      const params = {
        ...queryParams,
        pageNum: pagination.pageNum,
        pageSize: pagination.pageSize,
      }
      const res = await fetchApi(params)
      if (currentSequence !== requestSequence) return
      const pageData = res.data
      const pageRows = Array.isArray(pageData?.records)
        ? pageData.records
        : Array.isArray(pageData?.list)
          ? pageData.list
          : null
      if (pageRows) {
        tableData.value = transform ? transform(pageRows) : pageRows
        total.value = Number(pageData.total) || 0
      } else if (Array.isArray(pageData)) {
        tableData.value = transform ? transform(pageData) : pageData
        total.value = pageData.length
      } else {
        tableData.value = []
        total.value = 0
      }

      const maxPage = Math.max(1, Math.ceil(total.value / pagination.pageSize))
      if (pagination.pageNum > maxPage) {
        pagination.pageNum = maxPage
        await fetchData()
      }
    } catch (error: any) {
      if (currentSequence !== requestSequence) return
      tableData.value = []
      total.value = 0
      errorMessage.value = error?.message || '加载数据失败'
      ElMessage.error(errorMessage.value)
    } finally {
      if (currentSequence === requestSequence) loading.value = false
    }
  }

  function search(): Promise<void> {
    pagination.pageNum = 1
    return fetchData()
  }

  function reset(): Promise<void> {
    Object.keys(queryParams).forEach(key => {
      if (key in defaultParams) {
        queryParams[key] = defaultParams[key]
      } else {
        queryParams[key] = ''
      }
    })
    pagination.pageNum = 1
    return fetchData()
  }

  function handleSizeChange(size: number): Promise<void> {
    pagination.pageSize = size
    pagination.pageNum = 1
    return fetchData()
  }

  function handleCurrentChange(page: number): Promise<void> {
    pagination.pageNum = page
    return fetchData()
  }

  const hasData = computed(() => tableData.value.length > 0)

  if (immediate) {
    onMounted(() => fetchData())
  }

  return {
    loading,
    tableData,
    total,
    errorMessage,
    hasData,
    pagination,
    queryParams,
    fetchData,
    search,
    reset,
    handleSizeChange,
    handleCurrentChange,
  }
}
