<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { Bell, Loading, Refresh, WarningFilled } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getNotifications, getUnreadCount, markAsRead, markAllAsRead } from '@/api/messaging/notification'
import NotificationDetailDialog from './NotificationDetailDialog.vue'
import { announceNotificationsChanged, normalizeNotification, normalizeReadFlag, NOTIFICATIONS_CHANGED, type NotificationItem } from '@/utils/notification'

const router = useRouter()
const unreadCount = shallowRef(0)
const notifications = shallowRef<NotificationItem[]>([])
const loading = shallowRef(false)
const loadError = shallowRef(false)
const markingAll = shallowRef(false)
const pendingId = shallowRef<number | string | null>(null)
const selectedNotification = shallowRef<NotificationItem | null>(null)
const detailVisible = shallowRef(false)
const popoverVisible = shallowRef(false)
let loadGeneration = 0
let refreshQueued = false

async function loadNotifications() {
  if (loading.value) { refreshQueued = true; return }
  const generation = ++loadGeneration
  loading.value = true
  loadError.value = false
  try {
    const [listRes, countRes] = await Promise.all([
      getNotifications({ pageNum: 1, pageSize: 5 }),
      getUnreadCount(),
    ])
    if (generation !== loadGeneration) return
    const listPayload = listRes.data as unknown
    const rawItems: unknown[] = Array.isArray(listPayload)
      ? listPayload
      : listPayload && typeof listPayload === 'object' && Array.isArray((listPayload as Record<string, unknown>).records)
        ? (listPayload as Record<string, unknown>).records as unknown[]
        : []
    notifications.value = rawItems.map(normalizeNotification).filter((item): item is NotificationItem => item !== null)
    const count = Number(countRes.data)
    unreadCount.value = Number.isFinite(count) && count > 0 ? count : 0
  } catch {
    if (generation === loadGeneration) loadError.value = true
  } finally {
    loading.value = false
    if (refreshQueued) {
      refreshQueued = false
      void loadNotifications()
    }
  }
}

async function handleClick(item: NotificationItem) {
  if (pendingId.value != null || markingAll.value) return
  selectedNotification.value = item
  popoverVisible.value = false
  detailVisible.value = true
  if (normalizeReadFlag(item.isRead) === 1) return
  pendingId.value = item.id
  try {
    if (normalizeReadFlag(item.isRead) === 0) {
      await markAsRead(item.id)
      notifications.value = notifications.value.map(current => current.id === item.id
        ? { ...current, isRead: 1 }
        : current)
      unreadCount.value = Math.max(0, unreadCount.value - 1)
      selectedNotification.value = { ...item, isRead: 1 }
      announceNotificationsChanged()
    }
  } catch {
    ElMessage.error('通知操作失败，请稍后重试')
  } finally {
    pendingId.value = null
  }
}

async function handleMarkAllRead() {
  if (markingAll.value || pendingId.value != null || unreadCount.value === 0) return
  markingAll.value = true
  try {
    await markAllAsRead()
    unreadCount.value = 0
    notifications.value = notifications.value.map(item => ({ ...item, isRead: 1 }))
    if (selectedNotification.value) selectedNotification.value = { ...selectedNotification.value, isRead: 1 }
    announceNotificationsChanged()
    ElMessage.success('已将全部通知标记为已读')
  } catch {
    ElMessage.error('标记失败，请稍后重试')
  } finally {
    markingAll.value = false
  }
}

