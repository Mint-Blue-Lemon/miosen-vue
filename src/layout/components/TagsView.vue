<template>
  <nav ref="tagsContainer" class="tags-view-container" aria-label="已打开的页面">
    <el-scrollbar class="tags-scrollbar" @wheel="handleScroll">
      <div class="tags-wrapper">
        <!-- 分组展示：先渲染有子 tag 的父 tag 分组 -->
        <div v-for="group in tagGroups" :key="group.parent.path" class="tags-group">
          <WorkspaceTag
            :tag="group.parent"
            :active="isActive(group.parent)"
            :affix="isAffix(group.parent)"
            @close="closeTag"
            @contextmenu="openMenu(group.parent, $event)"
          />
          <WorkspaceTag
            v-for="child in group.children"
            :key="child.path"
            :tag="child"
            :active="isActive(child)"
            :affix="isAffix(child)"
            :child="true"
            @close="closeTag"
            @contextmenu="openMenu(child, $event)"
          />
        </div>

        <!-- 未分组的独立 tag -->
        <WorkspaceTag
          v-for="tag in standaloneTags"
          :key="tag.path"
          :tag="tag"
          :active="isActive(tag)"
          :affix="isAffix(tag)"
          @close="closeTag"
          @contextmenu="openMenu(tag, $event)"
        />
      </div>
    </el-scrollbar>

<!-- 上下文菜单 -->
    <Transition name="context-menu">
      <ul v-if="contextMenu.visible" ref="menuElement" class="contextmenu" role="menu" :aria-label="`${contextMenu.tag.title} 的页面操作`" :style="contextMenuStyle" @keydown="handleMenuKeydown" @click.stop>
        <li role="none"><button type="button" role="menuitem" @click="refreshTag(contextMenu.tag)">刷新</button></li>
        <li v-if="!isAffix(contextMenu.tag)" role="none"><button type="button" role="menuitem" @click="closeTag(contextMenu.tag)">关闭</button></li>
        <li role="none"><button type="button" role="menuitem" @click="closeOtherTags">关闭其他</button></li>
        <li role="none"><button type="button" role="menuitem" @click="closeAllTags">关闭所有</button></li>
      </ul>
    </Transition>
  </nav>
</template>

<script setup lang="ts">
import { ref, computed, watch, reactive, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter, isNavigationFailure, type LocationQueryRaw, type RouteMeta } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useViewCacheStore } from '@/stores/modules/viewCache'
import WorkspaceTag from './WorkspaceTag.vue'

interface TagView {
  path: string
  fullPath: string
  title: string
  query?: LocationQueryRaw
  meta?: RouteMeta
  name?: string
  parentPath?: string
}

const route = useRoute()
const router = useRouter()
const viewCacheStore = useViewCacheStore()

const visitedViews = ref<TagView[]>([])
const tagsContainer = ref<HTMLElement>()
const menuElement = ref<HTMLElement>()
let menuOrigin: HTMLElement | null = null

const contextMenu = reactive({
  visible: false,
  tag: {} as TagView,
  left: 0,
  top: 0,
})

const contextMenuStyle = computed(() => ({
  left: contextMenu.left + 'px',
  top: contextMenu.top + 'px',
}))

function isActive(tag: TagView) {
  return tag.path === route.path
}

function isAffix(tag: TagView) {
  return tag?.meta?.affix === true
}

// 每个页面只属于一个根分组，多层子页不能在不同分组中重复出现。
const tagGroups = computed(() => {
  const groups: { parent: TagView; children: TagView[] }[] = []
  const paths = new Set(visitedViews.value.map(tag => tag.path))
  const grouped = new Set<string>()
  function descendants(parentPath: string): TagView[] {
    const children: TagView[] = []
    for (const view of visitedViews.value) {
      if (view.parentPath !== parentPath || grouped.has(view.path)) continue
      grouped.add(view.path)
      children.push(view, ...descendants(view.path))
    }
    return children
  }
  for (const tag of visitedViews.value) {
    if (tag.parentPath && paths.has(tag.parentPath)) continue
    grouped.add(tag.path)
    const children = descendants(tag.path)
    if (children.length) groups.push({ parent: tag, children })
  }
  return groups
})

// 未分组的独立 tag（既不是父 tag，也不是子 tag）
const standaloneTags = computed(() => {
  const groupedPaths = new Set<string>()
  for (const group of tagGroups.value) {
    groupedPaths.add(group.parent.path)
    group.children.forEach(c => groupedPaths.add(c.path))
  }
  return visitedViews.value.filter(v => !groupedPaths.has(v.path))
})

function addView() {
  const { path, fullPath, query, meta, name } = route
  if (!path || path === '/login') return

  const existing = visitedViews.value.find(v => v.path === path)
  if (existing) {
    existing.query = query
    existing.fullPath = fullPath || path
    return
  }

  // 父子关系：仅当 meta 中显式配置 parentPath 时才做分组，不做自动推断
  const parentPath = (meta?.parentPath as string) || undefined

  visitedViews.value.push({
    path,
    fullPath: fullPath || path,
    title: (meta?.title as string) || (typeof name === 'string' ? name : path),
    query,
    meta,
    name: typeof name === 'string' ? name : undefined,
    parentPath,
  })
}

