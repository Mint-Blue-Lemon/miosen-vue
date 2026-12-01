<script setup lang="ts">
import { Close } from '@element-plus/icons-vue'
import type { LocationQueryRaw } from 'vue-router'

export interface WorkspaceTagItem {
  path: string
  fullPath: string
  title: string
  query?: LocationQueryRaw
  meta?: Record<string, unknown>
}

const props = withDefaults(defineProps<{
  tag: WorkspaceTagItem
  active?: boolean
  affix?: boolean
  child?: boolean
}>(), {
  active: false,
  affix: false,
  child: false,
})

const emit = defineEmits<{
  close: [tag: WorkspaceTagItem]
  contextmenu: [event: MouseEvent]
}>()

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
  event.preventDefault()
  const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
  emit('contextmenu', new MouseEvent('contextmenu', { clientX: bounds.left, clientY: bounds.bottom }))
}

function handleMiddleClick(event: MouseEvent) {
  if (event.button !== 1 || props.affix) return
  event.preventDefault()
  emit('close', props.tag)
}
</script>

<template>
  <div
    class="workspace-tag"
    :class="{ 'is-active': props.active, 'is-child': props.child }"
    :data-path="props.tag.path"
    @contextmenu.prevent="emit('contextmenu', $event)"
    @keydown="handleKeydown"
    @auxclick="handleMiddleClick"
  >
    <router-link
      :to="props.tag.fullPath"
      class="workspace-tag__link"
      :aria-current="props.active ? 'page' : undefined"
    >
      <span class="workspace-tag__title" :title="props.tag.title">{{ props.tag.title }}</span>
    </router-link>
    <el-button
      v-if="!props.affix"
      text
      circle
      size="small"
      class="workspace-tag__close"
      :icon="Close"
      :aria-label="`关闭 ${props.tag.title}`"
      @click.stop="emit('close', props.tag)"
    />
  </div>
</template>

<style scoped>
.workspace-tag {
  display: inline-flex;
  min-width: 0;
  max-width: 240px;
  height: 28px;
  align-items: center;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
  color: var(--text-regular);
  background: var(--card-bg);
  transition: color var(--motion-fast) var(--motion-ease), border-color var(--motion-fast) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease);
}

.workspace-tag:hover {
  border-color: var(--el-color-primary-light-5);
  color: var(--el-color-primary);
}

.workspace-tag.is-active {
  border-color: transparent;
  border-bottom: 2px solid var(--brand-accent);
  color: var(--brand-text-accent);
  background: var(--card-bg);
}

.workspace-tag.is-child {
  border-left: 2px solid var(--border-color);
}

.workspace-tag__link {
  display: inline-flex;
  min-width: 0;
  height: 100%;
  align-items: center;
  gap: 5px;
  padding: 0 5px 0 9px;
  color: inherit;
  font-size: 12px;
  line-height: 1;
}

.workspace-tag__link:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.workspace-tag__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.workspace-tag__close {
  width: 24px;
  min-width: 24px;
  height: 24px;
  margin: 0 2px 0 0;
  padding: 0;
  color: inherit;
}

.workspace-tag:not(.is-active) .workspace-tag__close:hover {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.workspace-tag.is-active .workspace-tag__close:hover {
  color: var(--brand-text-hover);
  background: var(--surface-selected);
}
</style>
