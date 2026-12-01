import request from '@/utils/request'

export function getMembers() {
  return request({ url: '/management/echarts/members', method: 'get' })
}
