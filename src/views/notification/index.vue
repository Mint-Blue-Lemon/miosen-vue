<template>
  <div class="table-page">
    <el-card shadow="never" class="table-card">
      <el-alert v-if="loadError" class="page-alert" :title="loadError" type="warning" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="loadList">重新加载</el-button></template>
      </el-alert>
      <el-alert v-if="unreadLoadError" class="page-alert" :title="unreadLoadError" type="warning" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="loadUnreadCount">重新加载</el-button></template>
      </el-alert>
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-radio-group v-model="filterReadStatus" @change="handleFilterChange">
            <el-radio-button value="all">全部</el-radio-button>
            <el-radio-button value="unread">未读</el-radio-button>
            <el-radio-button value="read">已读</el-radio-button>
          </el-radio-group>
          <el-button type="primary" :loading="markAllLoading" :disabled="unreadCount === 0 || markAllLoading || Boolean(markingId || deletingId)" @click="handleMarkAllAsRead" v-hasPermi="[ButtonType.MARK_READ]"><el-icon><Check /></el-icon>全部已读</el-button>
          <span style="margin-left: 12px; color: var(--el-text-color-secondary)">
            未读数量：<el-tag type="danger" size="small">{{ unreadCount }}</el-tag>
          </span>
        </div>
      </div>

      <el-table v-loading="loading" :data="tableData" style="width: 100%" empty-text="暂无通知">
        <el-table-column prop="id" label="ID" width="70" align="center" />
        <el-table-column prop="title" label="标题" min-width="160">
          <template #default="{ row }"><button type="button" class="notification-title" :class="{ 'is-unread': !row.isRead }" :aria-label="`查看通知：${row.title}`" @click="openNotification(row)">{{ row.title }}</button></template>
        </el-table-column>
        <el-table-column prop="content" label="内容" min-width="150" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="100" align="center">
          <template #default="scope">
            <DictTag type="sys_notice_type" :value="scope.row.type" size="small" />
          </template>
        </el-table-column>
        <el-table-column prop="isRead" label="状态" width="80" align="center">
          <template #default="scope">
            <DictTag type="sys_read_status" :value="scope.row.isRead" size="small" />
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="时间" width="170" align="center" />
        <el-table-column label="操作" width="150" align="center" fixed="right">
          <template #default="scope">
            <div class="table-actions">
              <el-button v-if="scope.row.isRead !== 1" type="primary" link size="small" :loading="markingId === scope.row.id" :disabled="Boolean(markingId || deletingId || markAllLoading)" @click="handleMarkAsRead(scope.row)" v-hasPermi="[ButtonType.MARK_READ]">标为已读</el-button>
              <el-button type="danger" link size="small" :loading="deletingId === scope.row.id" :disabled="Boolean(markingId || deletingId || markAllLoading)" @click="handleDelete(scope.row)" v-hasPermi="[ButtonType.DELETE]">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @current-change="loadList" @size-change="handleSizeChange" />
      </div>
    </el-card>
    <NotificationDetailDialog v-model="detailVisible" :notification="selectedNotification" :marking="markingId !== null" @read="handleMarkAsRead" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { Check } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getNotifications, getUnreadCount, markAsRead, markAllAsRead, deleteNotification } from '@/api/messaging/notification'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'
import NotificationDetailDialog from '@/components/business/NotificationDetailDialog.vue'
import { announceNotificationsChanged, normalizeNotification, NOTIFICATIONS_CHANGED, type NotificationItem } from '@/utils/notification'

const query = reactive({ pageNum: 1, pageSize: 10, isRead: undefined as number | undefined })
const filterReadStatus = ref('all')
const tableData = ref<NotificationItem[]>([])
const total = ref(0)
const unreadCount = ref(0)
const loading = ref(false)
const loadError = ref('')
const unreadLoadError = ref('')
const markingId = ref<number | string | null>(null)
const deletingId = ref<number | string | null>(null)
const markAllLoading = ref(false)
const detailVisible = ref(false)
const selectedNotification = ref<NotificationItem | null>(null)
let listRequestSequence = 0
let unreadRequestSequence = 0
const changeSource = {}

function handleFilterChange(val: string) {
  if (val === 'unread') query.isRead = 0
  else if (val === 'read') query.isRead = 1
  else query.isRead = undefined
  query.pageNum = 1
  loadList()
}

