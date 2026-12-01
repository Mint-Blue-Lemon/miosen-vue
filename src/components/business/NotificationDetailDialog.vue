<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Check, Link } from '@element-plus/icons-vue'
import { resolveSafeExternalUrl } from '@/utils/safeExternalUrl'
import type { NotificationItem } from '@/utils/notification'

const visible = defineModel<boolean>({ default: false })
const props = defineProps<{ notification: NotificationItem | null; marking?: boolean }>()
const emit = defineEmits<{ read: [notification: NotificationItem] }>()
const router = useRouter()

const relatedRoute = computed(() => {
  const item = props.notification
  return item?.linkType === 'route' && item.linkValue?.startsWith('/') && !item.linkValue.startsWith('//')
    ? item.linkValue : undefined
})
const relatedUrl = computed(() => props.notification?.linkType === 'url' && props.notification.linkValue
  ? resolveSafeExternalUrl(props.notification.linkValue) || undefined : undefined)

async function openRelated() {
  if (!relatedRoute.value) return
  const failure = await router.push(relatedRoute.value)
  if (!failure) visible.value = false
}
</script>

<template>
  <el-dialog v-model="visible" title="通知详情" width="min(620px, 94vw)" append-to-body>
    <article v-if="notification" class="notification-detail">
      <h2 class="notification-detail__title">{{ notification.title || '系统通知' }}</h2>
      <div class="notification-detail__meta">
        <span v-if="notification.createTime">{{ notification.createTime }}</span>
        <el-tag size="small" :type="notification.isRead ? 'info' : 'primary'">{{ notification.isRead ? '已读' : '未读' }}</el-tag>
      </div>
      <p class="notification-detail__content">{{ notification.content || '暂无通知正文' }}</p>
    </article>
    <template #footer>
      <div class="dialog-footer">
        <el-button v-if="notification && !notification.isRead" :icon="Check" :loading="marking" @click="emit('read', notification)">标为已读</el-button>
        <el-button v-if="relatedRoute" type="primary" :icon="Link" @click="openRelated">查看相关内容</el-button>
        <el-button v-else-if="relatedUrl" tag="a" :href="relatedUrl" target="_blank" rel="noopener noreferrer" type="primary" :icon="Link">查看相关内容</el-button>
        <el-button @click="visible = false">关闭</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.notification-detail__title {
  margin: 0;
  font-size: 17px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.notification-detail__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin: 10px 0 20px;
  color: var(--text-secondary);
  font-size: 12px;
}
.notification-detail__content {
  margin: 0;
  color: var(--text-regular);
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
