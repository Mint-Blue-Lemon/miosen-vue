<template>
  <div class="table-page">
<!-- 搜索 -->
    <el-card shadow="never" class="search-card">
      <el-form @submit.prevent :inline="true" :model="queryParams" class="search-form">
        <el-form-item label="用户名">
          <el-input v-model="queryParams.username" placeholder="请输入用户名" clearable style="width: 180px" @keydown.enter="onEnter(handleSearch, $event)" />
        </el-form-item>
        <el-form-item label="昵称">
          <el-input v-model="queryParams.nickname" placeholder="请输入昵称" clearable style="width: 180px" @keydown.enter="onEnter(handleSearch, $event)" />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model="queryParams.phone" placeholder="请输入手机号" clearable style="width: 180px" @keydown.enter="onEnter(handleSearch, $event)" />
        </el-form-item>
        <el-form-item label="所属部门">
          <el-tree-select
            v-model="queryParams.deptId"
            :data="deptOptions"
            :props="{ label: 'name', value: 'id', children: 'children' }"
            placeholder="全部部门"
            check-strictly
            clearable
            filterable
            style="width: 220px"
          />
        </el-form-item>
        <el-form-item v-if="tenantEnabled && canAssignTenant" label="所属租户">
          <el-select v-model="queryParams.tenantId" placeholder="全部租户" clearable filterable style="width: 200px">
            <el-option v-for="tenant in tenantOptions" :key="tenant.id" :label="tenant.name" :value="tenant.id" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

