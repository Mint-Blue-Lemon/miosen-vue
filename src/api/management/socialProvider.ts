import request from '@/utils/request'

export interface SocialProviderConfigItem {
  id?: number
  providerType: string
  providerName: string
  protocolType?: string
  clientId: string
  /** 新增时必填，编辑时留空表示沿用服务端已有密钥。 */
  clientSecret?: string
  clientSecretConfigured?: boolean
  authorizeUrl?: string
  tokenUrl?: string
  userinfoUrl?: string
  scope?: string
  redirectUri?: string
  extraConfig?: string
  status?: number | string | boolean
  sortNum?: number
  version?: number
}

export function getSocialProviderConfigs() {
  return request({
    url: '/management/social-provider',
    method: 'get',
  })
}

export function saveSocialProviderConfig(data: SocialProviderConfigItem) {
  return request({
    url: '/management/social-provider',
    method: 'post',
    data,
  })
}

export function toggleSocialProviderStatus(id: number, status: number) {
  return request({
    url: `/management/social-provider/status/${id}`,
    method: 'post',
    params: { status },
  })
}
