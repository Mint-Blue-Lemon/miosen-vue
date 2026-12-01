<template>
  <div class="table-page">
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="query" class="search-form" @submit.prevent="handleSearch">
        <el-form-item label="文件名称">
          <el-input v-model="query.fileName" name="fileName" autocomplete="off" placeholder="请输入文件名称…" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" native-type="submit">搜索</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-upload :http-request="customUpload" :show-file-list="false" v-hasPermi="[ButtonType.ADD]">
            <el-button type="primary"><el-icon><Upload /></el-icon>上传文件</el-button>
          </el-upload>
          <el-popconfirm title="确定批量删除选中的文件吗？" @confirm="handleBatchDelete">
            <template #reference>
              <el-button type="danger" :disabled="multipleSelection.length === 0" v-hasPermi="[ButtonType.DELETE]"><el-icon><Delete /></el-icon>批量删除</el-button>
            </template>
          </el-popconfirm>
          <el-button @click="handleGc" v-hasPermi="[ButtonType.DELETE]"><el-icon><Brush /></el-icon>清理垃圾文件</el-button>
        </div>
      </div>

      <el-alert v-if="loadError" class="table-error" :title="loadError" type="error" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="loadList">重新加载</el-button></template>
      </el-alert>

      <el-table v-loading="tableLoading" :data="tableData" @selection-change="handleSelectionChange" style="width: 100%">
        <el-table-column type="selection" width="50" align="center" />
        <el-table-column prop="id" label="ID" width="70" align="center" />
        <el-table-column prop="fileName" label="文件名称" min-width="150" show-overflow-tooltip />
        <el-table-column prop="fileType" label="文件类型" width="100" align="center" />
        <el-table-column prop="fileSize" label="文件大小 (KB)" width="120" align="center" />
        <el-table-column prop="storageConfigId" label="存储方式" width="100" align="center">
          <template #default="scope">
            <el-tag :type="storageTagType(scope.row.storageConfigId)" size="small">{{ storageLabel(scope.row.storageConfigId) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="refCount" label="引用数" width="80" align="center">
          <template #default="scope">
            <el-tag :type="toFiniteNumber(scope.row.refCount) > 0 ? 'success' : 'danger'" size="small">{{ toFiniteNumber(scope.row.refCount) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="预览" width="80" align="center">
          <template #default="scope"><el-button type="primary" link size="small" @click="preview(scope.row.url)">预览</el-button></template>
        </el-table-column>
        <el-table-column label="下载" width="80" align="center">
          <template #default="scope"><el-button type="primary" link size="small" @click="download(scope.row.url)">下载</el-button></template>
        </el-table-column>
        <el-table-column label="启用" width="80" align="center">
          <template #default="scope">
            <el-switch
              :model-value="isEnabledFlag(scope.row.enable)"
              :aria-label="`${scope.row.fileName}启用状态`"
              @change="changeEnable(scope.row, $event ? 1 : 0)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="scope">
            <el-button type="danger" link size="small" @click="handleDelete(scope.row)" v-hasPermi="[ButtonType.DELETE]">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @current-change="loadList" @size-change="handleSizeChange" />
      </div>
    </el-card>

    <el-dialog v-model="previewVisible" title="文件预览" width="min(600px, 94vw)">
      <img v-if="previewUrl" :src="previewUrl" class="preview-image" alt="文件预览" width="560" height="360" loading="lazy" />
      <template #footer><el-button @click="previewVisible = false">关闭</el-button></template>
    </el-dialog>

    <el-dialog v-model="refDialogVisible" title="引用详情" width="min(500px, 94vw)">
      <el-alert v-if="refList.length > 0" title="该文件正在被以下业务引用，删除后这些引用将失效" type="warning" :closable="false" style="margin-bottom: 12px" />
      <el-table :data="refList" size="small" max-height="300">
        <el-table-column prop="refTable" label="引用表" min-width="120" />
        <el-table-column prop="refId" label="记录ID" width="100" align="center" />
        <el-table-column prop="refField" label="引用字段" width="120" />
      </el-table>
      <el-empty v-if="refList.length === 0" description="无引用" />
      <template #footer>
        <el-button @click="refDialogVisible = false">取消</el-button>
        <el-button type="danger" @click="confirmForceDelete" v-if="refList.length > 0">确认删除</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Upload, Delete, Brush } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getFilePage, updateFile, deleteFile, deleteFileBatch, getFileReferences, triggerFileGc } from '@/api/common/file'
import { unifiedUpload } from '@/utils/upload'
import { resolveSafeExternalUrl } from '@/utils/safeExternalUrl'
import { ButtonType } from '@/constants/buttonType'

async function customUpload(options: any) {
  try {
    await unifiedUpload(options.file)
    ElMessage.success('上传成功')
    loadList()
  } catch (e: any) {
    ElMessage.error(e.message || '上传失败')
  }
}

const query = reactive({ pageNum: 1, pageSize: 10, fileName: '' })
const tableData = ref<any[]>([])
const total = ref(0)
const multipleSelection = ref<any[]>([])
const tableLoading = ref(false)
const loadError = ref('')
const operationLoading = ref(false)
let listRequestSequence = 0

function isEnabledFlag(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true' || value === 'TRUE' || value === 'ENABLED'
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

async function loadList() {
  const requestSequence = ++listRequestSequence
  tableLoading.value = true
  loadError.value = ''
  try {
    const res = await getFilePage(query)
    if (requestSequence !== listRequestSequence) return
    const page = res.data && typeof res.data === 'object' ? res.data : {}
    const rows = Array.isArray(page.records) ? page.records : Array.isArray(page.list) ? page.list : []
    tableData.value = rows
    total.value = toFiniteNumber(page.total, rows.length)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableData.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '文件列表加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) tableLoading.value = false
  }
}
function handleSearch() { query.pageNum = 1; loadList() }
function resetQuery() { query.fileName = ''; query.pageNum = 1; loadList() }
function handleSizeChange(size: number) { query.pageSize = size; query.pageNum = 1; loadList() }
function handleSelectionChange(selection: any[]) { multipleSelection.value = selection }
async function changeEnable(row: any, val: number) {
  if (operationLoading.value) return
  operationLoading.value = true
  try {
    await updateFile({ id: row.id, enable: val })
    row.enable = val
    ElMessage.success('操作成功')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '文件状态更新失败，请重试')
    await loadList()
  } finally {
    operationLoading.value = false
  }
}
async function handleDelete(row: any) {
  if (operationLoading.value) return
  try {
    if (toFiniteNumber(row.refCount) > 0) {
      const res = await getFileReferences(row.id)
      refList.value = Array.isArray(res.data) ? res.data : []
      pendingDeleteId.value = row.id
      refDialogVisible.value = true
      return
    }
    await ElMessageBox.confirm('确认删除该文件吗？', '提示', { type: 'warning' })
    await deleteFile(row.id)
    ElMessage.success('删除成功')
    loadList()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '文件删除失败，请重试')
  }
}
async function confirmForceDelete() {
  if (pendingDeleteId.value == null) return
  if (operationLoading.value) return
  operationLoading.value = true
  try {
    await deleteFile(pendingDeleteId.value)
    ElMessage.success('删除成功')
    refDialogVisible.value = false
    pendingDeleteId.value = null
    loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '文件删除失败，请重试')
  } finally {
    operationLoading.value = false
  }
}
async function handleBatchDelete() {
  const ids = multipleSelection.value.map(v => v.id)
  if (!ids.length || operationLoading.value) return
  operationLoading.value = true
  try {
    await deleteFileBatch(ids)
    ElMessage.success('批量删除成功')
    multipleSelection.value = []
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '文件批量删除失败，请重试')
  } finally {
    operationLoading.value = false
  }
}