<!-- 表格 -->
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button type="primary" :disabled="submitLoading || deleteLoading || importLoading || exportLoading" v-hasPermi="[ButtonType.ADD]" @click="handleAdd">
            <el-icon><Plus /></el-icon>新增
          </el-button>
          <el-popconfirm :disabled="!multipleSelection.length || submitLoading || deleteLoading || importLoading || exportLoading" title="确定批量删除选中的用户吗？" @confirm="handleBatchDelete">
            <template #reference>
              <el-button type="danger" :disabled="!multipleSelection.length || submitLoading || deleteLoading || importLoading || exportLoading" v-hasPermi="[ButtonType.DELETE]">
                <el-icon><Delete /></el-icon>批量删除{{ multipleSelection.length ? ` (${multipleSelection.length})` : '' }}
              </el-button>
            </template>
          </el-popconfirm>
          <el-select
            v-if="tenantEnabled && canAssignTenant"
            v-model="importTenantId"
            placeholder="选择导入租户"
            filterable
            clearable
            style="width: 170px"
          >
            <el-option v-for="tenant in tenantOptions" :key="tenant.id" :label="tenant.name" :value="tenant.id" />
          </el-select>
          <el-upload :show-file-list="false" accept=".xlsx,.xls" :before-upload="handleImport" style="display: inline-block">
            <el-button :loading="importLoading" :disabled="submitLoading || deleteLoading || importLoading || exportLoading" v-hasPermi="[ButtonType.IMPORT]">
              <el-icon><Upload /></el-icon>导入
            </el-button>
          </el-upload>
          <el-button v-if="tenantEnabled && canAssignTenant" :icon="OfficeBuilding" @click="tenantDialogVisible = true">
            租户管理
          </el-button>
          <el-button v-if="canCreateInvitation" :icon="UserFilled" @click="openInvitationDialog">
            邀请成员
          </el-button>
          <el-button :loading="exportLoading" :disabled="submitLoading || deleteLoading || importLoading || exportLoading" v-hasPermi="[ButtonType.EXPORT]" @click="handleExport">
            <el-icon><Download /></el-icon>导出
          </el-button>
        </div>
      </div>

      <el-alert
        v-if="tableErrorMessage"
        class="table-error"
        :title="tableErrorMessage"
        type="error"
        show-icon
        :closable="false"
      >
        <template #default><el-button link type="primary" @click="loadData">重新加载</el-button></template>
      </el-alert>
      <el-alert
        v-if="auxiliaryErrorMessage"
        class="table-error"
        :title="auxiliaryErrorMessage"
        type="warning"
        show-icon
        :closable="false"
      >
        <template #default><el-button link type="primary" :loading="auxiliaryLoading" @click="loadAuxiliaryData">重新加载选项</el-button></template>
      </el-alert>
      <el-table v-loading="tableLoading" :data="tableData" @selection-change="handleSelectionChange" style="width: 100%">
        <el-table-column type="selection" width="50" align="center" />
        <el-table-column prop="id" label="ID" width="90" align="center">
          <template #default="scope">
            <span class="id-cell">
              {{ scope.row.id }}
              <el-tooltip :content="`复制用户 ID ${scope.row.id}`" placement="top">
                <el-button
                  text
                  circle
                  size="small"
                  class="copy-btn"
                  :aria-label="`复制用户 ID ${scope.row.id}`"
                  @click="copy(String(scope.row.id))"
                >
                  <CopyDocument aria-hidden="true" />
                </el-button>
              </el-tooltip>
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="username" label="账号" width="120" />
        <el-table-column prop="nickname" label="昵称" width="120" />
        <el-table-column v-if="tenantEnabled" label="所属租户" min-width="150" show-overflow-tooltip>
          <template #default="scope">{{ getTenantName(scope.row.tenantId, scope.row.tenantName) }}</template>
        </el-table-column>
        <el-table-column label="所属部门" min-width="150" show-overflow-tooltip>
          <template #default="scope">{{ getDeptNames(scope.row.deptIds) }}</template>
        </el-table-column>
        <el-table-column prop="role" label="角色" width="120" align="center">
          <template #default="scope">
            <el-tag v-if="scope.row.role === 'ROLE_ADMIN'" type="primary" size="small">超级管理员</el-tag>
            <el-tag v-else-if="scope.row.role === 'ROLE_USERADMIN'" type="warning" size="small">用户管理员</el-tag>
            <el-tag v-else-if="scope.row.role === 'ROLE_TENANT_ADMIN'" type="warning" size="small">企业管理员</el-tag>
            <el-tag v-else-if="scope.row.role === 'ROLE_USER'" type="success" size="small">用户</el-tag>
            <span v-else>{{ scope.row.role }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="gender" label="性别" width="70" align="center" />
        <el-table-column prop="email" label="邮箱" min-width="160" show-overflow-tooltip />
        <el-table-column prop="phone" label="电话" width="120" />
        <el-table-column prop="createTime" label="注册时间" width="170" align="center" />
        <el-table-column label="操作" width="240" fixed="right" align="center">
          <template #default="scope">
            <div class="table-actions">
              <el-button type="primary" link size="small" :disabled="submitLoading || deleteLoading || importLoading || exportLoading" v-hasPermi="[ButtonType.EDIT]" @click="handleEdit(scope.row)">编辑</el-button>
              <el-button type="warning" link size="small" :disabled="submitLoading || deleteLoading || importLoading || exportLoading" v-hasPermi="[ButtonType.RESET_PWD]" @click="handleResetPwd(scope.row)">重置密码</el-button>
              <el-popconfirm :disabled="submitLoading || deleteLoading || importLoading || exportLoading" title="确定删除该用户吗？" @confirm="handleDelete(scope.row.id)">
                <template #reference>
                  <el-button type="danger" link size="small" :disabled="submitLoading || deleteLoading || importLoading || exportLoading" v-hasPermi="[ButtonType.DELETE]">删除</el-button>
                </template>
              </el-popconfirm>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination
          v-model:current-page="queryParams.pageNum"
          v-model:page-size="queryParams.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </el-card>

<!-- 弹窗 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="min(720px, 94vw)" destroy-on-close :close-on-click-modal="false" :close-on-press-escape="!submitLoading" :show-close="!submitLoading" @closed="formRef?.clearValidate()">
      <el-alert v-if="formError" :title="formError" type="error" show-icon :closable="false" class="table-error" />
      <el-form @submit.prevent ref="formRef" :model="form" :rules="formRules" label-position="top" class="user-edit-form" :disabled="submitLoading">
        <el-form-item label="用户账号" prop="username">
          <el-input v-model="form.username" placeholder="请输入用户账号" />
        </el-form-item>
        <el-form-item v-if="!form.id" label="初始密码" prop="password">
          <el-input v-model="form.password" type="password" placeholder="请输入初始密码（至少6位）" show-password autocomplete="new-password" />
        </el-form-item>
        <el-form-item label="昵称" prop="nickname">
          <el-input v-model="form.nickname" placeholder="请输入昵称" />
        </el-form-item>
        <el-form-item v-if="tenantEnabled" label="所属租户" prop="tenantId">
          <el-select
            v-if="canChangeTenant"
            v-model="form.tenantId"
            placeholder="请选择正常租户"
            filterable
            style="width: 100%"
          >
            <el-option v-for="tenant in tenantOptions" :key="tenant.id" :label="tenant.name" :value="tenant.id" />
          </el-select>
          <el-input v-else :model-value="getTenantName(form.tenantId)" disabled />
        </el-form-item>
        <el-form-item label="角色" prop="role">
          <el-select v-model="form.role" placeholder="请选择角色" clearable style="width: 100%">
            <el-option v-for="item in roleOptions" :key="item.name" :label="item.name" :value="item.flag" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属部门" prop="deptId">
          <el-tree-select
            v-model="form.deptId"
            :data="deptOptions"
            :props="{ label: 'name', value: 'id', children: 'children' }"
            placeholder="不指定则不归属具体部门"
            check-strictly
            clearable
            filterable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" placeholder="请输入邮箱" />
        </el-form-item>
        <el-form-item label="电话" prop="phone">
          <el-input v-model="form.phone" placeholder="请输入电话" />
        </el-form-item>
        <el-form-item label="性别" prop="gender">
          <DictSelect v-model="form.gender" type="sys_user_sex" />
        </el-form-item>
        <el-form-item label="生日" prop="birthday">
          <el-date-picker v-model="form.birthday" type="date" placeholder="请选择生日" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="地址" prop="address" class="full-width-field">
          <el-input v-model="form.address" type="textarea" placeholder="请输入地址" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="submitLoading" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="pwdDialogVisible" title="重置密码" width="min(440px, 94vw)" destroy-on-close :close-on-click-modal="false" :close-on-press-escape="!pwdLoading" :show-close="!pwdLoading" @closed="pwdFormRef?.clearValidate()">
      <el-alert v-if="passwordError" :title="passwordError" type="error" show-icon :closable="false" class="table-error" />
      <el-form @submit.prevent ref="pwdFormRef" :model="pwdForm" :rules="pwdFormRules" label-position="top" :disabled="pwdLoading">
        <el-form-item label="用户名">
          <el-input :model-value="pwdForm.username" disabled />
        </el-form-item>
        <el-form-item label="新密码" prop="password">
          <el-input v-model="pwdForm.password" type="password" placeholder="请输入新密码" show-password autocomplete="new-password" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="pwdLoading" @click="pwdDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="pwdLoading" @click="handlePwdSubmit">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="invitationDialogVisible" title="邀请企业成员" width="min(520px, calc(100vw - 32px))" destroy-on-close :close-on-click-modal="false" :close-on-press-escape="!invitationLoading" :show-close="!invitationLoading">
      <el-alert v-if="invitationError" :title="invitationError" type="error" show-icon :closable="false" class="table-error" />
      <el-alert v-if="invitationOptionsError" :title="invitationOptionsError" type="warning" show-icon :closable="false" class="table-error">
        <template #default><el-button link type="primary" :loading="invitationOptionsLoading" @click="loadInvitationDepartments">重新加载部门</el-button></template>
      </el-alert>
      <el-form @submit.prevent ref="invitationFormRef" :model="invitationForm" :rules="invitationFormRules" label-position="top" :disabled="invitationLoading || Boolean(generatedInvitationCode)">
        <el-form-item label="加入部门">
          <el-tree-select
            v-model="invitationForm.deptId"
            :data="invitationDeptOptions"
            :props="{ label: 'name', value: 'id', children: 'children' }"
            placeholder="不指定则加入企业根部门"
            check-strictly
            clearable
            filterable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="邀请角色" prop="roleFlag">
          <el-segmented v-model="invitationForm.roleFlag" :options="invitationRoleOptions" block />
        </el-form-item>
        <el-form-item label="可用次数" prop="maxUses">
          <el-input-number v-model="invitationForm.maxUses" :min="1" :max="1000" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="有效时长" prop="expireHours">
          <div class="duration-control">
            <el-input-number v-model="invitationForm.expireHours" :min="1" :max="720" controls-position="right" />
            <span class="field-suffix">小时</span>
          </div>
        </el-form-item>
      </el-form>

      <el-alert v-if="generatedInvitationCode" type="success" :closable="false" show-icon>
        <template #title>邀请码已创建</template>
        <el-input class="invitation-code" :model-value="generatedInvitationCode" readonly>
          <template #append>
            <el-button :icon="CopyDocument" @click="copy(generatedInvitationCode)">复制</el-button>
          </template>
        </el-input>
      </el-alert>

      <template #footer>
        <el-button :disabled="invitationLoading" @click="invitationDialogVisible = false">关闭</el-button>
        <el-button v-if="!generatedInvitationCode" type="primary" :loading="invitationLoading" :disabled="invitationOptionsLoading || Boolean(invitationOptionsError)" @click="handleCreateInvitation">创建邀请码</el-button>
      </template>
    </el-dialog>

    <el-dialog v-if="tenantEnabled" v-model="tenantDialogVisible" title="租户管理" width="min(1400px, 96vw)" top="4vh" destroy-on-close>
      <div class="tenant-dialog-body">
        <TenantManagement />
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { Plus, Delete, Upload, Download, CopyDocument, OfficeBuilding, UserFilled } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  deleteUser,
  deleteUserBatch,
  exportUser,
  getRoleList,
  getUserPage,
  hasRequiredTenant,
  importUser,
  normalizeUserPage,
  resetUserPassword,
  saveUser,
  type RoleOption,
  type UserQueryParams,
  type UserRecord,
  type UserSavePayload,
} from '@/api/management/user'
import { createTenantInvitation } from '@/api/common/social'
import { getDeptTree } from '@/api/management/dept'
import { getTenantPage, type TenantRecord } from '@/api/management/tenant'
import { ButtonType } from '@/constants/buttonType'
import DictSelect from '@/components/business/DictSelect.vue'
import TenantManagement from '@/views/system/tenant/index.vue'
import { useClipboard } from '@/hooks/useClipboard'
import { usePermission } from '@/hooks/usePermission'
import { useEnterConfirm } from '@/hooks/useEnterConfirm'
import { useSingleFlight } from '@/hooks/useSingleFlight'
import { useRuntimeConfigStore, useUserStore } from '@/stores'
import { notifyExportTaskCreated } from '@/utils/exportTask'

