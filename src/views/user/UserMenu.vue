<template>
  <div class="user-menu-page">
    <el-alert v-if="pageLoadError" class="page-alert" :title="pageLoadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadPage">重新加载</el-button></template>
    </el-alert>
    <!-- 左侧：角色/用户列表 -->
    <el-card v-loading="pageLoading" shadow="never" class="user-list-card">
      <template #header>
        <div class="authorization-header">
          <span class="card-title">{{ authMode === 'role' ? '角色列表' : '用户列表' }}</span>
          <el-radio-group v-model="authMode" size="small" :disabled="pageLoading" @change="handleModeChange">
            <el-radio-button value="role">角色</el-radio-button>
            <el-radio-button value="user">用户</el-radio-button>
          </el-radio-group>
        </div>
      </template>
      <el-input v-model="listFilter" name="authorizationTarget" autocomplete="off" :aria-label="authMode === 'role' ? '搜索角色' : '搜索用户'" :placeholder="authMode === 'role' ? '搜索角色…' : '搜索用户…'" clearable prefix-icon="Search" style="margin-bottom: 12px" />
      <el-alert v-if="authMode === 'user' && userListError" :title="userListError" type="error" :closable="false">
        <el-button link type="primary" @click="loadUsers">重新加载</el-button>
      </el-alert>
      <el-scrollbar v-loading="authMode === 'user' && userListLoading" max-height="calc(100vh - 320px)">
        <!-- 角色列表 -->
        <div v-if="authMode === 'role'">
          <button
            v-for="role in filteredRoles"
            :key="role.id"
            type="button"
            class="user-item"
            :class="{ active: currentRole?.id === role.id }"
            :aria-pressed="currentRole?.id === role.id"
            :disabled="pageLoading || Boolean(pageLoadError)"
            @click="selectRole(role)"
          >
            <div class="user-item__name">{{ role.name }}</div>
            <div class="user-item__desc">{{ role.description || '-' }}</div>
          </button>
        </div>
        <!-- 用户列表 -->
        <div v-else>
          <button
            v-for="user in users"
            :key="user.id"
            type="button"
            class="user-item"
            :class="{ active: currentUser?.id === user.id }"
            :aria-pressed="currentUser?.id === user.id"
            :disabled="userListLoading || Boolean(userListError)"
            @click="selectUser(user)"
          >
            <div class="user-item__name">{{ user.username }}</div>
            <div class="user-item__desc">{{ [user.nickname, user.tenantName].filter(Boolean).join(' · ') || '-' }}</div>
          </button>
          <el-empty v-if="!userListLoading && !userListError && !users.length" description="没有匹配的用户" :image-size="60" />
        </div>
      </el-scrollbar>
      <el-pagination
        v-if="authMode === 'user' && userTotal > userPageSize"
        class="user-pagination"
        v-model:current-page="userPage"
        :page-size="userPageSize"
        :total="userTotal"
        :disabled="userListLoading"
        :pager-count="5"
        layout="prev, pager, next"
        small
        @current-change="loadUsers"
      />
    </el-card>

    <!-- 右侧：菜单授权 -->
    <el-card v-loading="authorizationLoading" shadow="never" class="menu-auth-card">
      <template #header>
        <div class="authorization-header">
          <span>
            <span class="card-title">菜单授权</span>
            <el-tag v-if="authMode === 'role' && currentRole" type="warning" style="margin-left: 8px">{{ currentRole.name }}</el-tag>
            <el-tag v-else-if="authMode === 'user' && currentUser" type="primary" style="margin-left: 8px">{{ currentUser.userName || currentUser.username || currentUser.name }}</el-tag>
            <span v-else style="color: var(--el-text-color-secondary); font-size: 13px">请先选择{{ authMode === 'role' ? '角色' : '用户' }}</span>
          </span>
          <el-button v-if="currentTarget" type="primary" :loading="saving" :disabled="pageLoading || authorizationLoading || Boolean(authorizationError)" @click="handleSave">保存授权</el-button>
        </div>
      </template>

      <div v-if="!currentTarget" class="empty-state">
        <el-icon :size="48" style="color: var(--el-text-color-placeholder)"><User /></el-icon>
        <p>请先在左侧选择一个{{ authMode === 'role' ? '角色' : '用户' }}</p>
      </div>

      <div v-else-if="authorizationError" class="empty-state">
        <el-alert :title="authorizationError" type="warning" show-icon :closable="false">
          <template #default><el-button link type="primary" @click="retryAuthorization">重新加载</el-button></template>
        </el-alert>
      </div>

      <template v-else-if="!authorizationLoading">
        <!-- 图例 -->
        <div class="authorization-legend">
          <span><span class="legend-dot legend-role"></span> 基线菜单</span>
          <span><span class="legend-dot legend-remove"></span> 基线菜单已移除</span>
          <span><span class="legend-dot legend-add"></span> 额外新增授权</span>
          <span><span class="legend-dot legend-default"></span> 未授权</span>
        </div>

        <el-alert type="info" :closable="false" show-icon style="margin-bottom: 16px">
          <template #title>
            {{ authMode === 'role'
              ? '角色附加授权（可设有效期，基础授权不变）'
              : '用户菜单授权：在角色菜单基础上进行额外授权或排除，不影响角色本身。' }}
          </template>
        </el-alert>

        <!-- 菜单树 -->
        <el-tree
          ref="menuTreeRef"
          :data="assignableMenuTree"
          :props="{ label: 'name', children: 'children' }"
          show-checkbox
          check-strictly
          node-key="id"
          default-expand-all
          :default-checked-keys="checkedMenuIds"
          @check="handleCheckChange"
        >
          <template #default="{ data }">
            <div class="menu-node" :class="getNodeClass(data.id)">
              <span>{{ data.name }}</span>
              <el-tag v-if="getNodeClass(data.id) === 'node-role'" size="small" type="warning">基线</el-tag>
              <el-tag v-else-if="getNodeClass(data.id) === 'node-add'" size="small" type="success">新增</el-tag>
              <el-tag v-else-if="getNodeClass(data.id) === 'node-remove'" size="small" type="danger">移除</el-tag>
            </div>
          </template>
        </el-tree>
      </template>
    </el-card>

    <!-- 差异配置弹窗 -->
    <el-dialog v-model="diffDialogVisible" title="确认授权变更" width="min(700px, 94vw)">
      <el-table :data="diffList" size="small" border>
        <el-table-column label="类型" width="80" align="center">
          <template #default="scope">
            <el-tag :type="scope.row.type === 'ADD' ? 'success' : 'danger'" size="small">
              {{ scope.row.type === 'ADD' ? '新增' : '移除' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="menuName" label="菜单名称" min-width="160" />
        <el-table-column label="生效时间" min-width="380">
          <template #default="scope">
            <div style="display: flex; gap: 8px; align-items: center">
              <el-date-picker
                v-model="scope.row.startTime"
                type="datetime"
                :placeholder="scope.row.type === 'ADD' ? '授权开始时间' : '禁用开始时间'"
                clearable
                style="width: 180px"
                size="small"
              />
              <span>~</span>
              <el-date-picker
                v-model="scope.row.endTime"
                type="datetime"
                :placeholder="scope.row.type === 'ADD' ? '授权结束时间' : '禁用结束时间'"
                clearable
                style="width: 180px"
                size="small"
              />
            </div>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="diffDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitDiffSave">确认保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { User } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getAssignableMenuTree } from '@/api/management/menu'
import { getUserPage, getRoleList, normalizeUserPage, type UserRecord } from '@/api/management/user'
import { getUserMenus as getUserMenuList, getRoleMenusByUserId, saveUserMenus } from '@/api/management/userMenu'
import { getRoleMenuTimes, getRoleMenuBaseline, saveRoleMenuTimes } from '@/api/management/roleMenuTime'

const authMode = ref<'role' | 'user'>('role')
const listFilter = ref('')
const roles = ref<any[]>([])
const users = ref<UserRecord[]>([])
const userPage = ref(1)
const userPageSize = 20
const userTotal = ref(0)
const userListLoading = ref(false)
const userListError = ref('')
let userListSequence = 0
const currentRole = ref<any>(null)
const currentUser = ref<any>(null)
const assignableMenuTree = ref<any[]>([])
const assignableMenuIds = computed(() => new Set(collectAllIdsFromTree(assignableMenuTree.value)))
const roleMenuIds = ref<number[]>([])
const extraMenuList = ref<any[]>([])
const checkedMenuIds = ref<number[]>([])
const saving = ref(false)
const menuTreeRef = ref<any>(null)
const diffDialogVisible = ref(false)
const diffList = ref<any[]>([])
const pageLoading = ref(false)
const pageLoadError = ref('')
const authorizationLoading = ref(false)
const authorizationError = ref('')
let authorizationRequestSequence = 0

const currentTarget = computed(() => authMode.value === 'role' ? currentRole.value : currentUser.value)

const filteredRoles = computed(() => {
  if (!listFilter.value) return roles.value
  const kw = listFilter.value.toLowerCase()
  return roles.value.filter((r: any) => (r.name || '').toLowerCase().includes(kw))
})

function handleModeChange() {
  listFilter.value = ''
  authorizationRequestSequence++
  currentRole.value = null
  currentUser.value = null
  checkedMenuIds.value = []
  roleMenuIds.value = []
  extraMenuList.value = []
  diffList.value = []
  diffDialogVisible.value = false
  authorizationLoading.value = false
  authorizationError.value = ''
  assignableMenuTree.value = []
  menuTreeRef.value?.setCheckedKeys([], false)
}

function numericId(value: unknown): number | null {
  const id = Number(value)
  return Number.isFinite(id) && id > 0 ? id : null
}

function normalizeRows(value: unknown): any[] {
  return Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []
}

function normalizeIdList(value: unknown): number[] {
  return Array.isArray(value)
    ? value.map(item => numericId(item && typeof item === 'object'
      ? (item as Record<string, unknown>).menuId ?? (item as Record<string, unknown>).id
      : item))
    .filter((id): id is number => id !== null)
    : []
}

function normalizeMenuIds(value: unknown): number[] {
  return normalizeIdList(value)
}

function getNodeClass(menuId: number) {
  const isBaseline = roleMenuIds.value.includes(menuId)
  const isChecked = checkedMenuIds.value.includes(menuId)
  if (isBaseline && isChecked) return 'node-role'
  if (isBaseline && !isChecked) return 'node-remove'
  if (!isBaseline && isChecked) return 'node-add'
  return 'node-default'
}

function handleCheckChange() {
  const checked = menuTreeRef.value?.getCheckedKeys() || []
  checkedMenuIds.value = checked.map(numericId).filter((id: number | null): id is number => id !== null)
}

async function loadRoles() {
  const res = await getRoleList()
  roles.value = normalizeRows(res.data).map(role => ({
    ...role,
    id: numericId(role.id),
  })).filter(role => role.id !== null)
}

async function loadUsers() {
  const sequence = ++userListSequence
  userListLoading.value = true
  userListError.value = ''
  try {
    const res = await getUserPage({ pageNum: userPage.value, pageSize: userPageSize, username: listFilter.value.trim() || undefined })
    if (sequence !== userListSequence) return
    const page = normalizeUserPage(res)
    if (!page) throw new Error('用户列表响应格式异常')
    users.value = page.records.flatMap(user => {
      const id = numericId(user?.id)
      return id === null ? [] : [{ ...user, id }]
    })
    userTotal.value = page.total
  } catch {
    if (sequence !== userListSequence) return
    users.value = []
    userTotal.value = 0
    userListError.value = '用户列表加载失败'
  } finally {
    if (sequence === userListSequence) userListLoading.value = false
  }
}

watch([authMode, listFilter], ([mode], [previousMode], onCleanup) => {
  userListSequence++
  if (mode !== 'user') return
  userPage.value = 1
  userTotal.value = 0
  users.value = []
  userListError.value = ''
  userListLoading.value = true
  const timer = setTimeout(() => void loadUsers(), mode === previousMode ? 250 : 0)
  onCleanup(() => clearTimeout(timer))
})
onUnmounted(() => { userListSequence++ })

function cleanTree(menus: unknown): any[] {
  return normalizeRows(menus).map((m: any) => {
    const item = { ...m }
    item.id = numericId(item.id)
    if (item.id === null) return null
    if (Array.isArray(item.children) && item.children.length > 0) {
      item.children = cleanTree(item.children)
    } else {
      delete item.children
    }
    return item
  }).filter(Boolean)
}

function collectAllIdsFromTree(nodes: unknown): number[] {
  const ids: number[] = []
  for (const node of normalizeRows(nodes)) {
    const id = numericId(node.id)
    if (id !== null) ids.push(id)
    if (Array.isArray(node.children)) ids.push(...collectAllIdsFromTree(node.children))
  }
  return ids
}

function findMenuNameById(menuId: number): string {
  const map = new Map<number, string>()
  function collect(nodes: any[]) {
    for (const n of nodes) {
      map.set(n.id, n.name)
      if (n.children) collect(n.children)
    }
  }
  collect(assignableMenuTree.value)
  return map.get(menuId) || `菜单#${menuId}`
}

function getTargetTenantId(target: any): number | undefined {
  const tenantId = numericId(target?.tenantId ?? target?.tenant_id)
  return tenantId ?? undefined
}

// 角色模式：加载角色的基线菜单 + 限时授权
async function selectRole(role: any) {
  const roleId = numericId(role.id)
  if (roleId === null) return
  const requestSequence = ++authorizationRequestSequence
  currentRole.value = role
  currentUser.value = null
  resetAuthorizationView()
  await loadRoleAuthData(roleId, requestSequence)
}

function resetAuthorizationView() {
  checkedMenuIds.value = []
  roleMenuIds.value = []
  extraMenuList.value = []
  assignableMenuTree.value = []
  menuTreeRef.value?.setCheckedKeys([], false)
}

async function loadRoleAuthData(roleId: number, requestSequence: number) {
  if (requestSequence === authorizationRequestSequence) {
    authorizationLoading.value = true
    authorizationError.value = ''
  }
  try {
    const [menuRes, baselineRes, extraRes] = await Promise.all([
      getAssignableMenuTree(getTargetTenantId(currentRole.value)),
      getRoleMenuBaseline(roleId),
      getRoleMenuTimes(roleId),
    ])
    if (requestSequence !== authorizationRequestSequence) return
    assignableMenuTree.value = cleanTree(menuRes.data)
    roleMenuIds.value = normalizeIdList(baselineRes.data)
    extraMenuList.value = normalizeRows(extraRes.data)
    const extraAddIds = normalizeMenuIds(extraMenuList.value.filter((m: any) => !m.endTime || new Date(m.endTime) > new Date()))
    const allChecked = new Set([...roleMenuIds.value, ...extraAddIds])
    const filtered = Array.from(allChecked).filter(id => assignableMenuIds.value.has(id))
    checkedMenuIds.value = filtered
    await nextTick()
    requestAnimationFrame(() => {
      if (requestSequence !== authorizationRequestSequence) return
      menuTreeRef.value?.setCheckedKeys(filtered, false)
    })
  } catch (error) {
    if (requestSequence === authorizationRequestSequence) {
      resetAuthorizationView()
      authorizationError.value = error instanceof Error && error.message ? error.message : '角色菜单授权加载失败，请重试'
    }
  } finally {
    if (requestSequence === authorizationRequestSequence) authorizationLoading.value = false
  }
}

// 用户模式：加载用户的基线菜单（角色合并）+ 额外授权
async function selectUser(user: any) {
  const userId = numericId(user.id)
  if (userId === null) return
  const requestSequence = ++authorizationRequestSequence
  currentUser.value = user
  currentRole.value = null
  resetAuthorizationView()
  await loadUserAuthData(userId, requestSequence)
}

async function loadUserAuthData(userId: number, requestSequence: number) {
  if (requestSequence === authorizationRequestSequence) {
    authorizationLoading.value = true
    authorizationError.value = ''
  }
  try {
    const [menuRes, roleRes, userMenuRes] = await Promise.all([
      getAssignableMenuTree(getTargetTenantId(currentUser.value)),
      getRoleMenusByUserId(userId),
      getUserMenuList(userId),
    ])
    if (requestSequence !== authorizationRequestSequence) return
    assignableMenuTree.value = cleanTree(menuRes.data)
    roleMenuIds.value = normalizeIdList(roleRes.data)
    extraMenuList.value = normalizeRows(userMenuRes.data)
    const addIds = normalizeMenuIds(extraMenuList.value.filter((m: any) => String(m.authorizationType || '').toUpperCase() === 'ADD'))
    const removeIds = new Set(normalizeMenuIds(extraMenuList.value.filter((m: any) => String(m.authorizationType || '').toUpperCase() === 'REMOVE')))
    const allChecked = new Set([...roleMenuIds.value, ...addIds])
    for (const id of removeIds) {
      allChecked.delete(id)
    }
    const filtered = Array.from(allChecked).filter(id => assignableMenuIds.value.has(id))
    checkedMenuIds.value = filtered
    await nextTick()
    requestAnimationFrame(() => {
      if (requestSequence !== authorizationRequestSequence) return
      menuTreeRef.value?.setCheckedKeys(filtered, false)
    })
  } catch (error) {
    if (requestSequence === authorizationRequestSequence) {
      resetAuthorizationView()
      authorizationError.value = error instanceof Error && error.message ? error.message : '用户菜单授权加载失败，请重试'
    }
  } finally {
    if (requestSequence === authorizationRequestSequence) authorizationLoading.value = false
  }
}

async function retryAuthorization() {
  const targetId = numericId(currentTarget.value?.id)
  if (targetId === null) return
  const requestSequence = ++authorizationRequestSequence
  resetAuthorizationView()
  if (authMode.value === 'role') await loadRoleAuthData(targetId, requestSequence)
  else await loadUserAuthData(targetId, requestSequence)
}

// 保存
async function handleSave() {
  if (!currentTarget.value || pageLoading.value || authorizationLoading.value || authorizationError.value || saving.value) return
  const checked = (menuTreeRef.value?.getCheckedKeys() || []) as Array<number | string>
  const allMenuIds = checked.map(numericId).filter((id): id is number => id !== null)
  const invalidIds = allMenuIds.filter((id: number) => !assignableMenuIds.value.has(id))
  if (invalidIds.length > 0) {
    ElMessage.error('不能授予超出当前用户权限范围的菜单')
    return
  }

  const checkedSet = new Set<number>(allMenuIds)
  const baselineSet = new Set<number>(roleMenuIds.value)
  const diffs: any[] = []
  for (const menuId of checkedSet) {
    if (!baselineSet.has(menuId)) {
      diffs.push({
        menuId,
        menuName: findMenuNameById(menuId),
        type: 'ADD',
        startTime: null,
        endTime: null,
      })
    }
  }
  for (const menuId of baselineSet) {
    if (!checkedSet.has(menuId)) {
      diffs.push({
        menuId,
        menuName: findMenuNameById(menuId),
        type: 'REMOVE',
        startTime: null,
        endTime: null,
      })
    }
  }

  if (diffs.length === 0) {
    ElMessage.info('没有变更需要保存')
    return
  }

  diffList.value = diffs
  diffDialogVisible.value = true
}

async function submitDiffSave() {
  const targetMode = authMode.value
  const target = currentTarget.value
  const targetId = numericId(target?.id)
  if (!target || targetId === null) return
  saving.value = true
  try {
    if (targetMode === 'role' && currentRole.value) {
      // 角色模式：保存全量菜单（基线 + 差异合并）
      const checked = (menuTreeRef.value?.getCheckedKeys() || []) as Array<number | string>
      const allMenuIds = checked.map(numericId).filter((id): id is number => id !== null)
      await saveRoleMenuTimes(targetId, allMenuIds.map((menuId: number) => ({
        roleId: targetId,
        menuId,
        startTime: diffList.value.find(d => d.menuId === menuId)?.startTime || null,
        endTime: diffList.value.find(d => d.menuId === menuId)?.endTime || null,
      })))
    } else if (targetMode === 'user' && currentUser.value) {
      await saveUserMenus(targetId, diffList.value.map(d => ({
        userId: targetId,
        menuId: d.menuId,
        authorizationType: d.type,
        startTime: d.startTime,
        endTime: d.endTime,
      })))
    }
    ElMessage.success('授权保存成功')
    diffDialogVisible.value = false
    if (authMode.value !== targetMode || numericId(currentTarget.value?.id) !== targetId) return
    const requestSequence = ++authorizationRequestSequence
    if (targetMode === 'role') {
      await loadRoleAuthData(targetId, requestSequence)
    } else {
      await loadUserAuthData(targetId, requestSequence)
    }
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '授权保存失败，请重试')
  } finally {
    saving.value = false
  }
}

