<template>
  <div class="table-page">
    <el-alert v-if="loadError" class="page-alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadData">重新加载</el-button></template>
    </el-alert>
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button type="primary" :disabled="submitLoading || deleteLoading || tableLoading || Boolean(loadError)" v-hasPermi="[ButtonType.ADD]" @click="handleAdd()"><el-icon><Plus /></el-icon>新增部门</el-button>
        </div>
      </div>

      <el-table v-loading="tableLoading" :data="tableData" row-key="id" default-expand-all :tree-props="{ children: 'children', hasChildren: 'hasChildren' }" style="width: 100%">
        <el-table-column prop="name" label="部门名称" min-width="180" />
        <el-table-column prop="deptCode" label="部门编码" width="130" />
        <el-table-column label="部门类型" width="100" align="center">
          <template #default="scope"><DictTag v-if="scope.row.deptType" type="sys_dept_type" :value="scope.row.deptType" size="small" /></template>
        </el-table-column>
        <el-table-column prop="leader" label="负责人" width="100" />
        <el-table-column prop="phone" label="联系电话" width="130" />
        <el-table-column prop="email" label="邮箱" min-width="160" />
        <el-table-column prop="orderNum" label="排序" width="70" align="center" />
        <el-table-column prop="status" label="状态" width="80" align="center">
          <template #default="scope"><DictTag type="sys_common_status" :value="scope.row.status" size="small" /></template>
        </el-table-column>
        <el-table-column label="操作" width="200" align="center" fixed="right">
          <template #default="scope">
            <div class="table-actions">
              <el-button type="primary" link size="small" v-hasPermi="[ButtonType.ADD]" @click="handleAdd(scope.row)">新增</el-button>
              <el-button type="success" link size="small" v-hasPermi="[ButtonType.EDIT]" @click="handleEdit(scope.row)">编辑</el-button>
              <el-popconfirm :disabled="submitLoading" title="确定删除该部门吗？" @confirm="handleDelete(scope.row.id)">
                <template #reference><el-button type="danger" link size="small" v-hasPermi="[ButtonType.DELETE]">删除</el-button></template>
              </el-popconfirm>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="min(560px, 94vw)" destroy-on-close :close-on-click-modal="false" :close-on-press-escape="!submitLoading" :show-close="!submitLoading" @closed="formRef?.clearValidate()">
      <el-alert v-if="saveError" :title="saveError" type="error" show-icon :closable="false" />
      <el-form @submit.prevent ref="formRef" :model="form" :rules="formRules" label-position="top" :disabled="submitLoading">
        <el-form-item label="上级部门" prop="parentId">
          <el-tree-select v-model="form.parentId" :data="deptTreeOptions" :props="{ label: 'name', value: 'id', children: 'children' }" check-strictly :render-after-expand="false" placeholder="选择上级部门" style="width: 100%" />
        </el-form-item>
        <el-form-item label="部门名称" prop="name"><el-input v-model="form.name" placeholder="请输入部门名称" /></el-form-item>
        <el-form-item label="部门编码" prop="deptCode"><el-input v-model="form.deptCode" placeholder="如 DEPT_RD" /></el-form-item>
        <el-form-item label="部门类型" prop="deptType">
          <DictSelect v-model="form.deptType" type="sys_dept_type" />
        </el-form-item>
        <el-form-item label="负责人" prop="leader"><el-input v-model="form.leader" placeholder="请输入负责人" /></el-form-item>
        <el-form-item label="联系电话" prop="phone"><el-input v-model="form.phone" placeholder="请输入联系电话" /></el-form-item>
        <el-form-item label="邮箱" prop="email"><el-input v-model="form.email" placeholder="请输入邮箱" /></el-form-item>
        <el-form-item label="描述" prop="description"><el-input v-model="form.description" type="textarea" :rows="2" placeholder="请输入部门描述" /></el-form-item>
        <el-form-item label="排序" prop="orderNum"><el-input-number v-model="form.orderNum" :min="0" :max="999" /></el-form-item>
        <el-form-item label="状态" prop="status">
          <DictSelect v-model="form.status" type="sys_common_status" value-type="number" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="submitLoading" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { getDeptTree, saveDept, deleteDept } from '@/api/management/dept'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'
import DictSelect from '@/components/business/DictSelect.vue'

interface DeptForm { id?: number; parentId: number; name: string; deptCode: string; deptType: string; leader: string; phone: string; email: string; description: string; orderNum: number; status: number; version?: number }