const { copy } = useClipboard()
const { onEnter } = useEnterConfirm()
const { run: runDelete } = useSingleFlight()
const { run: runBatchDelete } = useSingleFlight()
const { run: runExport } = useSingleFlight()
const userStore = useUserStore()
const runtimeConfigStore = useRuntimeConfigStore()
const tenantEnabled = computed(() => runtimeConfigStore.tenantEnabled)
const invitationEnabled = computed(() => runtimeConfigStore.invitationEnabled)

type InvitableRole = 'ROLE_USER' | 'ROLE_TENANT_ADMIN'

interface DeptTreeNode {
  id: number
  name: string
  children?: DeptTreeNode[]
}

interface InvitationForm {
  deptId?: number
  roleFlag: InvitableRole
  maxUses: number
  expireHours: number
}

type UserForm = Omit<UserSavePayload, 'tenantId'> & {
  tenantId: number | undefined
}

const { hasPermi } = usePermission()
const canAssignTenant = computed(() => hasPermi([ButtonType.ASSIGN]))
const isTenantAdmin = computed(() => userStore.roles.includes('ROLE_TENANT_ADMIN'))
const canChangeTenant = computed(() => tenantEnabled.value && canAssignTenant.value)
const canCreateInvitation = computed(() =>
  tenantEnabled.value
  && invitationEnabled.value
  && hasRequiredTenant(userStore.userInfo.tenantId)
  && (canAssignTenant.value || isTenantAdmin.value),
)
const queryParams = reactive<UserQueryParams>({ pageNum: 1, pageSize: 10, tenantId: undefined, deptId: undefined, username: '', nickname: '', phone: '' })
const total = ref(0)
const tableData = shallowRef<UserRecord[]>([])
const multipleSelection = shallowRef<UserRecord[]>([])
const tableLoading = ref(false)
const tableErrorMessage = shallowRef('')
const auxiliaryErrorMessage = shallowRef('')
const auxiliaryLoading = shallowRef(false)
const tenantDialogVisible = ref(false)
const invitationDialogVisible = ref(false)
const invitationFormRef = ref<FormInstance>()
const invitationLoading = ref(false)
const invitationOptionsLoading = ref(false)
const invitationOptionsError = ref('')
const invitationError = ref('')
const deptOptions = shallowRef<DeptTreeNode[]>([])
const invitationDeptOptions = shallowRef<DeptTreeNode[]>([])
const generatedInvitationCode = ref('')
const invitationRoleOptions = [
  { label: '普通成员', value: 'ROLE_USER' },
  { label: '企业管理员', value: 'ROLE_TENANT_ADMIN' },
]
const invitationForm = reactive<InvitationForm>({
  deptId: undefined,
  roleFlag: 'ROLE_USER',
  maxUses: 1,
  expireHours: 72,
})
const invitationFormRules: FormRules<InvitationForm> = {
  roleFlag: [{ required: true, message: '请选择邀请角色', trigger: 'change' }],
  maxUses: [{ required: true, message: '请输入可用次数', trigger: 'change' }],
  expireHours: [{ required: true, message: '请输入有效时长', trigger: 'change' }],
}

