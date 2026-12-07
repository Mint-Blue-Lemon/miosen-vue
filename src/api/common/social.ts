import request from '@/utils/request'

export type SocialOnboardingAction =
  | 'BIND_EXISTING_ACCOUNT'
  | 'CREATE_TENANT'
  | 'REGISTER_USER'
  | 'ACCEPT_INVITATION'

export interface SocialProviderItem {
  providerType: string
  providerName: string
  icon: string
  authorizeMode: string
}

export interface SocialAuthorizeResult {
  providerType: string
  authorizeUrl: string
}

export interface SocialProviderProfile {
  providerType: string
  providerName: string
  providerUserId: string
  nickname: string
  avatarUrl: string
  email: string
  mobile?: string
}

export interface SocialLoginData {
  id: number
  username: string
  nickname: string
  avatarUrl: string
  token: string
  refreshToken: string
  expiresIn: number
}

export interface SocialCallbackResult {
  status: 'LOGIN_SUCCESS' | 'NEED_ONBOARDING' | 'TENANT_PENDING_APPROVAL' | string
  bindToken?: string
  redirectUrl?: string
  clientType?: string
  providerProfile?: SocialProviderProfile
  allowedActions?: SocialOnboardingAction[]
  profileRequired?: boolean
  login?: SocialLoginData
}

export interface SocialOnboardingResult {
  bindToken: string
  tenantEnabled: boolean
  tenantContextBound: boolean
  registrationEnabled: boolean
  contactVerificationRequired: boolean
  allowedActions: SocialOnboardingAction[]
  providerProfile?: SocialProviderProfile
}

export interface SocialRegisterUserPayload {
  bindToken: string
  username: string
  nickname: string
  email?: string
  phone?: string
  password?: string
  termsAccepted: boolean
}

export interface SocialBindingItem {
  id: number
  providerType: string
  providerName: string
  providerUserId: string
  nickname: string
  avatarUrl: string
  email: string
  bindTime: string
  lastLoginTime: string
}

export function getSocialProviders() {
  return request({
    url: '/management/social/providers',
    method: 'get',
    meta: { noAuth: true, silent: true },
  })
}

export function getSocialAuthorizeUrl(providerType: string, clientType = 'admin-web', tenantCode?: string) {
  return request({
    url: `/management/social/authorize/${providerType}`,
    method: 'get',
    params: { clientType, tenantCode },
    meta: { noAuth: true, silent: true },
  })
}

export function getSocialBindAuthorizeUrl(providerType: string, clientType = 'admin-web') {
  return request({
    url: `/management/social/bind-authorize/${providerType}`,
    method: 'post',
    params: { clientType },
  })
}

export function getSocialOnboarding(bindToken: string) {
  return request({
    url: '/management/social/onboarding',
    method: 'get',
    params: { bindToken },
    meta: { noAuth: true },
  })
}

export function exchangeSocialLogin(ticket: string): Promise<ApiResponse<SocialCallbackResult>> {
  return request({ url: '/management/social/exchange', method: 'post', data: { ticket },
    meta: { noAuth: true, silent: true } })
}

export function bindSocialAccount(data: {
  bindToken: string
  username: string
  password: string
  tenantCode?: string
}) {
  return request({
    url: '/management/social/bind',
    method: 'post',
    data,
    meta: { noAuth: true },
  })
}

export function registerSocialTenant(data: {
  bindToken: string
  tenantCode: string
  tenantName: string
  user: SocialRegisterUserPayload
}) {
  return request({
    url: '/management/social/register-tenant',
    method: 'post',
    data,
    meta: { noAuth: true },
  })
}

export function registerSocialUser(data: SocialRegisterUserPayload) {
  return request({
    url: '/management/social/register-user',
    method: 'post',
    data,
    meta: { noAuth: true },
  })
}

export function acceptSocialInvitation(data: {
  bindToken: string
  invitationCode: string
  user: SocialRegisterUserPayload
}) {
  return request({
    url: '/management/social/accept-invitation',
    method: 'post',
    data,
    meta: { noAuth: true },
  })
}

export function createTenantInvitation(data: {
  deptId?: number
  roleFlag?: string
  maxUses: number
  expireHours: number
}) {
  return request({
    url: '/management/social/invitations',
    method: 'post',
    data,
    meta: { silent: true },
  })
}

export function completeSocialProfile(data: { nickname: string; email?: string; phone?: string }) {
  return request({
    url: '/management/social/complete-profile',
    method: 'post',
    data,
  })
}

export function getSocialBindings() {
  return request({
    url: '/management/social/bindings',
    method: 'get',
  })
}

export function unbindSocialAccount(providerType: string) {
  return request({
    url: '/management/social/unbind',
    method: 'post',
    data: { providerType },
  })
}
