import request from '@/utils/request'

export interface NacosPage<T> {
  totalCount: number
  pageNumber: number
  pagesAvailable: number
  pageItems: T[]
}

export interface NacosService {
  name: string
  groupName: string
  clusterCount: number
  ipCount: number
  healthyInstanceCount: number
}

export interface NacosServiceDetail {
  namespaceId: string
  serviceName: string
  groupName: string
  protectThreshold: number
  ephemeral: boolean
  metadata: Record<string, unknown>
}

export interface NacosInstance {
  instanceId: string
  ip: string
  port: number
  weight: number
  healthy: boolean
  enabled: boolean
  ephemeral: boolean
  clusterName: string
  serviceName: string
  metadata: Record<string, unknown>
}

export interface NacosConfig {
  id: string
  namespaceId: string
  dataId: string
  groupName: string
  appName: string
  type: string
  md5: string
}

export interface NacosClusterNode {
  ip: string
  port: number
  address: string
  state: string
  extendInfo?: {
    version?: string
    lastRefreshTime?: number
    readyToUpgrade?: boolean
  }
}

export interface NacosPageParams {
  pageNo: number
  pageSize: number
}

export interface ServerJvmInfo {
  name?: string
  version?: string
  startTime?: number
  uptime?: number
  inputArguments?: string[]
}

export interface ServerMemoryInfo {
  heapUsed?: number
  heapMax?: number
  heapUsedPercent?: number
  nonHeapUsed?: number
}

export interface ServerThreadInfo {
  count?: number
  daemonCount?: number
  peakCount?: number
  totalStarted?: number
}

export interface ServerSystemInfo {
  availableProcessors?: number
  totalMemory?: number
  freeMemory?: number
  maxMemory?: number
}

export interface ServerOsInfo {
  name?: string
  arch?: string
  version?: string
  systemCpuLoad?: number
  processCpuLoad?: number
  totalPhysicalMemory?: number
  freePhysicalMemory?: number
  totalSwapSpace?: number
  freeSwapSpace?: number
}

export interface ServerInfo {
  jvm: ServerJvmInfo
  memory: ServerMemoryInfo
  thread: ServerThreadInfo
  system: ServerSystemInfo
  os: ServerOsInfo
}

export interface ServerServiceSummary {
  serviceName: string
  groupName: string
  instanceCount: number
  enabledInstanceCount: number
  healthyInstanceCount: number
  clusterCount: number
  status: 'UP' | 'DEGRADED' | 'DOWN' | 'EMPTY' | string
}

export interface ServerServicePage {
  available: boolean
  message?: string
  total: number
  pageNo: number
  pageSize: number
  services: ServerServiceSummary[]
}

export interface ServerActuatorStatus {
  status: 'UP' | 'DOWN' | 'UNREACHABLE' | 'NOT_CONFIGURED' | string
  httpStatus?: number
  message?: string
}

export interface ServerServiceInstance {
  instanceId?: string
  ip: string
  port: number
  weight: number
  healthy: boolean
  enabled: boolean
  ephemeral: boolean
  clusterName?: string
  serviceName?: string
  metadata: Record<string, string>
  actuator: ServerActuatorStatus
}

export interface ServerServiceInstancePage {
  available: boolean
  message?: string
  serviceName: string
  groupName: string
  total: number
  pageNo: number
  pageSize: number
  instances: ServerServiceInstance[]
}

export function getServerInfo(): Promise<ApiResponse<ServerInfo>> {
  return request({ url: '/management/monitor/server', method: 'get' })
}

export function getServerServices(params: NacosPageParams): Promise<ApiResponse<ServerServicePage>> {
  return request({ url: '/management/monitor/server/services', method: 'get', params })
}

export function getServerServiceInstances(
  serviceName: string,
  groupName?: string,
  params: NacosPageParams = { pageNo: 1, pageSize: 20 },
): Promise<ApiResponse<ServerServiceInstancePage>> {
  return request({
    url: `/management/monitor/server/services/${encodeURIComponent(serviceName)}/instances`,
    method: 'get',
    params: { groupName, ...params },
  })
}

export function getRedisInfo() {
  return request({ url: '/management/monitor/redis', method: 'get' })
}

export function getNacosServices(params: NacosPageParams): Promise<ApiResponse<NacosPage<NacosService>>> {
  return request({ url: '/management/monitor/nacos/services', method: 'get', params })
}

export function getNacosServiceDetail(
  serviceName: string,
  groupName?: string,
): Promise<ApiResponse<NacosServiceDetail>> {
  return request({
    url: '/management/monitor/nacos/service/detail',
    method: 'get',
    params: { serviceName, groupName },
  })
}

export function getNacosServiceInstances(
  serviceName: string,
  groupName?: string,
  params: NacosPageParams = { pageNo: 1, pageSize: 100 },
): Promise<ApiResponse<NacosPage<NacosInstance>>> {
  return request({
    url: '/management/monitor/nacos/service/instances',
    method: 'get',
    params: { serviceName, groupName, ...params },
  })
}

export function getNacosConfigs(params: NacosPageParams): Promise<ApiResponse<NacosPage<NacosConfig>>> {
  return request({ url: '/management/monitor/nacos/configs', method: 'get', params })
}

export function getNacosClusterStatus(): Promise<ApiResponse<NacosClusterNode[]>> {
  return request({ url: '/management/monitor/nacos/cluster', method: 'get' })
}

export interface DruidDataSource {
  name?: string
  identity?: number
  dbType?: string
  url?: string
  driverClassName?: string
  filterClassNames?: string[]
  healthStatus?: 'OK' | 'WARN' | string
  activeRatio?: number
  activeCount?: number
  poolingCount?: number
  maxActive?: number
  minIdle?: number
  initialSize?: number
  maxWait?: number
  waitThreadCount?: number
  notEmptyWaitCount?: number
  executeCount?: number
  errorCount?: number
  commitCount?: number
  rollbackCount?: number
  connectCount?: number
  connectErrorCount?: number
  physicalConnectCount?: number
  physicalCloseCount?: number
  transactionQueryCount?: number
  startTransactionCount?: number
  poolingPeak?: number
  activePeak?: number
}

export interface DruidSqlStat {
  sql: string
  name?: string
  executeCount?: number
  errorCount?: number
  totalTime?: number
  maxTimespan?: number
  avgTime?: number
  concurrentMax?: number
  runningCount?: number
  fetchRowCount?: number
  updateCount?: number
  lastTime?: string | number
  lastErrorTime?: string | number
  lastErrorMessage?: string
}

export interface DruidMonitorData {
  dataSources: DruidDataSource[]
  sqlList: DruidSqlStat[]
  sqlTotal: number
  generatedAt?: string | number
}

export function getDruidMonitor(params?: { keyword?: string; sort?: string; limit?: number }) {
  return request({
    url: '/management/monitor/druid',
    method: 'get',
    params,
  }) as Promise<ApiResponse<DruidMonitorData>>
}

export function resetDruidStats() {
  return request({ url: '/management/monitor/druid/reset', method: 'post' }) as Promise<ApiResponse<void>>
}
