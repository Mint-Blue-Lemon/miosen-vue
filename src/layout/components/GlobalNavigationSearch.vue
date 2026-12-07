<template>
  <el-tooltip content="搜索页面" placement="bottom">
    <el-button
      ref="triggerButton"
      text
      circle
      class="navigation-search-trigger header-action-button"
      aria-label="搜索页面"
      :aria-expanded="visible"
      @click="openSearch"
    >
      <el-icon><Search /></el-icon>
    </el-button>
  </el-tooltip>

  <el-dialog
    v-model="visible"
    class="navigation-search-dialog"
    title="搜索页面"
    width="560px"
    :close-on-click-modal="true"
    :close-on-press-escape="false"
  >
    <div class="navigation-search-input">
      <el-icon aria-hidden="true"><Search /></el-icon>
      <input
        ref="searchInput"
        v-model="query"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        :aria-expanded="results.length > 0"
        autocomplete="off"
        aria-label="搜索导航"
        :aria-controls="results.length ? 'navigation-search-results' : undefined"
        :aria-activedescendant="activeOptionId"
        placeholder="输入页面名称或路径"
        @keydown="handleInputKeydown"
      />
      <el-button
        v-if="query"
        text
        circle
        size="small"
        aria-label="清空搜索"
        @click="clearQuery"
      >
        <el-icon><Close /></el-icon>
      </el-button>
    </div>

    <ul v-if="results.length" id="navigation-search-results" class="navigation-search-results" role="listbox">
      <li
        v-for="(command, index) in results"
        :id="optionId(index)"
        :key="command.path"
        class="navigation-search-option"
        :class="{ 'is-active': activeIndex === index }"
        role="option"
        :aria-selected="activeIndex === index"
        @mouseenter="activeIndex = index"
        @mousedown.prevent
        @click="selectCommand(command)"
      >
        <span class="navigation-search-option__label">{{ command.label }}</span>
        <span class="navigation-search-option__breadcrumb">{{ command.breadcrumb }}</span>
      </li>
    </ul>
    <el-empty v-else description="没有匹配的页面" :image-size="64" />
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Close, Search } from '@element-plus/icons-vue'
import { useUserStore } from '@/stores'
import { buildNavigationCommands, filterNavigationCommands } from '@/router/navigationCommands'
import type { MenuTreeNode } from '@/router/menuTree'
import { isComposingEvent } from '@/utils/keyboard'

const userStore = useUserStore()
const router = useRouter()
const visible = shallowRef(false)
const query = shallowRef('')
const activeIndex = shallowRef(0)
const triggerButton = useTemplateRef<{ $el?: HTMLButtonElement }>('triggerButton')
const searchInput = useTemplateRef<HTMLInputElement>('searchInput')

const commands = computed(() => buildNavigationCommands(
  Array.isArray(userStore.menus) ? userStore.menus as MenuTreeNode[] : [],
))
const results = computed(() => filterNavigationCommands(commands.value, query.value))
const activeOptionId = computed(() => results.value.length ? optionId(activeIndex.value) : undefined)

function optionId(index: number) {
  return `navigation-search-option-${index}`
}

function openSearch() {
  visible.value = true
}

function closeSearch() {
  visible.value = false
}

function clearQuery() {
  query.value = ''
  activeIndex.value = 0
  searchInput.value?.focus()
}

function selectCommand(command: { path: string }) {
  closeSearch()
  void router.push(command.path)
}

function handleInputKeydown(event: KeyboardEvent) {
  if (isComposingEvent(event)) return
  if (!results.value.length) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeSearch()
    }
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % results.value.length
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + results.value.length) % results.value.length
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const command = results.value[activeIndex.value]
    if (command) selectCommand(command)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeSearch()
  }
}

function handleGlobalKeydown(event: KeyboardEvent) {
  if (isComposingEvent(event)) return
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    openSearch()
    nextTick(() => searchInput.value?.focus())
    return
  }

  if (event.key === 'Escape' && visible.value) {
    event.preventDefault()
    closeSearch()
  }
}

watch(query, () => {
  activeIndex.value = 0
})

watch(visible, async (isVisible) => {
  if (isVisible) {
    query.value = ''
    activeIndex.value = 0
    await nextTick()
    searchInput.value?.focus()
    return
  }

  await nextTick()
  triggerButton.value?.$el?.focus()
})

onMounted(() => document.addEventListener('keydown', handleGlobalKeydown))
onUnmounted(() => document.removeEventListener('keydown', handleGlobalKeydown))
</script>

<style scoped>
.navigation-search-trigger {
  flex: 0 0 36px;
}

.navigation-search-input {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  padding: 0 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--el-fill-color-blank);
  color: var(--text-secondary);
}

.navigation-search-input:focus-within {
  border-color: var(--el-color-primary);
  box-shadow: var(--focus-ring);
}

.navigation-search-input input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
}

.navigation-search-input input::placeholder {
  color: var(--text-secondary);
}

.navigation-search-results {
  display: grid;
  gap: 3px;
  max-height: min(52vh, 440px);
  margin: 12px 0 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.navigation-search-option {
  display: flex;
  min-height: 46px;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 10px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.navigation-search-option:hover,
.navigation-search-option.is-active {
  border-color: var(--el-color-primary-light-7);
  background: var(--el-color-primary-light-9);
}

.navigation-search-option__label {
  min-width: 0;
  overflow: hidden;
  color: var(--text-primary);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.navigation-search-option__breadcrumb {
  flex: 0 1 auto;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 12px;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:deep(.el-dialog) {
  max-width: calc(100vw - 24px);
  border-radius: 8px;
}

:deep(.el-dialog__body) {
  padding-top: 8px;
}

@media (max-width: 520px) {
  .navigation-search-option {
    align-items: flex-start;
    flex-direction: column;
    justify-content: center;
    gap: 3px;
  }

  .navigation-search-option__breadcrumb {
    max-width: 100%;
    text-align: left;
  }
}
</style>
