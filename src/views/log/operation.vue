<template>
  <div class="table-page">
    <el-card shadow="never" class="search-card">
      <el-form @submit.prevent :inline="true" :model="query" class="search-form">
        <el-form-item label="操作模块">
          <el-input v-model="query.title" placeholder="请输入操作模块" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="操作人员">
          <el-input v-model="query.operName" placeholder="请输入操作人员" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="业务类型">
          <DictSelect v-model="query.businessType" type="sys_oper_type" placeholder="全部" clearable width="120px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadList">搜索</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-alert v-if="loadError" class="page-alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadList">重新加载</el-button></template>
    </el-alert>

    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button type="danger" :loading="cleanLoading" :disabled="deleteLoading !== null" v-hasPermi="[ButtonType.DELETE]" @click="handleClean"><el-icon><Delete /></el-icon>清空</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="tableData" style="width: 100%">
        <el-table-column prop="id" label="日志ID" width="80" align="center" />
        <el-table-column prop="title" label="操作模块" min-width="120" />
        <el-table-column prop="businessType" label="业务类型" width="100" align="center">
          <template #default="scope"><DictTag type="sys_oper_type" :value="scope.row.businessType" size="small" /></template>
        </el-table-column>
        <el-table-column prop="operName" label="操作人员" width="100" />
        <el-table-column prop="operIp" label="操作地址" width="140" />
        <el-table-column prop="status" label="状态" width="80" align="center">
          <template #default="scope"><DictTag type="sys_oper_status" :value="scope.row.status" size="small" /></template>
        </el-table-column>
        <el-table-column prop="operTime" label="操作时间" width="170" align="center" />
        <el-table-column label="操作" width="150" align="center" fixed="right">
          <template #default="scope">
            <div class="table-actions">
              <el-button type="primary" link size="small" @click="handleViewDetail(scope.row)">详情</el-button>
              <el-button type="danger" link size="small" :loading="deleteLoading === Number(scope.row.id)" :disabled="cleanLoading || (deleteLoading !== null && deleteLoading !== Number(scope.row.id))" @click="handleDelete(scope.row)" v-hasPermi="[ButtonType.DELETE]">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @current-change="loadList" @size-change="handleSizeChange" />
      </div>
    </el-card>

    <el-dialog v-model="detailVisible" title="操作日志详情" width="min(700px, 94vw)">
      <el-descriptions class="operation-detail" :column="compact ? 1 : 2" label-width="104px" border>
        <el-descriptions-item label="操作模块">{{ detail.title }}</el-descriptions-item>
        <el-descriptions-item label="业务类型"><DictTag type="sys_oper_type" :value="detail.businessType" size="small" /></el-descriptions-item>
        <el-descriptions-item label="请求方式">{{ detail.requestMethod }}</el-descriptions-item>
        <el-descriptions-item label="操作人员">{{ detail.operName }}</el-descriptions-item>
        <el-descriptions-item label="操作地址">{{ detail.operIp }}</el-descriptions-item>
        <el-descriptions-item label="操作状态">
          <DictTag type="sys_oper_status" :value="detail.status" size="small" />
        </el-descriptions-item>
        <el-descriptions-item label="操作时间" :span="2">{{ detail.operTime }}</el-descriptions-item>
        <el-descriptions-item label="请求URL" :span="2">{{ detail.operUrl }}</el-descriptions-item>
        <el-descriptions-item label="请求参数" :span="2">{{ detail.operParam }}</el-descriptions-item>
        <el-descriptions-item label="返回参数" :span="2">{{ detail.jsonResult }}</el-descriptions-item>
        <el-descriptions-item label="错误信息" :span="2" v-if="detail.errorMsg"><span style="color: #f56c6c">{{ detail.errorMsg }}</span></el-descriptions-item>
      </el-descriptions>
      <template #footer><el-button @click="detailVisible = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Delete } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getOperLogPage, deleteOperLog, cleanOperLog } from '@/api/management/log'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'
import DictSelect from '@/components/business/DictSelect.vue'
import { useMediaQuery } from '@/composables/useMediaQuery'

const compact = useMediaQuery('(max-width: 640px)')
const query = reactive({ pageNum: 1, pageSize: 10, title: '', operName: '', businessType: '' as string | number, beginTime: '', endTime: '' })
const tableData = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
const deleteLoading = ref<number | null>(null)
const cleanLoading = ref(false)
let listRequestSequence = 0

async function loadList() {
  const requestSequence = ++listRequestSequence
  loading.value = true
  loadError.value = ''
  try {
    const res = await getOperLogPage({ ...query })
    const page = res.data as any
    const rows = Array.isArray(page) ? page : page?.records || page?.list
    if (requestSequence !== listRequestSequence) return
    tableData.value = Array.isArray(rows) ? rows : []
    total.value = Number(page?.total) || (Array.isArray(page) ? tableData.value.length : 0)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableData.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '操作日志加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) loading.value = false
  }
}
function resetQuery() { query.title = ''; query.operName = ''; query.businessType = ''; query.pageNum = 1; void loadList() }
function handleSizeChange(size: number) { query.pageSize = size; query.pageNum = 1; void loadList() }

const detailVisible = ref(false)
const detail = reactive<any>({})
function handleViewDetail(row: any) {
  for (const key of Object.keys(detail)) delete detail[key]
  Object.assign(detail, row && typeof row === 'object' ? row : {})
  detailVisible.value = true
}

async function handleDelete(row: any) {
  const id = Number(row?.id)
  if (!Number.isSafeInteger(id) || deleteLoading.value !== null || cleanLoading.value) return
  try {
    await ElMessageBox.confirm('确认删除该日志吗？', '提示', { type: 'warning' })
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error('删除确认失败，请重试')
    return
  }
  deleteLoading.value = id
  try {
    await deleteOperLog(id)
    ElMessage.success('删除成功')
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '操作日志删除失败，请重试')
  } finally {
    if (deleteLoading.value === id) deleteLoading.value = null
  }
}
async function handleClean() {
  if (cleanLoading.value || deleteLoading.value !== null) return
  try {
    await ElMessageBox.confirm('确认清空所有操作日志吗？', '警告', { type: 'error' })
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error('清空确认失败，请重试')
    return
  }
  cleanLoading.value = true
  try {
    await cleanOperLog()
    ElMessage.success('清空成功')
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '操作日志清空失败，请重试')
  } finally {
    cleanLoading.value = false
  }
}

onMounted(() => { loadList() })
</script>

<style scoped>
.operation-detail :deep(.el-descriptions__label) { white-space: nowrap; }
.operation-detail :deep(.el-descriptions__content) { overflow-wrap: anywhere; }
</style>