const dialogVisible = ref(false)
const dialogTitle = ref('新增用户')
const formRef = ref<FormInstance>()
const submitLoading = ref(false)
const formError = ref('')
const deleteLoading = shallowRef(false)
const importLoading = shallowRef(false)
const exportLoading = shallowRef(false)
const editingDeptId = shallowRef<number | undefined>(undefined)
const form = reactive<UserForm>({
  tenantId: undefined,
  deptId: undefined,
  username: '',
  password: '',
  nickname: '',
  role: 'ROLE_USER',
  email: '',
  phone: '',
  totalPoints: '',
  gender: '',
  birthday: '',
  address: '',
})
const formRules: FormRules<UserForm> = {
  username: [{ required: true, whitespace: true, message: '请输入用户账号', trigger: 'blur' }],
  email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' }],
  password: [{
    validator: (_rule, value: string, callback) => {
      if (form.id) {
        callback()
        return
      }
      if (!value || value.trim().length < 6) callback(new Error('初始密码长度不能少于6位'))
      else callback()
    },
    trigger: 'blur',
  }],
  role: [{ required: true, message: '请选择角色', trigger: 'change' }],
  tenantId: [{
    validator: (_rule, value: number | undefined, callback) => {
      if (!tenantEnabled.value || hasRequiredTenant(value)) callback()
      else callback(new Error('请选择所属租户'))
    },
    trigger: 'change',
  }],
}

