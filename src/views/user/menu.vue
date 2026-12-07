<template>
  <div class="table-page">
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParams" class="search-form" @submit.prevent="handleSearch">
        <el-form-item label="菜单名称">
          <el-input v-model="queryParams.name" name="menuName" autocomplete="off" placeholder="请输入菜单名称…" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" native-type="submit">搜索</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-alert v-if="loadError" class="page-alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadData">重新加载</el-button></template>
    </el-alert>

    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button type="primary" v-hasPermi="[ButtonType.ADD]" @click="handleAdd(null)"><el-icon><Plus /></el-icon>新增菜单</el-button>
          <el-popconfirm :disabled="submitLoading || deleteLoading" title="确定批量删除选中的菜单吗？" @confirm="handleBatchDelete">
            <template #reference>
              <el-button type="danger" v-hasPermi="[ButtonType.DELETE]"><el-icon><Delete /></el-icon>批量删除</el-button>
            </template>
          </el-popconfirm>
        </div>
      </div>

      <el-table v-loading="tableLoading" :data="filteredTableData" row-key="id" :tree-props="{ children: 'children' }" default-expand-all @selection-change="handleSelectionChange" style="width: 100%">
        <el-table-column type="selection" width="50" align="center" />
        <el-table-column prop="name" label="名称" min-width="200" />
        <el-table-column label="类型" width="80" align="center">
          <template #default="scope">
            <DictTag type="sys_menu_type" :value="scope.row.menuType" size="small" />
          </template>
        </el-table-column>
        <el-table-column prop="path" label="路径" min-width="120" />
        <el-table-column prop="pagePath" label="页面路径" min-width="120" />
        <el-table-column label="图标" align="center" width="70">
          <template #default="scope">
            <el-icon v-if="scope.row.icon" :size="18"><component :is="scope.row.icon" /></el-icon>
          </template>
        </el-table-column>
        <el-table-column label="按钮类型" width="100" align="center">
          <template #default="scope">
            <DictTag v-if="scope.row.buttonType" type="sys_button_type" :value="scope.row.buttonType" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="状态" width="70" align="center">
          <template #default="scope">
            <DictTag v-if="scope.row.menuType !== 'F'" type="sys_common_status" :value="scope.row.status" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="可见" width="70" align="center">
          <template #default="scope">
            <DictTag v-if="scope.row.menuType !== 'F'" type="sys_visible" :value="scope.row.visible" size="small" />
          </template>
        </el-table-column>
        <el-table-column prop="sortNum" label="排序" width="60" align="center" />
        <el-table-column prop="description" label="描述" min-width="120" show-overflow-tooltip />
        <el-table-column label="操作" width="200" align="center" fixed="right">
          <template #default="scope">
            <div class="table-actions">
              <el-button v-if="scope.row.menuType !== 'F'" type="primary" link size="small" :disabled="submitLoading || deleteLoading" v-hasPermi="[ButtonType.ADD]" @click="handleAdd(scope.row.id)">新增</el-button>
              <el-button type="primary" link size="small" :disabled="submitLoading || deleteLoading" v-hasPermi="[ButtonType.EDIT]" @click="handleEdit(scope.row)">编辑</el-button>
              <el-button type="danger" link size="small" :disabled="submitLoading || deleteLoading" v-hasPermi="[ButtonType.DELETE]" @click="handleDelete(scope.row.id)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新增/编辑菜单弹窗 -->
    <el-dialog :close-on-click-modal="false" :close-on-press-escape="!submitLoading" :show-close="!submitLoading" v-model="dialogVisible" :title="dialogTitle" width="min(620px, 94vw)" destroy-on-close>
      <el-form :disabled="submitLoading" @submit.prevent ref="formRef" :model="form" :rules="formRules" label-width="80px" class="menu-form">
        <!-- 基本信息 -->
        <div class="form-section">
          <div class="form-section__title">基本信息</div>
          <el-form-item label="菜单类型" prop="menuType">
            <el-radio-group v-model="form.menuType" @change="handleMenuTypeChange">
              <el-radio-button value="M">目录</el-radio-button>
              <el-radio-button value="C">菜单</el-radio-button>
              <el-radio-button value="F" :disabled="editingHasChildren">按钮</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="上级菜单" prop="pid">
            <el-tree-select v-model="form.pid" :data="menuTreeOptions" :props="{ label: 'name', value: 'id', children: 'children' }" check-strictly :render-after-expand="false" placeholder="选择上级菜单" clearable style="width: 100%" />
          </el-form-item>
          <el-form-item label="名称" prop="name">
            <el-input v-model="form.name" placeholder="请输入菜单名称" />
          </el-form-item>
        </div>

        <!-- 路由配置 -->
        <template v-if="form.menuType !== 'F'">
          <el-divider />
          <div class="form-section">
            <div class="form-section__title">路由配置</div>
            <el-form-item label="路径" prop="path">
              <el-input v-model="form.path" placeholder="请输入路由路径，如 /system/user" />
            </el-form-item>
            <el-form-item v-if="form.menuType === 'C'" label="页面路径" prop="pagePath">
              <el-input v-model="form.pagePath" placeholder="请输入 src/views 下的组件路径，如 user/index" />
            </el-form-item>
            <el-form-item label="图标" prop="icon">
              <el-popover :visible="iconPopoverVisible" placement="bottom-start" width="min(340px, calc(100vw - 24px))" trigger="click">
                <template #reference>
                  <el-input
                    v-model="form.icon"
                    placeholder="请选择图标"
                    readonly
                    clearable
                    aria-label="选择菜单图标"
                    aria-haspopup="dialog"
                    role="button"
                    tabindex="0"
                    class="icon-picker-trigger"
                    @click="iconPopoverVisible = true"
                    @keydown.enter.prevent="iconPopoverVisible = true"
                    @keydown.space.prevent="iconPopoverVisible = true"
                    @clear="form.icon = ''"
                  >
                    <template #prepend>
                      <el-icon v-if="form.icon" :size="16"><component :is="form.icon" /></el-icon>
                      <el-icon v-else><Search /></el-icon>
                    </template>
                  </el-input>
                </template>
                <div>
                  <el-input v-model="iconSearchText" name="menuIcon" autocomplete="off" aria-label="搜索菜单图标" placeholder="搜索图标…" clearable size="small" style="margin-bottom: 8px" />
                  <div class="icon-grid">
                    <el-tooltip
                      v-for="item in filteredIcons"
                      :key="item.value"
                      :content="item.name"
                      placement="top"
                    >
                    <button
                      type="button"
                      class="icon-grid__item"
                      :class="{ 'is-active': form.icon === item.value }"
                      :aria-label="`选择图标 ${item.name}`"
                      :aria-pressed="form.icon === item.value"
                      @click="form.icon = item.value; iconPopoverVisible = false"
                    >
                      <el-icon :size="18" aria-hidden="true"><component :is="item.value" /></el-icon>
                    </button>
                    </el-tooltip>
                  </div>
                  <div v-if="filteredIcons.length === 0" style="text-align: center; color: #909399; padding: 16px">无匹配图标</div>
                </div>
              </el-popover>
            </el-form-item>
          </div>
        </template>

        <!-- 接口绑定与按钮配置 -->
        <template v-if="form.menuType === 'C' || form.menuType === 'F'">
          <el-divider />
          <div class="form-section">
            <div class="form-section__title">{{ form.menuType === 'F' ? '按钮配置' : '接口绑定' }}</div>
            <el-form-item v-if="form.menuType === 'F'" label="按钮类型" prop="buttonType">
              <DictSelect v-model="form.buttonType" type="sys_button_type" placeholder="请选择按钮类型" clearable />
            </el-form-item>
            <el-form-item label="绑定接口">
              <el-button type="primary" plain size="small" :loading="boundApisLoading" :disabled="submitLoading || deleteLoading" @click="handleOpenApiSelect">
                <el-icon><Connection /></el-icon>
                已绑定 {{ selectedApiIds.length }} 个接口
              </el-button>
              <el-alert v-if="boundApisLoadError" class="binding-alert" :title="boundApisLoadError" type="error" show-icon :closable="false">
                <template #default><el-button link type="primary" @click="form.id && loadBoundApis(form.id)">重新读取</el-button></template>
              </el-alert>
            </el-form-item>
          </div>
        </template>

        <!-- 其他设置 -->
        <el-divider />
        <div class="form-section">
          <div class="form-section__title">其他设置</div>
          <el-form-item label="排序" prop="sortNum">
            <el-input-number v-model="form.sortNum" :min="0" :max="999" />
          </el-form-item>
          <el-form-item v-if="form.menuType !== 'F'" label="菜单状态">
            <DictSelect v-model="form.status" type="sys_common_status" />
          </el-form-item>
          <el-form-item v-if="form.menuType !== 'F'" label="显示状态">
            <DictSelect v-model="form.visible" type="sys_visible" />
          </el-form-item>
          <el-form-item v-if="form.menuType === 'M'" label="总是显示">
            <DictSelect v-model="form.alwaysShow" type="sys_always_show" />
          </el-form-item>
          <el-form-item v-if="form.menuType === 'C'" label="缓存状态">
            <DictSelect v-model="form.isCache" type="sys_cache" />
          </el-form-item>
          <el-form-item label="描述" prop="description">
            <el-input v-model="form.description" type="textarea" :rows="2" placeholder="请输入描述" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button :disabled="submitLoading" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- 接口选择弹窗（从表单内打开） -->
    <el-dialog v-model="apiSelectVisible" title="选择接口" width="min(600px, 94vw)" append-to-body destroy-on-close>
      <el-input v-model="apiFilterText" aria-label="搜索接口" placeholder="搜索接口名称、请求地址或服务" clearable style="margin-bottom: 12px">
        <template #prefix><el-icon><Search /></el-icon></template>
      </el-input>
      <el-alert v-if="apiLoadError" class="binding-alert" :title="apiLoadError" type="error" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="handleOpenApiSelect">重新加载</el-button></template>
      </el-alert>
      <div v-loading="apiLoading" class="api-tree-box">
        <el-tree
          ref="apiTreeRef"
          :data="apiTreeData"
          :props="{ label: 'label', children: 'children' }"
          show-checkbox
          node-key="id"
          :default-checked-keys="selectedApiIds"
          :filter-node-method="filterApiNode"
          default-expand-all
        >
          <template #default="{ data }">
            <span v-if="data.children" class="api-group-name">{{ data.label }}</span>
            <div v-else class="api-option">
              <span class="api-option__name">{{ data.label }}</span>
              <span class="api-option__details">
                <span class="api-option__method">{{ data.httpMethod }}</span>
                <span class="api-option__path">{{ data.path }}</span>
                <span v-if="data.serviceName" class="api-option__service">{{ data.serviceName }}</span>
              </span>
            </div>
          </template>
        </el-tree>
        <el-empty v-if="!apiLoading && !apiLoadError && apiTreeData.length === 0" description="暂无可绑定接口" />
      </div>
      <template #footer>
        <el-button @click="apiSelectVisible = false">取消</el-button>
        <el-button type="primary" :disabled="apiLoading || Boolean(apiLoadError)" @click="handleApiSelectConfirm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { ref, reactive, computed, watch, nextTick, onMounted } from 'vue'
