<template>
  <div class="file-upload-wrap">
    <div v-if="uploading" class="file-upload-progress" role="status" aria-live="polite">
      <div class="progress-header">
        <el-icon class="file-preview-icon"><Document /></el-icon>
        <div class="file-info">
          <span class="file-name" :title="uploadingName">{{ uploadingName || '上传中' }}</span>
          <span class="upload-tip-text">{{ uploadProgress }}%</span>
        </div>
      </div>
      <el-progress :percentage="uploadProgress" :stroke-width="6" :show-text="false" />
    </div>

    <el-upload
      v-else-if="!modelValue"
      :http-request="customUpload"
      :show-file-list="false"
      :accept="accept"
      :before-upload="handleBeforeUpload"
      :disabled="disabled"
      drag
      class="file-upload-dragger"
    >
      <el-icon class="upload-icon"><UploadFilled /></el-icon>
      <div class="upload-text">将文件拖到此处，或<em>点击上传</em></div>
      <div v-if="tip" class="upload-tip">{{ tip }}</div>
    </el-upload>

    <div v-else class="file-upload-preview">
      <el-image ref="imagePreview" v-if="isImage" :src="resolvedModelUrl" fit="cover" class="file-preview-img" :preview-src-list="[resolvedModelUrl]" />
      <el-icon v-else class="file-preview-icon"><Document /></el-icon>
      <div class="file-info">
        <span class="file-name" :title="fileName">{{ fileName || '已上传文件' }}</span>
        <span class="file-actions">
          <el-button type="primary" link size="small" @click="handlePreview">查看</el-button>
          <el-button type="danger" link size="small" @click="handleRemove" :disabled="disabled">删除</el-button>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { UploadFilled, Document } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { unifiedUpload } from '@/utils/upload'
import { resolveSafeExternalUrl } from '@/utils/safeExternalUrl'
import { resolveFileUrl } from '@/utils/fileUrl'

const modelValue = defineModel<string>({ default: '' })
const emit = defineEmits<{ uploading: [value: boolean] }>()

const props = withDefaults(defineProps<{
  accept?: string
  maxSize?: number // MB
  disabled?: boolean
  tip?: string
}>(), {
  accept: '',
  maxSize: 10,
  disabled: false,
  tip: '',
})

const uploading = shallowRef(false)
const uploadProgress = shallowRef(0)
const uploadingName = shallowRef('')
const imagePreview = useTemplateRef<{ showPreview: () => void }>('imagePreview')
const resolvedModelUrl = computed(() => resolveFileUrl(modelValue.value || ''))

const isImage = computed(() => {
  const normalizedUrl = resolvedModelUrl.value
  const safeUrl = normalizedUrl ? resolveSafeExternalUrl(normalizedUrl) : null
  if (!safeUrl) return false
  const pathname = new URL(safeUrl).pathname.toLowerCase()
  return ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'].some(ext => pathname.endsWith(ext))
})

const fileName = computed(() => {
  if (!modelValue.value) return ''
  const parts = modelValue.value.split('/')
  return parts[parts.length - 1] || ''
})

function handleBeforeUpload(file: File) {
  if (props.maxSize && file.size / 1024 / 1024 > props.maxSize) {
    ElMessage.error(`文件大小不能超过 ${props.maxSize}MB`)
    return false
  }
  return true
}

async function customUpload(options: any) {
  const file = options.file as File
  uploading.value = true
  emit('uploading', true)
  uploadProgress.value = 0
  uploadingName.value = file.name
  try {
    const url = await unifiedUpload(file, {
      onProgress: (percent) => {
        uploadProgress.value = percent
      },
    })
    if (url) {
      modelValue.value = url
      uploadProgress.value = 100
      ElMessage.success('上传成功')
    } else {
      ElMessage.error('上传失败：未获取到文件地址')
    }
  } catch (e: any) {
    ElMessage.error(e.message || '上传失败')
  } finally {
    setTimeout(() => {
      uploading.value = false
      emit('uploading', false)
      uploadProgress.value = 0
      uploadingName.value = ''
    }, 300)
  }
}

function handleRemove() {
  modelValue.value = ''
}

function handlePreview() {
  if (!modelValue.value) return
  if (isImage.value) {
    imagePreview.value?.showPreview()
    return
  }
  const safeUrl = resolveSafeExternalUrl(resolveFileUrl(modelValue.value))
  if (!safeUrl) {
    ElMessage.warning('预览地址无效，请重新上传文件')
    return
  }
  window.open(safeUrl, '_blank', 'noopener,noreferrer')
}
</script>

<style scoped>
.file-upload-wrap {
  width: 100%;
}
.file-upload-dragger {
  width: 100%;
}
.file-upload-dragger :deep(.el-upload-dragger) {
  min-height: 142px;
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  transition: border-color var(--motion-fast) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease);
}

.file-upload-dragger :deep(.el-upload-dragger:hover) {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}
.upload-icon {
  font-size: 40px;
  color: var(--el-text-color-placeholder);
  margin-bottom: 8px;
}
.upload-text {
  font-size: 13px;
  color: var(--el-text-color-regular);
}
.upload-text em {
  color: var(--el-color-primary);
  font-style: normal;
}
.upload-tip {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  margin-top: 4px;
}

.file-upload-progress {
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--radius-md);
  background: var(--el-fill-color-lighter);
}

.progress-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.upload-tip-text {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.file-upload-preview {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--radius-md);
  background: var(--el-fill-color-lighter);
}
.file-preview-img {
  width: 56px;
  height: 56px;
  border-radius: 4px;
  flex-shrink: 0;
}
.file-preview-icon {
  font-size: 36px;
  color: var(--el-text-color-secondary);
  flex-shrink: 0;
}
.file-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.file-name {
  font-size: 13px;
  color: var(--el-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.file-actions {
  display: flex;
  gap: 8px;
}
</style>