const pwdDialogVisible = ref(false)
const pwdFormRef = ref<FormInstance>()
const pwdLoading = ref(false)
const passwordError = ref('')
const pwdForm = reactive({ id: 0, username: '', password: '' })
const pwdFormRules: FormRules = {
  password: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '新密码长度不能少于 6 位', trigger: 'blur' },
  ],
}

const roleOptions = shallowRef<RoleOption[]>([])
const allTenants = shallowRef<TenantRecord[]>([])
const importTenantId = shallowRef<number | undefined>()
function isEnabledTenantStatus(value: unknown): boolean {
  return value === 0 || value === '0' || value === false || value === 'NORMAL' || value === 'ENABLED'
}

function normalizeTenantStatus(value: unknown): 0 | 1 {
  return isEnabledTenantStatus(value) ? 0 : 1
}

const tenantOptions = computed(() => allTenants.value.filter(tenant => normalizeTenantStatus(tenant.status) === 0))
const tenantNameMap = computed(() => new Map(allTenants.value.map(tenant => [tenant.id, tenant.name])))
const deptNameMap = computed(() => {
  const result = new Map<number, string>()
  const visit = (nodes: DeptTreeNode[]) => {
    for (const node of nodes) {
      result.set(Number(node.id), node.name)
      if (node.children?.length) visit(node.children)
    }
  }
  visit(deptOptions.value)
  return result
})
let listRequestSequence = 0

async function loadData() {
  const requestSequence = ++listRequestSequence
  tableLoading.value = true
  tableErrorMessage.value = ''
  try {
    const res = await getUserPage(queryParams)
    if (requestSequence !== listRequestSequence) return
    const page = normalizeUserPage(res)
    if (!page) throw new Error('用户列表返回格式不正确')
    tableData.value = page.records
    total.value = page.total
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableErrorMessage.value = error instanceof Error && error.message
        ? `用户列表加载失败：${error.message}`
        : '用户列表加载失败，请检查网络连接和访问权限'
    }
  } finally {
    if (requestSequence === listRequestSequence) tableLoading.value = false
  }
}

