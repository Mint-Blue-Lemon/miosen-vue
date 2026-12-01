import axios from 'axios'
import request from '@/utils/request'

export interface LoginParams {
  username: string
  password: string
  code?: string
  codeType?: number
  tenantCode?: string
}

export interface LoginConfig {
  tenantEnabled: boolean
  registrationEnabled: boolean
  passwordRegistrationEnabled?: boolean
  socialRegistrationEnabled: boolean
  tenantSelfServiceEnabled: boolean
  invitationEnabled: boolean
  contactVerificationRequired: boolean
  tenantApprovalRequired: boolean
}

export interface TokenResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  tokenType: string
}

export function getLoginConfig() {
  return request({
    url: '/management/user/login',
    method: 'get',
    meta: { noAuth: true, silent: true },
  })
}

export function login(data: LoginParams) {
  return request({
    url: '/management/user/login',
    method: 'post',
    data,
    meta: { noAuth: true, silent: true },
  })
}

export interface PasswordRegistration {
  username: string
  nickname: string
  password: string
  email?: string
  phone?: string
  termsAccepted: boolean
  tenantName?: string
  tenantCode?: string
}

export interface RegistrationResult {
  username: string
  tenantCode?: string
  pendingApproval: boolean
}

export function registerAccount(data: PasswordRegistration): Promise<ApiResponse<RegistrationResult>> {
  return request({ url: '/management/user/register', method: 'post', data, meta: { noAuth: true, silent: true } })
}

export function getLoginUser() {
  return request({ url: '/management/user/getLoginUser', method: 'get' })
}

export function getUserMenus() {
  return request({ url: '/management/user/getUserMenus', method: 'get' })
}

export function getCode(data: { codeType: number }) {
  return request({
    url: '/management/user/getCode',
    method: 'post',
    data,
    meta: { noAuth: true },
  })
}

export function OssPolicy() {
  return request({ url: '/common/oss/policy', method: 'get' })
}

export function refreshToken(refreshToken: string) {
  // 独立请求，不走 request 拦截器（避免过期 JWT 被加到 header 导致 Gateway 401）
  return axios({
    baseURL: import.meta.env.VITE_APP_BASE_API || '/',
    url: '/common/auth/refresh',
    method: 'post',
    data: { refreshToken },
    timeout: 30000,
  })
}

export function logout(token: string, refreshToken?: string) {
  return request({ url: '/common/auth/logout', method: 'post', data: { token, refreshToken } })
}
