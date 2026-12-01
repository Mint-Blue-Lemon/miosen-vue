declare interface AnyObj {
  [key: string]: any
}

declare interface ApiResponse<T = any> {
  code: number
  msg?: string
  data: T
}

declare interface PageResult<T = any> {
  records: T[]
  total: number
  pageNum: number
  pageSize: number
}

declare interface PageQuery {
  pageNum: number
  pageSize: number
  [key: string]: any
}