async function loadRoles() {
  try {
    const response = await getRoleList()
    roleOptions.value = Array.isArray(response.data) ? response.data : []
  } catch (error) {
    roleOptions.value = []
    auxiliaryErrorMessage.value = error instanceof Error && error.message ? `用户选项加载失败：${error.message}` : '用户选项加载失败，请重试'
  }
}

async function loadTenants() {
  if (!tenantEnabled.value || !canAssignTenant.value) {
    allTenants.value = []
    return
  }
  try {
    const res = await getTenantPage({ pageNum: 1, pageSize: 1000 })
    const page: Partial<{ list: TenantRecord[]; records: TenantRecord[] }> = res.data && typeof res.data === 'object' ? res.data : {}
    const rows = Array.isArray(page.list) ? page.list : Array.isArray(page.records) ? page.records : []
    allTenants.value = rows
      .filter((tenant: any) => Number.isSafeInteger(Number(tenant?.id)) && Number(tenant.id) > 0)
      .map((tenant: any) => ({
        ...tenant,
        id: Number(tenant.id),
        status: normalizeTenantStatus(tenant.status),
      }))
  } catch (error) {
    allTenants.value = []
    auxiliaryErrorMessage.value = error instanceof Error && error.message ? `租户选项加载失败：${error.message}` : '租户选项加载失败，请重试'
  }
}

function getTenantName(tenantId: number | string | undefined, tenantName?: string): string {
  const normalizedId = Number(tenantId)
  if (!hasRequiredTenant(normalizedId)) return '-'
  const currentTenantName = Number(userStore.userInfo.tenantId) === normalizedId ? userStore.userInfo.tenantName : undefined
  return tenantName || tenantNameMap.value.get(normalizedId) || currentTenantName || `租户 #${normalizedId}`
}

function getDeptNames(deptIds: unknown): string {
  if (!Array.isArray(deptIds)) return '-'
  const names = deptIds
    .map(id => deptNameMap.value.get(Number(id)))
    .filter((name): name is string => Boolean(name))
  return names.length ? names.join('、') : '-'
}

function normalizeDeptTree(value: unknown): DeptTreeNode[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const source = item as Record<string, unknown>
    const id = Number(source.id)
    const name = String(source.name ?? '')
    if (!Number.isSafeInteger(id) || id <= 0 || !name) return []
    return [{
      id,
      name,
      children: normalizeDeptTree(source.children),
    }]
  })
}

async function loadDepartments() {
  try {
    const response = await getDeptTree()
    deptOptions.value = normalizeDeptTree(response.data)
  } catch (error) {
    deptOptions.value = []
    auxiliaryErrorMessage.value = error instanceof Error && error.message ? `部门选项加载失败：${error.message}` : '部门选项加载失败，请重试'
  }
}

async function loadAuxiliaryData() {
  if (auxiliaryLoading.value) return
  auxiliaryErrorMessage.value = ''
  auxiliaryLoading.value = true
  try {
    await Promise.all([loadRoles(), loadTenants(), loadDepartments()])
  } finally {
    auxiliaryLoading.value = false
  }
}

function handleSearch() {
  queryParams.pageNum = 1
  void loadData()
}

function handleReset() {
  queryParams.username = ''
  queryParams.nickname = ''
  queryParams.phone = ''
  queryParams.tenantId = undefined
  queryParams.deptId = undefined
  queryParams.pageNum = 1
  void loadData()
}

function handleSelectionChange(selection: UserRecord[]) {
  multipleSelection.value = selection
}

function handleAdd() {
  formError.value = ''
  dialogTitle.value = '新增用户'
  resetForm()
  dialogVisible.value = true
}