import { Plus, Delete, Connection, Search } from '@element-plus/icons-vue'
import * as ElementPlusIcons from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { getMenuTree, saveMenu, deleteMenu, deleteMenuBatch } from '@/api/management/menu'
import { getApiList, getApisByMenuId, bindMenuApi, unbindMenuApi } from '@/api/management/api'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'
import DictSelect from '@/components/business/DictSelect.vue'

interface MenuForm {
  id?: number
  pid: number | undefined
  menuType: string
  buttonType: string
  name: string
  path: string
  pagePath: string
  icon: string
  sortNum: number
  description: string
  status: number
  visible: number
  alwaysShow: number
  isCache: number
}

const queryParams = reactive({ name: '' })
const tableData = ref<any[]>([])
const multipleSelection = ref<any[]>([])
const tableLoading = ref(false)
const loadError = ref('')

const filteredTableData = computed(() => {
  if (!queryParams.name) return tableData.value
  return filterTree(tableData.value, queryParams.name)
})

function filterTree(data: any[], keyword: string): any[] {
  const result: any[] = []
  for (const item of data) {
    const children = item.children ? filterTree(item.children, keyword) : []
    if (item.name.includes(keyword) || children.length > 0) {
      result.push({ ...item, children })
    }
  }
  return result
}

