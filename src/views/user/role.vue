<template>
  <div class="role-page">
    <!-- 左侧：部门树 -->
    <el-card v-loading="deptLoading" shadow="never" class="dept-tree-card">
      <template #header>
        <span class="card-title">组织架构</span>
      </template>
      <el-input v-model="deptFilter" placeholder="搜索部门" clearable prefix-icon="Search" style="margin-bottom: 12px" />
      <el-tree
        ref="deptTreeRef"
        :data="deptTree"
        :props="{ label: 'name', children: 'children' }"
        node-key="id"
        default-expand-all
        highlight-current
        :filter-node-method="filterDeptNode"
        @node-click="handleDeptClick"
      >
        <template #default="{ data }">
          <span class="dept-node">
            <el-icon v-if="data.deptType === 'company'"><OfficeBuilding /></el-icon>
            <el-icon v-else-if="data.deptType === 'subsidiary'"><School /></el-icon>
            <el-icon v-else><Folder /></el-icon>
            <span>{{ data.name }}</span>
          </span>
        </template>
      </el-tree>
      <el-alert v-if="deptError" class="page-alert" :title="deptError" type="error" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="loadDepartments">重新加载</el-button></template>
      </el-alert>
    </el-card>

    <!-- 右侧：角色列表 -->
    <el-card shadow="never" class="role-table-card">
      <el-alert v-if="loadError" class="page-alert" :title="loadError" type="error" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="loadData">重新加载</el-button></template>
      </el-alert>
      <div class="table-toolbar">
        <div class="toolbar-left">
          <span class="dept-label" v-if="currentDept">
            当前部门：<el-tag type="primary">{{ currentDept.name }}</el-tag>
            <el-button link type="info" @click="handleClearDept" style="margin-left: 8px">清除筛选</el-button>
          </span>
          <span class="dept-label" v-else>全部角色</span>
        </div>
        <div class="toolbar-right">
          <el-button type="primary" v-hasPermi="[ButtonType.ADD]" @click="handleAdd"><el-icon><Plus /></el-icon>新增</el-button>
          <el-popconfirm title="确定批量删除选中的角色吗？" @confirm="handleBatchDelete">
            <template #reference><el-button type="danger" v-hasPermi="[ButtonType.DELETE]"><el-icon><Delete /></el-icon>批量删除</el-button></template>
          </el-popconfirm>
        </div>
      </div>

      <el-table v-loading="tableLoading" :data="tableData" @selection-change="handleSelectionChange" style="width: 100%" row-key="id">
        <el-table-column type="selection" width="50" align="center" :selectable="isRoleSelectable" />
        <el-table-column prop="id" label="ID" width="70" align="center" />
        <el-table-column prop="name" label="角色名称" min-width="130" />
        <el-table-column prop="flag" label="唯一标识" min-width="150" />
        <el-table-column label="归属部门" min-width="130">
          <template #default="{ row }">
            <span>{{ getDeptName(row.deptId) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="数据范围" min-width="120">
          <template #default="{ row }">
            <DictTag type="sys_data_scope" :value="row.dataScope" size="small" />
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="280" fixed="right" align="center">
          <template #default="scope">
            <div class="table-actions">
              <el-tag v-if="isManagedDefaultRole(scope.row)" type="info" size="small">系统预置</el-tag>
              <el-button v-else type="primary" link size="small" :loading="menuFetching && currentRoleId === Number(scope.row.id)" :disabled="submitLoading || deleteLoading || menuLoading || menuFetching" v-hasPermi="[ButtonType.ASSIGN]" @click="handleSelectMenu(scope.row)">分配菜单</el-button>
              <el-button v-if="!isManagedDefaultRole(scope.row)" type="success" link size="small" v-hasPermi="[ButtonType.EDIT]" @click="handleEdit(scope.row)">编辑</el-button>
              <el-popconfirm v-if="!isManagedDefaultRole(scope.row)" :disabled="Boolean(submitLoading || menuLoading || deleteLoading)" title="确定删除该角色吗？" @confirm="handleDelete(scope.row.id)">
                <template #reference><el-button type="danger" link size="small" v-hasPermi="[ButtonType.DELETE]">删除</el-button></template>
              </el-popconfirm>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination v-model:current-page="queryParams.pageNum" v-model:page-size="queryParams.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @size-change="loadData" @current-change="loadData" />
      </div>
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="min(560px, 94vw)" destroy-on-close :close-on-click-modal="false" :close-on-press-escape="!submitLoading" :show-close="!submitLoading" @closed="formRef?.clearValidate()">
      <el-alert v-if="saveError" :title="saveError" type="error" show-icon :closable="false" />
      <el-form @submit.prevent ref="formRef" :model="form" :rules="formRules" label-position="top" :disabled="submitLoading">
        <el-form-item label="角色名称" prop="name"><el-input v-model="form.name" placeholder="请输入角色名称" /></el-form-item>
        <el-form-item label="唯一标识" prop="flag"><el-input v-model="form.flag" placeholder="如 ROLE_FIN_ADMIN" /></el-form-item>
        <el-form-item label="归属部门" prop="deptId">
          <el-tree-select v-model="form.deptId" :data="deptTree" :props="{ label: 'name', children: 'children', value: 'id' }" placeholder="选择归属部门" clearable check-strictly style="width: 100%" />
        </el-form-item>
        <el-form-item label="数据范围" prop="dataScope">
          <DictSelect v-model="form.dataScope" type="sys_data_scope" value-type="number" placeholder="选择数据范围" />
        </el-form-item>
        <el-form-item label="描述" prop="description"><el-input v-model="form.description" type="textarea" :rows="2" placeholder="请输入角色描述" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="submitLoading" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 菜单分配弹窗 -->
    <el-dialog v-model="menuDialogVisible" title="菜单分配" width="min(500px, 94vw)" destroy-on-close :close-on-click-modal="false" :close-on-press-escape="!menuLoading" :show-close="!menuLoading" @close="handleMenuDialogClose">
      <el-alert v-if="menuError" :title="menuError" type="error" show-icon :closable="false" />
      <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-bottom:16px">
        <span>默认勾选上级菜单</span><el-switch v-model="checkStrictly" :disabled="menuLoading" />
      </div>
      <el-tree ref="treeRef" :data="menuData" :props="{ label: 'name', children: 'children', disabled: () => menuLoading }" show-checkbox node-key="id" :check-strictly="!checkStrictly" :default-expanded-keys="expandedKeys" :default-checked-keys="checkedKeys">
        <template #default="{ data }">
          <span class="menu-tree-node">
            <span>{{ data.name }}</span>
          </span>
        </template>
      </el-tree>
      <template #footer>
        <el-button :disabled="menuLoading" @click="menuDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="menuLoading" @click="handleSaveRoleMenu">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { ref, reactive, onMounted, onActivated, nextTick, watch } from 'vue'
import { Plus, Delete, OfficeBuilding, School, Folder } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import type { ElTree } from 'element-plus'
import { getRolePage, saveRole, deleteRole, deleteRoleBatch, getRoleMenu, setRoleMenu } from '@/api/management/role'
import { getAssignableMenuTree } from '@/api/management/menu'
import { getDeptTree } from '@/api/management/dept'
import { ButtonType } from '@/constants/buttonType'
import { useUserStore } from '@/stores'
import { useEnterConfirm } from '@/hooks/useEnterConfirm'
import { useSingleFlight } from '@/hooks/useSingleFlight'
import DictSelect from '@/components/business/DictSelect.vue'
import DictTag from '@/components/business/DictTag.vue'

const userStore = useUserStore()
const { onEnter } = useEnterConfirm()
const { run: runDelete } = useSingleFlight()
const { run: runBatchDelete } = useSingleFlight()
const { run: runSaveMenu } = useSingleFlight()

// ===== 部门树 =====
const deptTreeRef = ref<InstanceType<typeof ElTree>>()
const deptTree = ref<any[]>([])
const deptFilter = ref('')
const currentDept = ref<any>(null)
const deptNameMap = ref<Map<number, string>>(new Map())
const deptLoading = ref(false)
const deptError = ref('')

watch(deptFilter, (val) => deptTreeRef.value?.filter(val))

function filterDeptNode(value: string, data: any) {
  if (!value) return true
  return data.name.includes(value)
}

function buildDeptNameMap(list: any[]) {
  for (const item of list) {
    const id = Number(item?.id)
    if (Number.isFinite(id)) deptNameMap.value.set(id, String(item?.name ?? ''))
    if (Array.isArray(item?.children) && item.children.length) buildDeptNameMap(item.children)
  }
}

function getDeptName(deptId: number | null) {
  const id = Number(deptId)
  if (!Number.isFinite(id) || id <= 0) return '-'
  return deptNameMap.value.get(id) || '-'
}

function handleDeptClick(data: any) {
  currentDept.value = data
  queryParams.deptId = data.id
  queryParams.pageNum = 1
  loadData()
}

function handleClearDept() {
  currentDept.value = null
  queryParams.deptId = undefined
  queryParams.pageNum = 1
  deptTreeRef.value?.setCurrentKey(undefined as any)
  loadData()
}

// ===== 角色列表 =====
const queryParams = reactive({ pageNum: 1, pageSize: 10, name: '', deptId: undefined as number | undefined })
const total = ref(0)
const tableData = ref<any[]>([])
const multipleSelection = ref<any[]>([])
const tableLoading = ref(false)
const loadError = ref('')
const deleteLoading = ref(false)
let roleRequestSequence = 0

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeIdList(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  return value
    .map(item => Number(item))
    .filter(item => Number.isSafeInteger(item) && item > 0)
}

async function loadData() {
  const requestSequence = ++roleRequestSequence
  tableLoading.value = true
  loadError.value = ''
  try {
    const res = await getRolePage({ ...queryParams })
    if (requestSequence !== roleRequestSequence) return
    const page = res.data && typeof res.data === 'object' ? res.data : {}
    const rows = Array.isArray(page.list) ? page.list : Array.isArray(page.records) ? page.records : []
    tableData.value = rows
    total.value = toFiniteNumber(page.total, rows.length)
  } catch (error) {
    if (requestSequence === roleRequestSequence) {
      tableData.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '角色列表加载失败，请重试'
    }
  } finally {
    if (requestSequence === roleRequestSequence) tableLoading.value = false
  }
}

function handleSearch() { queryParams.pageNum = 1; loadData() }
function handleReset() { queryParams.name = ''; queryParams.pageNum = 1; loadData() }
function handleSelectionChange(s: any[]) { multipleSelection.value = s }

function isManagedDefaultRole(role: any) {
  return String(role?.flag ?? '') === 'ROLE_TENANT_ADMIN'
    && toFiniteNumber(role?.tenantId, 0) > 0
}

function isRoleSelectable(role: any) {
  return !isManagedDefaultRole(role)
}

// ===== 新增/编辑 =====
const dialogVisible = ref(false)
const dialogTitle = ref('新增角色')
const formRef = ref<FormInstance>()
const submitLoading = ref(false)
const saveError = ref('')
const form = reactive({
  id: undefined as number | undefined,
  name: '',
  flag: '',
  description: '',
  deptId: undefined as number | undefined,
  dataScope: 5,
  version: undefined as number | undefined,
})
const formRules: FormRules = {
  name: [{ required: true, whitespace: true, message: '请输入角色名称', trigger: 'blur' }],
  flag: [
    { required: true, message: '请输入唯一标识', trigger: 'blur' },
    { pattern: /^ROLE_[A-Z0-9_]{1,56}$/, message: '请使用 ROLE_ 开头的大写字母、数字和下划线', trigger: 'blur' },
  ],
  dataScope: [{ required: true, message: '请选择数据范围', trigger: 'change' }],
}

function handleAdd() {
  if (submitLoading.value || deleteLoading.value || menuLoading.value) return
  saveError.value = ''
  dialogTitle.value = '新增角色'
  resetForm()
  // 默认选中当前筛选的部门
  if (currentDept.value) form.deptId = currentDept.value.id
  dialogVisible.value = true
}

function handleEdit(row: any) {
  if (submitLoading.value || deleteLoading.value || menuLoading.value) return
  saveError.value = ''
  dialogTitle.value = '编辑角色'
  resetForm()
  Object.assign(form, {
    id: row.id,
    name: row.name,
    flag: row.flag,
    description: row.description,
    deptId: Number.isFinite(Number(row.deptId)) && Number(row.deptId) > 0 ? Number(row.deptId) : undefined,
    dataScope: row.dataScope == null ? 5 : toFiniteNumber(row.dataScope, 5),
    version: row.version,
  })
  dialogVisible.value = true
}

function resetForm() {
  form.id = undefined
  form.name = ''
  form.flag = ''
  form.description = ''
  form.deptId = undefined
  form.dataScope = 5
  form.version = undefined
}

async function handleSubmit() {
  if (submitLoading.value || deleteLoading.value || menuLoading.value) return
  submitLoading.value = true
  saveError.value = ''
  try {
    const valid = await validateForm(formRef.value)
    if (!valid) return
    const response = await saveRole({ ...form })
    if (response.data === false) throw new Error('角色未保存，请重新加载后重试')
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : '角色保存失败，请重试'
  } finally { submitLoading.value = false }
}

async function handleDelete(id: number) {
  if (deleteLoading.value || submitLoading.value || menuLoading.value) return
  deleteLoading.value = true
  await runDelete(async () => {
    try {
      await deleteRole(id)
      ElMessage.success('删除成功')
      await loadData()
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '角色删除失败，请重试')
    } finally {
      deleteLoading.value = false
    }
  })
}

async function handleBatchDelete() {
  if (!multipleSelection.value.length) {
    ElMessage.warning('请选择要删除的角色')
    return
  }
  if (deleteLoading.value || submitLoading.value || menuLoading.value) return
  deleteLoading.value = true
  await runBatchDelete(async () => {
    try {
      await deleteRoleBatch(multipleSelection.value.map(v => v.id))
      ElMessage.success('批量删除成功')
      await loadData()
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '角色批量删除失败，请重试')
    } finally {
      deleteLoading.value = false
    }
  })
}