function handleEdit(row: UserRecord) {
  formError.value = ''
  dialogTitle.value = '编辑用户'
  resetForm()
  Object.assign(form, {
    id: row.id,
    tenantId: hasRequiredTenant(Number(row.tenantId)) ? Number(row.tenantId) : undefined,
    deptId: Array.isArray(row.deptIds) && row.deptIds.length ? Number(row.deptIds[0]) : undefined,
    username: row.username,
    nickname: row.nickname,
    role: row.role,
    password: '',
    email: row.email,
    phone: row.phone,
    totalPoints: String(row.totalPoints ?? ''),
    gender: row.gender,
    birthday: row.birthday,
    address: row.address,
    version: row.version,
  })
  editingDeptId.value = form.deptId
  dialogVisible.value = true
}

function resetForm() {
  editingDeptId.value = undefined
  Object.assign(form, {
    id: undefined,
    tenantId: !tenantEnabled.value
      ? undefined
      : canAssignTenant.value ? undefined : userStore.userInfo.tenantId,
    username: '',
    password: '',
    nickname: '',
    role: 'ROLE_USER',
    deptId: undefined,
    email: '',
    phone: '',
    totalPoints: '',
    gender: '',
    birthday: '',
    address: '',
    version: undefined,
  })
}

async function handleSubmit() {
  if (submitLoading.value || deleteLoading.value || importLoading.value || exportLoading.value) return
  submitLoading.value = true
  formError.value = ''
  try {
    const valid = await validateForm(formRef.value)
    if (!valid) return
    if (tenantEnabled.value && !hasRequiredTenant(form.tenantId)) return
    const payload: UserSavePayload = {
      ...form,
      birthday: form.birthday ?? '',
      tenantId: tenantEnabled.value ? form.tenantId : undefined,
      password: form.id ? undefined : form.password,
      // 清空部门时显式传 0 触发解绑，避免“看起来删掉了其实没变”
      deptId: form.deptId ?? (editingDeptId.value ? 0 : undefined),
    }
    const response = await saveUser(payload)
    if (response.data === false) throw new Error('用户未保存，记录可能已被修改，请重新加载后重试')
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadData()
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '用户保存失败，请重试'
  } finally {
    submitLoading.value = false
  }
}

async function handleDelete(id: number) {
  if (submitLoading.value || deleteLoading.value || importLoading.value || exportLoading.value) return
  await runDelete(async () => {
    deleteLoading.value = true
    try {
      await deleteUser(id)
      ElMessage.success('删除成功')
      await loadData()
    } catch (error) {
      ElMessage.error(error instanceof Error && error.message ? error.message : '用户删除失败，请重试')
    } finally {
      deleteLoading.value = false
    }
  })
}

async function handleBatchDelete() {
  if (submitLoading.value || deleteLoading.value || importLoading.value || exportLoading.value) return
  if (!multipleSelection.value.length) {
    ElMessage.warning('请选择要删除的用户')
    return
  }
  await runBatchDelete(async () => {
    deleteLoading.value = true
    try {
      await deleteUserBatch(multipleSelection.value.map(user => user.id))
      ElMessage.success('批量删除成功')
      multipleSelection.value = []
      await loadData()
    } catch (error) {
      ElMessage.error(error instanceof Error && error.message ? error.message : '用户批量删除失败，请重试')
    } finally {
      deleteLoading.value = false
    }
  })
}

async function handleExport() {
  if (submitLoading.value || deleteLoading.value || importLoading.value || exportLoading.value) return
  await runExport(async () => {
    exportLoading.value = true
    try {
      await exportUser({
        tenantId: tenantEnabled.value && canAssignTenant.value ? queryParams.tenantId : undefined,
        deptId: queryParams.deptId,
        username: queryParams.username,
        nickname: queryParams.nickname,
        phone: queryParams.phone,
      })
      ElMessage.success('导出任务已创建，请在右下角浮窗查看进度')
      notifyExportTaskCreated()
    } catch (error) {
      ElMessage.error(error instanceof Error && error.message ? error.message : '用户导出失败，请重试')
    } finally {
      exportLoading.value = false
    }
  })
}

async function handleImport(file: File) {
  if (submitLoading.value || deleteLoading.value || importLoading.value || exportLoading.value) return false
  if (tenantEnabled.value && canAssignTenant.value && !hasRequiredTenant(importTenantId.value)) {
    ElMessage.warning('平台管理员导入用户前请选择目标租户')
    return false
  }
  importLoading.value = true
  try {
    await importUser(file, tenantEnabled.value && canAssignTenant.value ? importTenantId.value : undefined)
    ElMessage.success('导入成功')
    await loadData()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '用户导入失败，请重试')
  } finally {
    importLoading.value = false
  }
  return false
}

