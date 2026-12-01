import request from '@/utils/request'

export type NotifyChannel = 'site' | 'email' | 'sms'

export interface NotifyConfig {
  id: number
  code: string
  name: string
  bizType: string
  status: number
  remark?: string
  version?: number
}

export interface NotifyConfigVar {
  id?: number
  configId?: number
  varName: string
  varCode: string
  dataType: string
  exampleValue?: string
  required: number
  sortOrder: number
  remark?: string
  version?: number
}

export interface NotifyChannelTemplate {
  id?: number
  configId?: number
  channel: NotifyChannel
  channelAccountId?: number
  titleTemplate?: string
  contentTemplate?: string
  providerTemplateCode?: string
  providerSignName?: string
  providerParamsTemplate?: string
  status: number
  remark?: string
  version?: number
}

export interface NotifyChannelAccount {
  id: number
  name: string
  channel: 'email' | 'sms'
  provider: 'smtp' | 'aliyun'
  status: number
  isDefault: number
  host?: string
  port?: number
  username?: string
  usernameConfigured?: boolean
  secretConfigured: boolean
  senderAddress?: string
  regionId?: string
  accessKeyId?: string
  accessKeyIdConfigured?: boolean
  signName?: string
  sslEnabled: number
  starttlsEnabled: number
  description?: string
  version?: number
  updateTime?: string
}

export interface NotifyDelivery {
  id: number
  requestId?: string
  businessKey?: string
  tenantId?: number
  userId?: number
  configCode: string
  bizType?: string
  channel: NotifyChannel
  recipient?: string
  title?: string
  content?: string
  status: string
  attemptCount: number
  maxAttempts: number
  nextRetryTime?: string
  lastErrorCode?: string
  lastErrorMessage?: string
  providerRequestId?: string
  providerSerialNo?: string
  sentTime?: string
  createTime?: string
}

export function pageNotifyConfigs(params: Record<string, unknown>) {
  return request({ url: '/messaging/notify/config/page', method: 'get', params })
}

export function getNotifyConfigByCode(code: string) {
  return request({ url: `/messaging/notify/config/code/${encodeURIComponent(code)}`, method: 'get' })
}

export function saveNotifyConfig(data: Partial<NotifyConfig>) {
  return request({ url: '/messaging/notify/config', method: 'post', data })
}

export function deleteNotifyConfig(id: number) {
  return request({ url: `/messaging/notify/config/${id}`, method: 'delete' })
}

export function listNotifyConfigVars(configId: number) {
  return request({ url: `/messaging/notify/config-var/config/${configId}`, method: 'get' })
}

export function saveNotifyConfigVars(configId: number, data: NotifyConfigVar[]) {
  return request({ url: `/messaging/notify/config-var/batch/${configId}`, method: 'post', data })
}

export function deleteNotifyConfigVar(id: number) {
  return request({ url: `/messaging/notify/config-var/${id}`, method: 'delete' })
}

export function listNotifyChannelTemplates(configId: number) {
  return request({ url: `/messaging/notify/channel-template/config/${configId}`, method: 'get' })
}

export function saveNotifyChannelTemplate(data: NotifyChannelTemplate) {
  return request({ url: '/messaging/notify/channel-template', method: 'post', data })
}

export function deleteNotifyChannelTemplate(id: number) {
  return request({ url: `/messaging/notify/channel-template/${id}`, method: 'delete' })
}

export function listNotifyChannelAccounts(channel?: string) {
  return request({ url: '/messaging/notify/channel-account', method: 'get', params: channel ? { channel } : undefined })
}

export function saveNotifyChannelAccount(data: Record<string, unknown>) {
  return request({ url: '/messaging/notify/channel-account', method: 'post', data })
}

export function deleteNotifyChannelAccount(id: number) {
  return request({ url: `/messaging/notify/channel-account/${id}`, method: 'delete' })
}

export function testNotifyChannelAccount(id: number, data: Record<string, unknown>) {
  return request({ url: `/messaging/notify/channel-account/${id}/test`, method: 'post', data })
}

export function pageNotifyDeliveries(params: Record<string, unknown>) {
  return request({ url: '/messaging/notify/delivery/page', method: 'get', params })
}

export function getNotifyDelivery(id: number) {
  return request({ url: `/messaging/notify/delivery/${id}`, method: 'get' })
}

export function retryNotifyDelivery(id: number) {
  return request({ url: `/messaging/notify/delivery/${id}/retry`, method: 'post' })
}