const menuTreeOptions = computed(() => {
  return [{ id: undefined, name: '顶级菜单', children: tableData.value }]
})

// ========== 表单 ==========
const dialogVisible = ref(false)
const dialogTitle = ref('新增菜单')
const formRef = ref<FormInstance>()
const submitLoading = ref(false)
const deleteLoading = ref(false)
const boundApisLoading = ref(false)
const boundApisLoadError = ref('')
const editingHasChildren = ref(false)
const previousMenuType = ref('M')
const form = reactive<MenuForm>({
  pid: undefined,
  menuType: 'M',
  buttonType: '',
  name: '',
  path: '',
  pagePath: '',
  icon: '',
  sortNum: 0,
  description: '',
  status: 0,
  visible: 0,
  alwaysShow: 0,
  isCache: 0,
})
const formRules: FormRules = {
  name: [{ required: true, message: '请输入菜单名称', trigger: 'blur' }],
  path: [{
    validator: (_rule, value, callback) => {
      if (form.menuType === 'C' && !String(value || '').trim()) {
        callback(new Error('\u9875\u9762\u83dc\u5355\u5fc5\u987b\u586b\u5199\u8def\u7531\u8def\u5f84'))
        return
      }
      callback()
    },
    trigger: 'blur',
  }],
  pagePath: [{
    validator: (_rule, value, callback) => {
      if (form.menuType === 'C' && !String(value || '').trim()) {
        callback(new Error('\u9875\u9762\u83dc\u5355\u5fc5\u987b\u586b\u5199\u9875\u9762\u8def\u5f84'))
        return
      }
      callback()
    },
    trigger: 'blur',
  }],
}
const iconOptions = ref<{ name: string; value: string }[]>([])
const iconPopoverVisible = ref(false)
const iconSearchText = ref('')