function handleResetPwd(row: UserRecord) {
  if (pwdLoading.value) return
  passwordError.value = ''
  pwdForm.id = row.id
  pwdForm.username = row.username
  pwdForm.password = ''
  pwdDialogVisible.value = true
}

async function handlePwdSubmit() {
  if (pwdLoading.value) return
  pwdLoading.value = true
  passwordError.value = ''
  try {
    const valid = await validateForm(pwdFormRef.value)
    if (!valid) return
    await resetUserPassword(pwdForm.id, pwdForm.password)
    ElMessage.success('密码重置成功')
    pwdDialogVisible.value = false
    pwdForm.password = ''
  } catch (error) {
    passwordError.value = error instanceof Error ? error.message : '密码重置失败，请重试'
  } finally {
    pwdLoading.value = false
  }
}

async function loadInvitationDepartments() {
  if (invitationOptionsLoading.value) return
  invitationOptionsLoading.value = true
  invitationOptionsError.value = ''
  try {
    const response = await getDeptTree()
    invitationDeptOptions.value = normalizeDeptTree(response.data)
  } catch (error) {
    invitationDeptOptions.value = []
    invitationOptionsError.value = error instanceof Error ? error.message : '部门加载失败，请重试'
  } finally {
    invitationOptionsLoading.value = false
  }
}

function openInvitationDialog() {
  if (invitationLoading.value) return
  invitationError.value = ''
  invitationForm.deptId = undefined
  invitationForm.roleFlag = 'ROLE_USER'
  invitationForm.maxUses = 1
  invitationForm.expireHours = 72
  generatedInvitationCode.value = ''
  invitationDialogVisible.value = true
  void loadInvitationDepartments()
}

async function handleCreateInvitation() {
  if (invitationLoading.value || invitationOptionsLoading.value || invitationOptionsError.value || generatedInvitationCode.value) return
  invitationLoading.value = true
  invitationError.value = ''
  try {
    const valid = await validateForm(invitationFormRef.value)
    if (!valid) return
    const response = await createTenantInvitation({ ...invitationForm })
    const code = String(response.data?.invitationCode || '')
    if (!code) {
      ElMessage.error('邀请码创建成功，但服务端未返回邀请码')
      return
    }
    generatedInvitationCode.value = code
    ElMessage.success('邀请码创建成功')
  } catch (error) {
    invitationError.value = error instanceof Error ? error.message : '邀请码创建失败，请重试'
  } finally {
    invitationLoading.value = false
  }
}

watch(tenantEnabled, (enabled) => {
  if (enabled) {
    void loadAuxiliaryData()
    return
  }
  queryParams.tenantId = undefined
  queryParams.deptId = undefined
  form.tenantId = undefined
  importTenantId.value = undefined
  tenantDialogVisible.value = false
  invitationDialogVisible.value = false
  allTenants.value = []
})

onMounted(() => {
  void Promise.all([loadData(), loadAuxiliaryData()])
})
</script>

<style scoped>
.user-edit-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 20px;
}
.full-width-field {
  grid-column: 1 / -1;
}
@media (max-width: 600px) {
  .user-edit-form { grid-template-columns: minmax(0, 1fr); }
}
.tenant-dialog-body {
  max-height: 80vh;
  overflow: auto;
}

.table-error {
  margin-bottom: 12px;
}

.duration-control {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
}

.duration-control :deep(.el-input-number) {
  flex: 1;
  width: auto;
}

.field-suffix {
  flex: none;
  color: var(--text-secondary);
}

.invitation-code {
  margin-top: 12px;
}

.id-cell {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.copy-btn {
  color: var(--text-secondary);
  width: 24px;
  min-width: 24px;
  min-height: 24px;
  padding: 0;
  font-size: 14px;
  opacity: 0;
  transition: opacity 0.2s, color 0.2s;
}
.id-cell:hover .copy-btn {
  opacity: 1;
}
.id-cell:focus-within .copy-btn,
.copy-btn:focus-visible {
  opacity: 1;
}
.copy-btn:hover {
  color: var(--el-color-primary);
}
</style>