async function loadPage() {
  const requestSequence = ++authorizationRequestSequence
  pageLoading.value = true
  pageLoadError.value = ''
  currentRole.value = null
  currentUser.value = null
  resetAuthorizationView()
  const [result] = await Promise.allSettled([loadRoles()])
  if (requestSequence === authorizationRequestSequence) {
    if (result.status === 'rejected') pageLoadError.value = '角色列表加载失败，请重新加载'
    pageLoading.value = false
  }
}

onMounted(() => {
  void loadPage()
})
</script>

<style scoped>
.user-menu-page {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  height: 100%;
}
.page-alert {
  flex: 0 0 100%;
}
.user-list-card {
  width: 300px;
  flex-shrink: 0;
}
.user-list-card :deep(.el-card__body) {
  padding: 12px;
}
.user-pagination {
  justify-content: center;
  margin-top: 8px;
}
.card-title {
  font-weight: 600;
  font-size: 15px;
}
.authorization-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}
.authorization-header > span {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.authorization-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-bottom: 16px;
  font-size: var(--font-sm);
}
.authorization-legend > span {
  white-space: nowrap;
}
.user-item {
  display: block;
  width: 100%;
  padding: 10px 12px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  text-align: left;
  transition: background-color 0.2s, border-color 0.2s;
  margin-bottom: 4px;
}
.user-item:hover {
  background: var(--el-fill-color-light);
}
.user-item:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -2px;
}
.user-item.active {
  background: var(--el-color-primary-light-9);
  border-left: 3px solid var(--el-color-primary);
}
.user-item__name {
  font-weight: 500;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.user-item__desc {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 2px;
  overflow-wrap: anywhere;
}
.menu-auth-card {
  flex: 1;
  min-width: 0;
}
.menu-auth-card :deep(.el-tree) {
  overflow-x: auto;
}
.menu-node {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 2px 6px;
  border-radius: 6px;
  transition: background-color 0.2s, border-color 0.2s;
}
.node-role {
  background: var(--el-color-warning-light-9);
  border-left: 3px solid var(--el-color-warning);
}
.node-add {
  background: var(--el-color-success-light-9);
  border-left: 3px solid var(--el-color-success);
}
.node-remove {
  background: var(--el-color-danger-light-9);
  border-left: 3px solid var(--el-color-danger);
}
.node-default {
  background: transparent;
}
.legend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 4px;
  vertical-align: middle;
}
.legend-role {
  background: var(--el-color-warning);
}
.legend-remove {
  background: var(--el-color-danger);
}
.legend-add {
  background: var(--el-color-success);
}
.legend-default {
  background: var(--el-border-color);
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
  color: var(--el-text-color-secondary);
}

@media (max-width: 760px) {
  .user-menu-page { flex-direction: column; height: auto; }
  .user-list-card { width: 100%; }
}
</style>