async function applyViews(remaining: TagView[], target?: TagView) {
  closeMenu()
  if (!remaining.some(isActive)) {
    try {
      const result = await router.push(target?.fullPath || '/')
      if (isNavigationFailure(result)) return
    } catch {
      ElMessage.error('页面切换失败，请重试')
      return
    }
  }
  visitedViews.value = remaining
  addView()
}

async function closeTag(tag: TagView) {
  closeMenu()
  const index = visitedViews.value.findIndex(v => v.path === tag.path)
  if (index === -1 || isAffix(tag)) return

  const closing = new Set([tag.path])
  for (let changed = true; changed;) {
    changed = false
    for (const view of visitedViews.value) {
      if (view.parentPath && closing.has(view.parentPath) && !isAffix(view) && !closing.has(view.path)) {
        closing.add(view.path)
        changed = true
      }
    }
  }
  const remaining = visitedViews.value.filter(view => !closing.has(view.path))
  const parent = remaining.find(view => view.path === tag.parentPath)
  const previous = visitedViews.value.slice(0, index).reverse().find(view => !closing.has(view.path))
  await applyViews(remaining, parent || previous || remaining[0])
}

async function refreshTag(tag: TagView) {
  closeMenu()
  if (!isActive(tag)) {
    try {
      if (isNavigationFailure(await router.push(tag.fullPath))) return
    } catch {
      ElMessage.error('页面切换失败，请重试')
      return
    }
  }
  const componentName = tag.name || tag.path
  viewCacheStore.addExcludeView(componentName)
  viewCacheStore.renderRouteView = false
  await nextTick()
  viewCacheStore.renderRouteView = true
  await nextTick()
  viewCacheStore.removeExcludeView(componentName)
}

async function closeOtherTags() {
  const selected = contextMenu.tag
  const keep = new Set([selected.path])
  let ancestor = selected.parentPath
  while (ancestor && !keep.has(ancestor)) {
    keep.add(ancestor)
    ancestor = visitedViews.value.find(view => view.path === ancestor)?.parentPath
  }
  await applyViews(visitedViews.value.filter(tag => isAffix(tag) || keep.has(tag.path)), selected)
}

async function closeAllTags() {
  const remaining = visitedViews.value.filter(isAffix)
  await applyViews(remaining, remaining[remaining.length - 1])
}

function openMenu(tag: TagView, e: MouseEvent) {
  menuOrigin = document.activeElement instanceof HTMLElement ? document.activeElement : null
  contextMenu.tag = tag
  contextMenu.left = Math.max(8, Math.min(e.clientX, window.innerWidth - 176))
  contextMenu.top = Math.max(8, Math.min(e.clientY, window.innerHeight - 168))
  contextMenu.visible = true
  void nextTick(() => menuElement.value?.querySelector<HTMLButtonElement>('button')?.focus())
}

function closeMenu(restoreFocus = false) {
  contextMenu.visible = false
  if (restoreFocus) menuOrigin?.focus()
}

function dismissMenu() {
  closeMenu()
}

function handleMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeMenu(true)
    return
  }
  if (event.key === 'Tab') {
    closeMenu()
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  const buttons = Array.from(menuElement.value?.querySelectorAll<HTMLButtonElement>('button') || [])
  if (!buttons.length) return
  event.preventDefault()
  const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
  const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
    : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
  buttons[index]?.focus()
}

function handleScroll(e: WheelEvent) {
  if (e.ctrlKey) return
  const scrollbar = (e.currentTarget as HTMLElement)?.querySelector('.el-scrollbar__wrap')
  if (scrollbar) {
    e.preventDefault()
    scrollbar.scrollLeft += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  }
}

function handleGlobalKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && contextMenu.visible) closeMenu(true)
}

watch(() => route.fullPath, async () => {
  addView()
  closeMenu()
  await nextTick()
  tagsContainer.value?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
}, { immediate: true })

// 点击外部区域时关闭上下文菜单
onMounted(() => {
  document.addEventListener('click', dismissMenu)
  document.addEventListener('keydown', handleGlobalKeydown)
})

onUnmounted(() => {
  document.removeEventListener('click', dismissMenu)
  document.removeEventListener('keydown', handleGlobalKeydown)
})
</script>

<style scoped>
.tags-view-container {
  height: 38px;
  background: var(--card-bg);
  border-bottom: 1px solid var(--border-light);
  display: flex;
  align-items: center;
  padding: 0 16px;
  flex-shrink: 0;
  position: relative;
}

.tags-scrollbar {
  flex: 1;
  white-space: nowrap;
}

.tags-wrapper {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 0;
}

/* 分组 */
.tags-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 3px;
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-light);
}

/* 上下文菜单 */
.contextmenu {
  position: fixed;
  z-index: 3000;
  list-style: none;
  min-width: 152px;
  padding: 4px;
  background: var(--card-bg);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-lg);
  border: 1px solid var(--border-color);
}

.contextmenu button {
  display: block;
  width: 100%;
  min-height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-sm);
  color: var(--text-regular);
  background: transparent;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: color var(--motion-fast) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease);
}

.contextmenu button:hover,
.contextmenu button:focus-visible {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.context-menu-enter-active,
.context-menu-leave-active {
  transition: opacity var(--motion-fast) var(--motion-ease), transform var(--motion-fast) var(--motion-ease);
}

.context-menu-enter-from,
.context-menu-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