// ===== 菜单分配 =====
const menuDialogVisible = ref(false)
const menuLoading = ref(false)
const menuFetching = ref(false)
const menuError = ref('')
const treeRef = ref<InstanceType<typeof ElTree>>()
const menuData = ref<any[]>([])
const expandedKeys = ref<number[]>([])
const checkedKeys = ref<number[]>([])
const allMenuIds = ref<number[]>([])
const checkStrictly = ref(false)
const currentRoleId = ref(0)
const currentRoleFlag = ref('')
let menuRequestSequence = 0

async function handleSelectMenu(role: any) {
  if (submitLoading.value || deleteLoading.value || menuLoading.value || menuFetching.value) return
  const roleId = toFiniteNumber(role?.id)
  if (!roleId) return
  const requestSequence = ++menuRequestSequence
  menuFetching.value = true
  menuError.value = ''
  currentRoleId.value = roleId
  currentRoleFlag.value = String(role?.flag ?? '')
  menuData.value = []
  expandedKeys.value = []
  checkedKeys.value = []
  allMenuIds.value = []
  try {
    const targetTenantId = toFiniteNumber(role?.tenantId, 0) || undefined
    const [menuRes, roleMenuRes] = await Promise.all([
      getAssignableMenuTree(targetTenantId),
      getRoleMenu(roleId),
    ])
    if (requestSequence !== menuRequestSequence || currentRoleId.value !== roleId) return
    menuData.value = Array.isArray(menuRes.data) ? menuRes.data : []
    expandedKeys.value = normalizeIdList(menuData.value.map((v: any) => v?.id))
    checkedKeys.value = normalizeIdList(roleMenuRes.data)
    allMenuIds.value = collectMenuIds(menuData.value)
    menuDialogVisible.value = true
    await nextTick()
    if (requestSequence === menuRequestSequence && treeRef.value) {
      allMenuIds.value.forEach(id => {
        if (!checkedKeys.value.includes(id)) treeRef.value!.setChecked(id, false, false)
      })
    }
  } catch (error) {
    if (requestSequence === menuRequestSequence) ElMessage.error(error instanceof Error ? error.message : '菜单权限加载失败，请重试')
  } finally {
    if (requestSequence === menuRequestSequence) menuFetching.value = false
  }
}