const filteredIcons = computed(() => {
  if (!iconSearchText.value) return iconOptions.value
  const kw = iconSearchText.value.toLowerCase()
  return iconOptions.value.filter(i => i.name.toLowerCase().includes(kw) || i.value.toLowerCase().includes(kw))
})

function cleanTree(menus: any[]): any[] {
  if (!Array.isArray(menus)) return []
  return menus.filter(m => m && typeof m === 'object').map((m: any) => {
    const item = { ...m }
    if (Array.isArray(item.children) && item.children.length > 0) {
      item.children = cleanTree(item.children)
    } else {
      delete item.children
    }
    return item
  })
}

async function loadData() {
  tableLoading.value = true
  loadError.value = ''
  try {
    const res = await getMenuTree()
    tableData.value = cleanTree(res.data)
  } catch (error) {
    tableData.value = []
    loadError.value = error instanceof Error && error.message
      ? error.message
      : '菜单列表加载失败，请重试'
  } finally {
    tableLoading.value = false
  }
}

function loadIcons() {
  iconOptions.value = Object.keys(ElementPlusIcons).map(name => ({
    name,
    value: name,
  }))
}

function handleSearch() {}
function handleReset() { queryParams.name = '' }
function handleSelectionChange(selection: any[]) { multipleSelection.value = selection }

function sanitizeMenuFormByType(menuType: string) {
  if (menuType === 'F') {
    form.path = ''
    form.pagePath = ''
    form.icon = ''
    form.alwaysShow = 0
    form.isCache = 0
    form.status = 0
    form.visible = 1
  } else if (menuType === 'M') {
    form.pagePath = ''
    form.buttonType = ''
    form.isCache = 0
  } else if (menuType === 'C') {
    form.buttonType = ''
    form.alwaysShow = 0
  }
}

function handleMenuTypeChange(value: string | number | boolean | undefined) {
  const menuType = String(value || '')
  if (menuType === 'F' && editingHasChildren.value) {
    form.menuType = previousMenuType.value
    ElMessage.warning('\u5b58\u5728\u5b50\u8282\u70b9\u7684\u83dc\u5355\u4e0d\u80fd\u6539\u4e3a\u6309\u94ae')
    return
  }

  sanitizeMenuFormByType(menuType)
  previousMenuType.value = menuType
  formRef.value?.clearValidate(['path', 'pagePath'])
}

function handleAdd(pid: number | null) {
  dialogTitle.value = '新增菜单'
  resetForm()
  if (pid) form.pid = pid
  editingHasChildren.value = false
  previousMenuType.value = 'M'
  selectedApiIds.value = []
  oldApiIds.value = []
  boundApisLoading.value = false
  boundApisLoadError.value = ''
  dialogVisible.value = true
}