const previewVisible = ref(false)
const previewUrl = ref('')

// 存储方式映射
const storageTypeMap: Record<number, { label: string; type: string }> = {
  1: { label: '本地存储', type: 'info' },
  2: { label: 'OSS', type: 'success' },
  3: { label: 'COS', type: 'warning' },
  4: { label: 'MinIO', type: 'danger' },
}
function storageLabel(configId: number | null) {
  if (!configId) return '本地存储'
  return storageTypeMap[configId]?.label || '配置#' + configId
}
function storageTagType(configId: number | null) {
  if (!configId) return 'info'
  return storageTypeMap[configId]?.type || 'info'
}

const refDialogVisible = ref(false)
const refList = ref<any[]>([])
const pendingDeleteId = ref<number | null>(null)
function preview(url: string) {
  const safeUrl = resolveSafeExternalUrl(url)
  if (!safeUrl) {
    ElMessage.warning('预览地址无效，请检查文件记录')
    return
  }
  const pathname = new URL(safeUrl).pathname.toLowerCase()
  const isImage = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'].some(ext => pathname.endsWith(ext))
  if (isImage) {
    previewUrl.value = safeUrl
    previewVisible.value = true
    return
  }
  window.open(safeUrl, '_blank', 'noopener,noreferrer')
}

function download(url: string) {
  const safeUrl = resolveSafeExternalUrl(url)
  if (!safeUrl) {
    ElMessage.warning('下载地址无效，请检查文件记录')
    return
  }
  window.open(safeUrl, '_blank', 'noopener,noreferrer')
}
async function handleGc() {
  if (operationLoading.value) return
  try {
    await ElMessageBox.confirm('将清理所有无引用的文件，确认执行？', '清理垃圾文件', { type: 'warning' })
    const res = await triggerFileGc()
    ElMessage.success(res.data || '清理完成')
    loadList()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '垃圾文件清理失败，请重试')
  }
}
onMounted(() => { loadList() })
</script>

<style scoped>
.preview-image {
  display: block;
  width: 100%;
  height: auto;
  max-height: min(60vh, 520px);
  object-fit: contain;
}
</style>