const tableData = ref<any[]>([])
const tableLoading = ref(false)
const originalParentId = ref(0)
const deptTreeOptions = computed(() => {
  const children = parentOptions(tableData.value)
  const options = [{ id: 0, name: '顶级部门', children }]
  if (originalParentId.value > 0 && !hasParentOption(children, originalParentId.value)) {
    options.push({ id: originalParentId.value, name: '保留当前上级（不可见）', children: [] })
  }
  return options
})

interface ParentOption { id: number; name: string; children: ParentOption[] }

function hasParentOption(nodes: ParentOption[], id: number): boolean {
  return nodes.some(node => node.id === id || hasParentOption(node.children, id))
}

function parentOptions(nodes: any[]): ParentOption[] {
  return nodes.filter(node => Number(node.id) !== form.id).map(node => ({
    id: Number(node.id), name: String(node.name), children: parentOptions(Array.isArray(node.children) ? node.children : []),
  }))
}

const dialogVisible = ref(false)
const dialogTitle = ref('新增部门')
const formRef = ref<FormInstance>()
const submitLoading = ref(false)
const saveError = ref('')
const loadError = ref('')
const deleteLoading = ref(false)
const form = reactive<DeptForm>({ parentId: 0, name: '', deptCode: '', deptType: 'dept', leader: '', phone: '', email: '', description: '', orderNum: 0, status: 0 })
const formRules: FormRules = {
  name: [{ required: true, whitespace: true, message: '请输入部门名称', trigger: 'blur' }],
  parentId: [{ required: true, message: '请选择上级部门', trigger: 'change' }],
  email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' }],
  deptType: [{ required: true, message: '请选择部门类型', trigger: 'change' }],
  orderNum: [{ required: true, message: '请输入排序', trigger: 'change' }],
}

async function loadData() {
  const requestSequence = ++listRequestSequence
  tableLoading.value = true
  loadError.value = ''
  try {
    const response = await getDeptTree()
    if (requestSequence !== listRequestSequence) return
    tableData.value = Array.isArray(response.data) ? response.data : []
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableData.value = []
      loadError.value = error instanceof Error && error.message ? error.message : '部门列表加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) tableLoading.value = false
  }
}
function handleAdd(row?: any) {
  if (submitLoading.value || deleteLoading.value) return
  saveError.value = ''
  dialogTitle.value = '新增部门'; resetForm(); if (row) form.parentId = toFiniteNumber(row.id); dialogVisible.value = true
}
function handleEdit(row: any) {
  if (submitLoading.value || deleteLoading.value) return
  saveError.value = ''
  dialogTitle.value = '编辑部门'
  resetForm()
  Object.assign(form, {
    id: Number.isFinite(Number(row?.id)) ? Number(row.id) : undefined,
    parentId: Number.isFinite(Number(row?.parentId)) ? Number(row.parentId) : 0,
    name: String(row?.name ?? ''),
    deptCode: String(row?.deptCode ?? ''),
    deptType: String(row?.deptType || 'dept'),
    leader: String(row?.leader ?? ''),
    phone: String(row?.phone ?? ''),
    email: String(row?.email ?? ''),
    description: String(row?.description ?? ''),
    orderNum: toFiniteNumber(row?.orderNum),
    status: toFiniteNumber(row?.status),
    version: row?.version,
  })
  originalParentId.value = form.parentId
  dialogVisible.value = true
}
function resetForm() { originalParentId.value = 0; form.id = undefined; form.parentId = 0; form.name = ''; form.deptCode = ''; form.deptType = 'dept'; form.leader = ''; form.phone = ''; form.email = ''; form.description = ''; form.orderNum = 0; form.status = 0; form.version = undefined }
async function handleSubmit() {
  if (submitLoading.value || deleteLoading.value) return
  submitLoading.value = true
  saveError.value = ''
  try {
    const valid = await validateForm(formRef.value)
    if (!valid) return
    const response = await saveDept({ ...form })
    if (response.data === false) throw new Error('部门未保存，请重新加载后重试')
    ElMessage.success('操作成功')
    dialogVisible.value = false
    await loadData()
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : '部门保存失败，请重试'
  } finally { submitLoading.value = false }
}
async function handleDelete(id: number) {
  if (deleteLoading.value || submitLoading.value) return
  deleteLoading.value = true
  try {
    const response = await deleteDept(id)
    if (response.data === false) throw new Error('部门未删除，请刷新后重试')
    ElMessage.success('删除成功')
    await loadData()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '部门删除失败，请重试')
  } finally { deleteLoading.value = false }
}
let listRequestSequence = 0

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

onMounted(() => { void loadData() })
</script>