async function loadList() {
  const requestSequence = ++listRequestSequence
  loading.value = true
  loadError.value = ''
  try {
    const res = await getNotifications(query)
    const page = res.data as any
    const records = Array.isArray(page) ? page : Array.isArray(page?.records) ? page.records : []
    if (requestSequence !== listRequestSequence) return
    tableData.value = records.map(normalizeNotification).filter((row: NotificationItem | null): row is NotificationItem => row !== null)
    total.value = Number(page?.total) || (Array.isArray(page) ? records.length : 0)
    const lastPage = Math.max(1, Math.ceil(total.value / query.pageSize))
    if (query.pageNum > lastPage) {
      query.pageNum = lastPage
      await loadList()
    }
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableData.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '通知列表加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) loading.value = false
  }
}
async function loadUnreadCount() {
  const requestSequence = ++unreadRequestSequence
  unreadLoadError.value = ''
  try {
    const res = await getUnreadCount()
    if (requestSequence !== unreadRequestSequence) return
    const count = Number(res.data)
    unreadCount.value = Number.isFinite(count) && count > 0 ? count : 0
  } catch (error) {
    if (requestSequence === unreadRequestSequence) {
      unreadLoadError.value = error instanceof Error && error.message ? error.message : '未读数量加载失败，请重试'
    }
  }
}
function handleSizeChange(size: number) { query.pageSize = size; query.pageNum = 1; loadList() }

function openNotification(row: NotificationItem) {
  selectedNotification.value = { ...row }
  detailVisible.value = true
  if (!row.isRead) void handleMarkAsRead(row, false)
}

async function handleMarkAsRead(row: NotificationItem, showFeedback = true) {
  if (markingId.value !== null || deletingId.value !== null || markAllLoading.value) return
  markingId.value = row.id
  try {
    await markAsRead(row.id)
    if (selectedNotification.value && selectedNotification.value.id === row.id) selectedNotification.value.isRead = 1
    announceNotificationsChanged(changeSource)
    if (showFeedback) ElMessage.success('已标记为已读')
    await Promise.all([loadList(), loadUnreadCount()])
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '标记已读失败，请重试')
  } finally {
    markingId.value = null
  }
}

async function handleMarkAllAsRead() {
  if (markAllLoading.value || markingId.value !== null || deletingId.value !== null || unreadCount.value === 0) return
  markAllLoading.value = true
  try {
    await markAllAsRead()
    if (selectedNotification.value) selectedNotification.value.isRead = 1
    announceNotificationsChanged(changeSource)
    ElMessage.success('全部已读')
    await Promise.all([loadList(), loadUnreadCount()])
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '全部标记已读失败，请重试')
  } finally {
    markAllLoading.value = false
  }
}

async function handleDelete(row: NotificationItem) {
  if (markingId.value !== null || deletingId.value !== null || markAllLoading.value) return
  deletingId.value = row.id
  try {
    await ElMessageBox.confirm(`确认删除通知“${row.title || '系统通知'}”吗？`, '删除通知', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '保留' })
    await deleteNotification(row.id)
    if (selectedNotification.value?.id === row.id) detailVisible.value = false
    announceNotificationsChanged(changeSource)
    ElMessage.success('删除成功')
    await Promise.all([loadList(), loadUnreadCount()])
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '通知删除失败，请重试')
  } finally {
    deletingId.value = null
  }
}

function refreshFromOtherViews(event: Event) {
  if ((event as CustomEvent).detail === changeSource) return
  void loadList()
  void loadUnreadCount()
}

onMounted(() => {
  void loadList()
  void loadUnreadCount()
  window.addEventListener(NOTIFICATIONS_CHANGED, refreshFromOtherViews)
})
onBeforeUnmount(() => {
  listRequestSequence += 1
  unreadRequestSequence += 1
  window.removeEventListener(NOTIFICATIONS_CHANGED, refreshFromOtherViews)
})
</script>

<style scoped>
.notification-title {
  max-width: 100%;
  padding: 4px 0;
  border: 0;
  color: var(--text-regular);
  background: transparent;
  text-align: left;
  line-height: 1.5;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.notification-title.is-unread { font-weight: 600; color: var(--text-primary); }
.notification-title:hover { color: var(--el-color-primary); text-decoration: underline; }
</style>