function formatTime(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function refreshNotifications() {
  loadGeneration += 1
  void loadNotifications()
}

onMounted(() => {
  void loadNotifications()
  window.addEventListener(NOTIFICATIONS_CHANGED, refreshNotifications)
})
onBeforeUnmount(() => {
  loadGeneration += 1
  refreshQueued = false
  window.removeEventListener(NOTIFICATIONS_CHANGED, refreshNotifications)
})
</script>

<template>
  <el-popover
    v-model:visible="popoverVisible"
    placement="bottom-end"
    :width="360"
    trigger="click"
    popper-class="notification-popover"
    @show="loadNotifications"
  >
    <template #reference>
      <el-button
        text
        circle
        class="notification-trigger"
        :aria-label="unreadCount ? `通知，${unreadCount} 条未读` : '通知'"
      >
        <el-badge :value="unreadCount" :hidden="unreadCount === 0" :max="99">
          <el-icon :size="19"><Bell /></el-icon>
        </el-badge>
      </el-button>
    </template>

    <section class="notification-panel" aria-label="通知列表" aria-live="polite">
      <header class="panel-header">
        <div>
          <strong class="panel-title">通知</strong>
          <span v-if="unreadCount" class="panel-count">{{ unreadCount }} 条未读</span>
        </div>
        <el-button
          link
          type="primary"
          size="small"
          :loading="markingAll"
          :disabled="unreadCount === 0 || pendingId != null || loading"
          @click="handleMarkAllRead"
        >全部已读</el-button>
      </header>

      <div v-if="loading" class="panel-state">
        <el-skeleton :rows="3" animated />
      </div>

      <div v-else-if="loadError" class="panel-state panel-error">
        <el-icon><WarningFilled /></el-icon>
        <span>通知暂时无法加载</span>
        <el-button link type="primary" :icon="Refresh" @click="loadNotifications">重试</el-button>
      </div>

      <el-empty
        v-else-if="notifications.length === 0"
        description="暂无通知"
        :image-size="64"
      />

      <el-scrollbar v-else max-height="336px">
        <div class="notification-list">
          <button
            v-for="item in notifications"
            :key="item.id"
            type="button"
            class="notification-item"
            :class="{ unread: item.isRead === 0 }"
            :disabled="pendingId != null || markingAll"
            @click="handleClick(item)"
          >
            <span v-if="item.isRead === 0" class="unread-dot" aria-label="未读" />
            <span class="item-main">
              <span class="item-heading">
                <strong class="item-title">{{ item.title }}</strong>
                <span v-if="item.createTime" class="item-time">{{ formatTime(item.createTime) }}</span>
              </span>
              <span class="item-content">{{ item.content }}</span>
            </span>
            <el-icon v-if="pendingId === item.id" class="is-loading item-loading"><Loading /></el-icon>
          </button>
        </div>
      </el-scrollbar>

      <footer class="panel-footer">
        <el-button link type="primary" @click="popoverVisible = false; router.push('/notification')">查看全部通知</el-button>
      </footer>
    </section>
  </el-popover>
  <NotificationDetailDialog v-model="detailVisible" :notification="selectedNotification" :marking="pendingId != null" @read="handleClick" />
</template>

<style scoped>
.notification-trigger {
  width: 36px;
  height: 36px;
  margin: 0;
  color: var(--text-regular);
}

.notification-trigger:hover {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.notification-panel {
  margin: -4px;
}

.panel-header,
.panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
}

.panel-header {
  border-bottom: 1px solid var(--border-light);
}

.panel-title {
  color: var(--text-primary);
  font-size: 14px;
}

.panel-count {
  margin-left: 8px;
  color: var(--text-secondary);
  font-size: 12px;
}

.panel-state {
  padding: 18px 14px;
}

.panel-error {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 124px;
  color: var(--text-secondary);
}

.notification-list {
  padding: 6px;
}

.notification-item {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 68px;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 8px;
  border: 0;
  border-radius: var(--radius-sm);
  color: inherit;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--motion-fast) var(--motion-ease);
}

.notification-item:hover,
.notification-item:focus-visible {
  background: var(--el-fill-color-light);
}

.notification-item.unread {
  background: var(--surface-selected);
}

.notification-item:disabled {
  cursor: wait;
}

.unread-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--el-color-primary);
}

.item-main {
  display: block;
  min-width: 0;
  flex: 1;
}

.item-heading {
  display: flex;
  min-width: 0;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.item-title {
  overflow: hidden;
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-time {
  flex: 0 0 auto;
  color: var(--text-placeholder);
  font-size: 11px;
}

.item-content {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.item-loading {
  flex: 0 0 auto;
  margin-top: 5px;
  color: var(--el-color-primary);
}

.panel-footer {
  justify-content: center;
  border-top: 1px solid var(--border-light);
}

:global(.notification-popover) {
  max-width: calc(100vw - 24px);
  padding: 4px !important;
  border-radius: var(--radius-md) !important;
}
</style>