async function handleSaveRoleMenu() {
  if (!treeRef.value) return
  await runSaveMenu(async () => {
    menuLoading.value = true
    menuError.value = ''
    try {
      const menuIds = normalizeIdList(treeRef.value!.getCheckedKeys(false))
      await setRoleMenu(currentRoleId.value, menuIds, checkStrictly.value)
      ElMessage.success('菜单分配成功')
      menuDialogVisible.value = false
      if (currentRoleFlag.value === 'ROLE_ADMIN') await userStore.logout()
    } catch (error) {
      menuError.value = error instanceof Error ? error.message : '菜单分配失败，请重试'
    } finally {
      menuLoading.value = false
    }
  })
}

function handleMenuDialogClose() { menuRequestSequence++; checkStrictly.value = false; treeRef.value?.setCheckedKeys([]) }

// ===== 初始化 =====
async function loadDepartments() {
  deptLoading.value = true
  deptError.value = ''
  try {
    const deptRes = await getDeptTree()
    deptTree.value = Array.isArray(deptRes.data) ? deptRes.data : []
    deptNameMap.value.clear()
    buildDeptNameMap(deptTree.value)
  } catch (error) {
    deptTree.value = []
    deptNameMap.value.clear()
    deptError.value = error instanceof Error && error.message ? error.message : '部门树加载失败，请重试'
  } finally {
    deptLoading.value = false
  }
}