function handleEdit(row: any) {
  dialogTitle.value = '编辑菜单'
  resetForm()
  Object.assign(form, {
    id: Number.isFinite(Number(row?.id)) ? Number(row.id) : undefined,
    pid: Number.isFinite(Number(row?.pid)) && Number(row.pid) > 0 ? Number(row.pid) : undefined,
    menuType: String(row?.menuType || 'M'), buttonType: String(row?.buttonType || ''),
    name: String(row?.name ?? ''), path: String(row?.path ?? ''), pagePath: String(row?.pagePath ?? ''),
    icon: String(row?.icon ?? ''), sortNum: toFiniteNumber(row?.sortNum), description: String(row?.description ?? ''),
    status: toFiniteNumber(row?.status), visible: toFiniteNumber(row?.visible),
    alwaysShow: toFiniteNumber(row?.alwaysShow), isCache: toFiniteNumber(row?.isCache),
  })
  // 编辑时先读取原绑定，失败时禁止保存，避免覆盖已有权限关系。
  void loadBoundApis(toFiniteNumber(row?.id))
  editingHasChildren.value = Array.isArray(row.children) && row.children.length > 0
  previousMenuType.value = form.menuType
  dialogVisible.value = true
}

function resetForm() {
  form.id = undefined; form.pid = undefined; form.menuType = 'M'; form.buttonType = ''; form.name = ''
  form.path = ''; form.pagePath = ''; form.icon = ''; form.sortNum = 0; form.description = ''
  form.status = 0; form.visible = 0; form.alwaysShow = 0; form.isCache = 0
  editingHasChildren.value = false
  previousMenuType.value = 'M'
}
async function handleSubmit() {
  if (submitLoading.value || deleteLoading.value) return
  if (form.id && (boundApisLoading.value || boundApisLoadError.value)) {
    ElMessage.warning(boundApisLoading.value ? '正在读取已绑定接口，请稍候' : '已绑定接口读取失败，请重新读取后再保存')
    return
  }
  sanitizeMenuFormByType(form.menuType)
  const valid = await validateForm(formRef.value)
  if (!valid) return
  submitLoading.value = true
  try {
    const res = await saveMenu({ ...form })
    // 保存接口绑定（编辑时直接用 id，新增时从返回值取 id）
    const menuId = form.id ?? toFiniteNumber(res.data)
    if (menuId && selectedApiIds.value.length >= 0) {
      await saveApiBindings(menuId)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadData()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '菜单保存失败，请重试')
  } finally {
    submitLoading.value = false
  }
}

async function handleDelete(id: number) {
  if (submitLoading.value || deleteLoading.value) return
  deleteLoading.value = true
  try {
    await deleteMenu(id)
    ElMessage.success('删除成功')
    await loadData()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '菜单删除失败，请重试')
  } finally {
    deleteLoading.value = false
  }
}

async function handleBatchDelete() {
  if (submitLoading.value || deleteLoading.value) return
  if (multipleSelection.value.length === 0) { ElMessage.warning('请选择要删除的菜单'); return }
  deleteLoading.value = true
  try {
    const ids = multipleSelection.value.map((v) => v.id)
    await deleteMenuBatch(ids)
    ElMessage.success('批量删除成功')
    multipleSelection.value = []
    await loadData()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '菜单批量删除失败，请重试')
  } finally {
    deleteLoading.value = false
  }
}

// ========== 接口绑定 ==========
const apiSelectVisible = ref(false)
const apiTreeRef = ref<any>(null)
const apiFilterText = ref('')
const apiTreeData = ref<any[]>([])
const selectedApiIds = ref<number[]>([])
const oldApiIds = ref<number[]>([])
const apiLoading = ref(false)
const apiLoadError = ref('')
let apiBindingRequestSequence = 0

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeIdList(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value
    .map(item => Number(item))
    .filter(item => Number.isSafeInteger(item) && item > 0))]
}

// 监听搜索过滤
watch(apiFilterText, (val) => {
  apiTreeRef.value?.filter(val)
})

function filterApiNode(value: string, data: any) {
  const keyword = value.trim().toLowerCase()
  if (!keyword) return true
  return [data.label, data.httpMethod, data.path, data.serviceName, data.module]
    .some(text => String(text || '').toLowerCase().includes(keyword))
}

async function loadBoundApis(menuId: number) {
  const requestSequence = ++apiBindingRequestSequence
  boundApisLoading.value = true
  boundApisLoadError.value = ''
  selectedApiIds.value = []
  oldApiIds.value = []
  try {
    const boundRes = await getApisByMenuId(menuId)
    if (requestSequence !== apiBindingRequestSequence) return
    selectedApiIds.value = normalizeIdList(
      Array.isArray(boundRes.data) ? boundRes.data.map((a: any) => a?.id) : [],
    )
    oldApiIds.value = [...selectedApiIds.value]
  } catch (error) {
    if (requestSequence === apiBindingRequestSequence) {
      selectedApiIds.value = []
      oldApiIds.value = []
      boundApisLoadError.value = error instanceof Error && error.message ? error.message : '已绑定接口读取失败，请重试'
    }
  } finally {
    if (requestSequence === apiBindingRequestSequence) boundApisLoading.value = false
  }
}

