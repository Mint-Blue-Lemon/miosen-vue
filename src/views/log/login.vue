<template>
  <div class="table-page">
    <el-card shadow="never" class="search-card">
      <el-form @submit.prevent :inline="true" :model="query" class="search-form">
        <el-form-item label="用户名">
          <el-input v-model="query.username" placeholder="请输入用户名" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="IP地址">
          <el-input v-model="query.ipaddr" placeholder="请输入IP地址" clearable style="width: 180px" />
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
        <el-table-column prop="username" label="用户名" width="120" />
        <el-table-column prop="ip" label="IP地址" width="140" />
        <el-table-column prop="device" label="设备" min-width="150" show-overflow-tooltip />
        <el-table-column prop="platform" label="平台" width="120" />
        <el-table-column prop="power" label="状态" width="80" align="center">
          <template #default="scope"><DictTag type="sys_verify_status" :value="scope.row.power" size="small" /></template>
        </el-table-column>
        <el-table-column prop="modificationTime" label="登录时间" width="170" align="center" />
        <el-table-column label="操作" width="80" align="center" fixed="right">
          <template #default="scope">
            <el-button type="danger" link size="small" :loading="deleteLoading === Number(scope.row.id)" :disabled="cleanLoading || (deleteLoading !== null && deleteLoading !== Number(scope.row.id))" @click="handleDelete(scope.row)" v-hasPermi="[ButtonType.DELETE]">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @current-change="loadList" @size-change="handleSizeChange" />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Delete } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getLoginLogPage, deleteLoginLog, cleanLoginLog } from '@/api/management/log'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'

const query = reactive({ pageNum: 1, pageSize: 10, username: '', ipaddr: '' })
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
    const res = await getLoginLogPage({ ...query })
    const page = res.data as any
    const rows = Array.isArray(page) ? page : page?.records || page?.list
    if (requestSequence !== listRequestSequence) return
    tableData.value = Array.isArray(rows) ? rows : []
    total.value = Number(page?.total) || (Array.isArray(page) ? tableData.value.length : 0)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableData.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '登录日志加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) loading.value = false
  }
}
function resetQuery() { query.username = ''; query.ipaddr = ''; query.pageNum = 1; void loadList() }
function handleSizeChange(size: number) { query.pageSize = size; query.pageNum = 1; void loadList() }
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
    await deleteLoginLog(id)
    ElMessage.success('删除成功')
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '登录日志删除失败，请重试')
  } finally {
    if (deleteLoading.value === id) deleteLoading.value = null
  }
}
async function handleClean() {
  if (cleanLoading.value || deleteLoading.value !== null) return
  try {
    await ElMessageBox.confirm('确认清空所有登录日志吗？此操作不可恢复！', '警告', { type: 'error' })
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error('清空确认失败，请重试')
    return
  }
  cleanLoading.value = true
  try {
    await cleanLoginLog()
    ElMessage.success('清空成功')
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '登录日志清空失败，请重试')
  } finally {
    cleanLoading.value = false
  }
}
onMounted(() => { loadList() })
</script>
