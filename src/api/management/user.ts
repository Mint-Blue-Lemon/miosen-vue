import request from '@/utils/request'

export interface UserRecord {
  id: number
  tenantId?: number
  tenantName?: string
  username: string
  nickname: string
  role: string
  roleFlags?: string[]
  deptIds?: number[]
  email: string
  phone: string
  totalPoints: number
  gender: string
  birthday: string
  address: string
  avatar?: string
  avatarUrl?: string
  version?: number
  createTime?: string
}

export interface UserQueryParams {
  pageNum: number
  pageSize: number
  tenantId?: number
  deptId?: number
  username?: string
  nickname?: string
  phone?: string
}

export type UserExportFilters = Pick<UserQueryParams, 'tenantId' | 'deptId' | 'username' | 'nickname' | 'phone'>

export interface UserSavePayload {
  id?: number
  tenantId?: number
  /** 所属部门；新增/编辑用户时维护 sys_user_dept。传 0 表示解除部门关联。 */
  deptId?: number
  username: string
  /** 仅新增用户使用，编辑时由后端忽略。 */
  password?: string
  nickname: string
  role: string
  email: string
  phone: string
  totalPoints: string
  gender: string
  birthday: string
  address: string
  version?: number
}

/**
 * 个人中心可修改字段。
 *
 * 后端 `/management/user/profile` 只接受这些字段：id / username / role / deptId / tenantId
 * 等权限相关字段一律由后端从登录态推导，即便前端传了也会被忽略。
 */
export interface UserProfileUpdatePayload {
  nickname: string
  email: string
  phone: string
  gender?: string
  birthday?: string
  address?: string
  avatarUrl?: string
}

export interface RoleOption {
  name: string
  flag: string
}

export interface UserPageResult {
  records: UserRecord[]
  list?: UserRecord[]
  total: number
}

type UnknownRecord = Record<string, unknown>

function asRecord(value: unknown): UnknownRecord | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as UnknownRecord
    : undefined
}

function getPageCandidates(value: unknown): UnknownRecord[] {
  const root = asRecord(value)
  if (!root) return []

  const data = asRecord(root.data)
  const page = asRecord(root.page)
  const result = asRecord(root.result)
  const nestedData = asRecord(data?.data)
  const nestedPage = asRecord(data?.page)
  const nestedResult = asRecord(data?.result)

  return [root, data, page, result, nestedData, nestedPage, nestedResult]
    .filter((candidate): candidate is UnknownRecord => Boolean(candidate))
}

function getPageRows(page: UnknownRecord): UserRecord[] | undefined {
  for (const key of ['records', 'list', 'rows', 'items']) {
    const rows = page[key]
    if (Array.isArray(rows)) return rows as UserRecord[]
  }
  return undefined
}

function getPageTotal(page: UnknownRecord): number | undefined {
  for (const key of ['total', 'totalCount', 'count']) {
    const total = Number(page[key])
    if (Number.isFinite(total) && total >= 0) return total
  }
  return undefined
}

/**
 * 兼容旧部署使用的 MyBatis-Plus 原始分页结构和网关响应包装。
 */
export function normalizeUserPage(value: unknown): UserPageResult | undefined {
  if (Array.isArray(value)) return { records: value as UserRecord[], total: value.length }

  const root = asRecord(value)
  if (Array.isArray(root?.data)) {
    const records = root.data as UserRecord[]
    return { records, total: getPageTotal(root) ?? records.length }
  }

  const candidates = getPageCandidates(value)
  for (const page of candidates) {
    const records = getPageRows(page)
    if (!records) continue

    const total = getPageTotal(page)
      ?? candidates.map(getPageTotal).find((candidate): candidate is number => candidate !== undefined)
      ?? records.length
    return { records, total }
  }
  return undefined
}

export interface AdminPasswordUpdatePayload {
  id: number
  password: string
}

export interface SelfPasswordUpdatePayload {
  oldPassword: string
  newPassword: string
}

export type PasswordUpdatePayload = AdminPasswordUpdatePayload | SelfPasswordUpdatePayload

export function hasRequiredTenant(tenantId: number | undefined): tenantId is number {
  return typeof tenantId === 'number' && tenantId > 0
}

export function getUserPage(params: UserQueryParams): Promise<ApiResponse<UserPageResult>> {
  return request({ url: '/management/user/page', method: 'get', params })
}

export function getUserList(): Promise<ApiResponse<UserRecord[]>> {
  return request({ url: '/management/user', method: 'get' })
}

export function getUserById(id: number): Promise<ApiResponse<UserRecord>> {
  return request({ url: `/management/user/${id}`, method: 'get' })
}

export function saveUser(data: UserSavePayload): Promise<ApiResponse<boolean>> {
  return request({ url: '/management/user', method: 'post', data, meta: { silent: true } })
}

export function updateProfile(data: UserProfileUpdatePayload): Promise<ApiResponse<boolean>> {
  // 只提交本人可改字段；早期版本误用 POST /management/user（管理员改人接口），普通用户会被 403。
  const payload = {
    nickname: data.nickname,
    email: data.email,
    phone: data.phone,
    gender: data.gender,
    birthday: data.birthday,
    address: data.address,
    avatarUrl: data.avatarUrl,
  }
  return request({ url: '/management/user/profile', method: 'post', data: payload, meta: { silent: true } })
}

export function deleteUser(id: number): Promise<ApiResponse<boolean>> {
  return request({ url: `/management/user/${id}`, method: 'delete' })
}

export function deleteUserBatch(ids: number[]): Promise<ApiResponse<boolean>> {
  return request({ url: '/management/user/del/batch', method: 'post', data: ids })
}

export function exportUser(filters: UserExportFilters): Promise<ApiResponse<{ id: number }>> {
  return request({ url: '/management/user/export', method: 'post', data: filters, meta: { silent: true } })
}

export function importUser(file: File, tenantId?: number): Promise<ApiResponse<number>> {
  const formData = new FormData()
  formData.append('file', file)
  if (tenantId !== undefined) formData.append('tenantId', String(tenantId))
  return request({ url: '/management/user/import', method: 'post', data: formData, headers: { 'Content-Type': 'multipart/form-data' } })
}

export function updatePassword(data: PasswordUpdatePayload): Promise<ApiResponse<void>> {
  return request({ url: '/management/user/password', method: 'post', data, meta: { silent: true } })
}

/**
 * 管理员重置指定用户密码。
 *
 * 不能复用 /management/user/password：那个接口是“本人改密”，必须携带旧密码，
 * 且明确禁止携带用户 ID。管理员重置走独立的 /{id}/reset-password。
 */
export function resetUserPassword(id: number, newPassword: string): Promise<ApiResponse<void>> {
  return request({ url: `/management/user/${id}/reset-password`, method: 'post', data: { newPassword }, meta: { silent: true } })
}

export function getRoleList(): Promise<ApiResponse<RoleOption[]>> {
  return request({ url: '/management/role', method: 'get' })
}