/** 把平铺的 API 列表按 module 分组为树 */
function buildApiTree(apiList: any[]): any[] {
  if (!Array.isArray(apiList)) return []
  const groups = new Map<string, any[]>()
  for (const api of apiList.filter(item => item && typeof item === 'object')) {
    const module = String(api.module || '').trim() || '其他'
    if (!groups.has(module)) groups.set(module, [])
    groups.get(module)!.push(api)
  }
  const tree: any[] = []
  for (const [module, apis] of groups) {
    tree.push({
      id: `group_${module}`,
      label: module,
      children: apis.map((a) => ({
        id: toFiniteNumber(a.id),
        label: String(a.description || '').trim() || '未命名接口',
        httpMethod: String(a.httpMethod || '').trim(),
        path: String(a.path || '').trim(),
        serviceName: String(a.serviceName || '').trim(),
        module,
      })),
    })
  }
  return tree
}

async function handleOpenApiSelect() {
  if (submitLoading.value || deleteLoading.value) return
  apiLoading.value = true
  apiLoadError.value = ''
  try {
    const allRes = await getApiList()
    apiTreeData.value = buildApiTree(allRes.data)
    // 等 DOM 更新后设置已勾选的节点
    await nextTick()
    apiTreeRef.value?.setCheckedKeys(normalizeIdList(selectedApiIds.value), false)
    apiFilterText.value = ''
    apiSelectVisible.value = true
  } catch (error) {
    apiTreeData.value = []
    apiLoadError.value = error instanceof Error && error.message ? error.message : '接口列表加载失败，请重试'
    apiSelectVisible.value = true
  } finally {
    apiLoading.value = false
  }
}

function handleApiSelectConfirm() {
  if (apiLoading.value || apiLoadError.value) return
  // 只取叶子节点的 key（排除 group_ 前缀的分组节点）
  const checked = apiTreeRef.value?.getCheckedKeys() || []
  const halfChecked = apiTreeRef.value?.getHalfCheckedKeys() || []
  selectedApiIds.value = normalizeIdList([...checked, ...halfChecked])
  apiSelectVisible.value = false
}

async function saveApiBindings(menuId: number) {
  const newIds = selectedApiIds.value
  const toBind = newIds.filter((id) => !oldApiIds.value.includes(id))
  const toUnbind = oldApiIds.value.filter((id: number) => !newIds.includes(id))
  if (toBind.length > 0) await bindMenuApi({ menuId, apiIds: toBind })
  if (toUnbind.length > 0) await unbindMenuApi({ menuId, apiIds: toUnbind })
}

onMounted(() => { loadData(); loadIcons() })
</script>

<style scoped>
.menu-form {
  max-height: 60vh;
  overflow-y: auto;
  padding-right: 8px;
}

.form-section {
  margin-bottom: 4px;
}

.form-section__title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
  padding-left: 8px;
  border-left: 3px solid var(--el-color-primary);
}

.menu-form :deep(.el-divider) {
  margin: 16px 0;
}

.menu-form :deep(.el-form-item) {
  margin-bottom: 18px;
}

.menu-form :deep(.el-radio-button__inner) {
  min-width: 60px;
}

.api-tree-box {
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  padding: 8px;
}

.api-tree-box :deep(.el-tree-node__content) {
  height: auto;
  min-height: 34px;
  padding-top: 6px;
  padding-bottom: 6px;
}

.api-group-name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.api-option {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-right: 8px;
  white-space: normal;
}

.api-option__name {
  color: var(--el-text-color-primary);
  font-weight: 500;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.api-option__details {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.api-option__method {
  font-weight: 600;
}

.api-option__path,
.api-option__service {
  overflow-wrap: anywhere;
  min-width: 0;
}

.icon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(36px, 1fr));
  gap: 4px;
  max-height: 280px;
  overflow-y: auto;
}

.icon-grid__item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
  font-size: 18px;
}

.binding-alert {
  margin-top: 8px;
}

.icon-grid__item:hover {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.icon-grid__item:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -2px;
}

.icon-grid__item.is-active {
  background: var(--el-color-primary);
  color: #fff;
}
</style>