function collectMenuIds(nodes: any[]): number[] {
  const ids: number[] = []
  for (const node of Array.isArray(nodes) ? nodes : []) {
    const id = toFiniteNumber(node?.id)
    if (id > 0) ids.push(id)
    if (Array.isArray(node?.children)) ids.push(...collectMenuIds(node.children))
  }
  return [...new Set(ids)]
}

onMounted(async () => {
  await loadDepartments()
  await loadData()
})

onActivated(() => {
  loadData()
})
</script>

<style scoped>
.role-page {
  display: flex;
  gap: 16px;
  height: 100%;
}
.dept-tree-card {
  width: 280px;
  flex-shrink: 0;
}
.dept-tree-card :deep(.el-card__body) {
  padding: 12px;
  max-height: calc(100vh - 200px);
  overflow-y: auto;
}
.card-title {
  font-weight: 600;
  font-size: 15px;
}
.menu-tree-node {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.dept-node {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}
.role-table-card {
  flex: 1;
  min-width: 0;
}
.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.toolbar-left {
  display: flex;
  align-items: center;
}
.toolbar-right {
  display: flex;
  gap: 8px;
}
.dept-label {
  font-size: 14px;
  color: var(--el-text-color-regular);
}
.table-actions {
  display: flex;
  justify-content: center;
  gap: 4px;
}
.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

@media (max-width: 900px) {
  .role-page {
    flex-direction: column;
  }

  .dept-tree-card {
    width: 100%;
  }

  .dept-tree-card :deep(.el-card__body) {
    max-height: 240px;
  }

  .role-table-card {
    flex: none;
    width: 100%;
  }
}
</style>
