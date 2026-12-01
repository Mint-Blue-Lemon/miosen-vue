import request from '@/utils/request'

export function getDictTypeList() {
  return request({ url: '/management/dict/type', method: 'get' })
}

export function getDictTypePage(params: any) {
  return request({ url: '/management/dict/type/page', method: 'get', params })
}

export function saveDictType(data: any) {
  return request({ url: '/management/dict/type', method: 'post', data, meta: { silent: true } })
}

export function deleteDictType(id: number) {
  return request({ url: `/management/dict/type/${id}`, method: 'delete' })
}

export function getDictDataByType(type: string) {
  return request({ url: `/management/dict/data/type/${type}`, method: 'get' })
}

export function getDictDataPage(params: any) {
  return request({ url: '/management/dict/data/page', method: 'get', params })
}

export function saveDictData(data: any) {
  return request({ url: '/management/dict/data', method: 'post', data, meta: { silent: true } })
}

export function deleteDictData(id: number) {
  return request({ url: `/management/dict/data/${id}`, method: 'delete' })
}
