<template>
  <section class="palette-settings" aria-labelledby="palette-heading">
    <div class="palette-heading-row">
      <h3 id="palette-heading" class="palette-heading">配色组合</h3>
      <el-tooltip content="恢复默认配色" placement="top">
        <el-button text circle :icon="RefreshLeft" aria-label="恢复默认配色" @click="emit('reset')" />
      </el-tooltip>
    </div>
    <div class="palette-grid">
      <button
        v-for="option in options"
        :key="option.id"
        type="button"
        class="palette-option"
        :class="{ 'is-selected': paletteId === option.id }"
        :aria-pressed="paletteId === option.id"
        :aria-label="`选择${option.name}配色`"
        @click="emit('select', option.id)"
      >
        <span class="palette-preview" :style="previewStyle(option.colors)" aria-hidden="true">
          <span class="palette-preview__rail">
            <i class="palette-preview__mark" />
            <i class="palette-preview__nav" />
            <i class="palette-preview__nav palette-preview__nav--active" />
            <i class="palette-preview__nav" />
          </span>
          <span class="palette-preview__main">
            <i class="palette-preview__top" />
            <span class="palette-preview__content">
              <i class="palette-preview__line" />
              <i class="palette-preview__line palette-preview__line--short" />
              <i class="palette-preview__action" />
            </span>
          </span>
        </span>
        <span class="palette-option__footer">
          <span>{{ option.name }}</span>
          <el-icon v-if="paletteId === option.id" aria-hidden="true"><Check /></el-icon>
        </span>
      </button>
    </div>

    <div v-if="paletteId === 'custom'" class="palette-custom">
      <div class="palette-custom__heading">
        <h4>自定义配色</h4>
        <el-segmented v-model="editMode" :options="modeOptions" size="small" aria-label="编辑配色模式" />
      </div>
      <div v-for="field in colorFields" :key="field.key" class="palette-custom__row">
        <label :for="`palette-${field.key}`">{{ field.label }}</label>
        <span class="palette-custom__value">{{ activeColors[field.key].toUpperCase() }}</span>
        <el-color-picker
          :id="`palette-${field.key}`"
          :model-value="activeColors[field.key]"
          :aria-label="`${editMode === 'dark' ? '深色' : '浅色'}${field.label}`"
          color-format="hex"
          @update:model-value="(value: string | null) => changeColor(field.key, value)"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Check, RefreshLeft } from '@element-plus/icons-vue'
import {
  buildPaletteTokens,
  paletteSurfaces,
  PALETTE_PRESETS,
  resolvePalettePair,
  type PaletteColorKey,
  type PaletteMode,
  type PalettePair,
} from '@/utils/themePalette'

const props = defineProps<{
  paletteId: string
  customPalette: PalettePair | null
  isDark: boolean
}>()

const emit = defineEmits<{
  select: [id: string]
  changeColor: [mode: PaletteMode, key: PaletteColorKey, value: string]
  reset: []
}>()

const mode = computed<PaletteMode>(() => props.isDark ? 'dark' : 'light')
const editMode = shallowRef<PaletteMode>(mode.value)
const modeOptions: Array<{ label: string; value: PaletteMode }> = [
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
]
const selectedPair = computed(() => resolvePalettePair(props.paletteId, props.customPalette))
const activeColors = computed(() => selectedPair.value[editMode.value])
const options = computed(() => [
  ...PALETTE_PRESETS,
  { id: 'custom', name: '自定义', colors: props.customPalette ?? selectedPair.value },
])

const colorFields: Array<{ key: PaletteColorKey; label: string }> = [
  { key: 'action', label: '交互色' },
  { key: 'accent', label: '点缀色' },
  { key: 'tint', label: '底色色调' },
]

function previewStyle(pair: PalettePair): Record<string, string> {
  const surfaces = paletteSurfaces(pair[mode.value], mode.value)
  const tokens = buildPaletteTokens(pair, mode.value)
  return {
    '--preview-canvas': surfaces.canvas,
    '--preview-surface': surfaces.surface,
    '--preview-sidebar': surfaces.sidebar,
    '--preview-muted': surfaces.muted,
    '--preview-selected': surfaces.selected,
    '--preview-border': surfaces.border,
    '--preview-action': tokens['--admin-action-bg']!,
    '--preview-accent': tokens['--brand-accent']!,
  }
}

function changeColor(key: PaletteColorKey, value: string | null) {
  if (value) emit('changeColor', editMode.value, key, value)
}

watch(mode, value => { editMode.value = value })
</script>

<style scoped>
.palette-heading-row {
  display: flex;
  min-height: 32px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.palette-heading {
  margin: 0;
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
}

.palette-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.palette-option {
  min-width: 0;
  padding: 5px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--card-bg);
  color: var(--text-regular);
  text-align: left;
  cursor: pointer;
  transition: border-color var(--motion-fast) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease), box-shadow var(--motion-fast) var(--motion-ease);
}

.palette-option:hover {
  border-color: var(--el-color-primary-light-5);
  background: var(--surface-muted);
}

.palette-option:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.palette-option.is-selected {
  border-color: var(--el-color-primary);
  box-shadow: inset 0 0 0 1px var(--el-color-primary);
}

.palette-preview {
  display: flex;
  height: 72px;
  overflow: hidden;
  border: 1px solid var(--preview-border);
  border-radius: 3px;
  background: var(--preview-canvas);
}

.palette-preview i {
  display: block;
  flex: 0 0 auto;
}

.palette-preview__rail {
  display: flex;
  width: 29%;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 5px;
  border-right: 1px solid var(--preview-border);
  background: var(--preview-sidebar);
}

.palette-preview__mark {
  width: 9px;
  height: 4px;
  margin-bottom: 3px;
  border-radius: 1px;
  background: var(--preview-accent);
}

.palette-preview__nav {
  width: 76%;
  height: 4px;
  border-radius: 1px;
  background: var(--preview-border);
}

.palette-preview__nav--active {
  width: 100%;
  height: 7px;
  border-left: 2px solid var(--preview-accent);
  background: var(--preview-selected);
}

.palette-preview__main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  background: var(--preview-canvas);
}

.palette-preview__top {
  height: 10px;
  border-bottom: 1px solid var(--preview-border);
  background: var(--preview-surface);
}

.palette-preview__content {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin: 8px;
  padding: 8px;
  background: var(--preview-surface);
}

.palette-preview__line {
  width: 78%;
  height: 4px;
  background: var(--preview-border);
}

.palette-preview__line--short {
  width: 54%;
  background: var(--preview-muted);
}

.palette-preview__action {
  width: 36%;
  height: 8px;
  margin-top: auto;
  border-radius: 2px;
  background: var(--preview-action);
}

.palette-option__footer {
  display: flex;
  height: 29px;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 3px 5px 0;
  font-size: 12px;
  font-weight: 550;
}

.palette-option__footer .el-icon {
  flex: 0 0 auto;
  color: var(--el-color-primary);
  font-size: 14px;
}

.palette-custom {
  margin-top: 14px;
  border-top: 1px solid var(--border-light);
}

.palette-custom__heading {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.palette-custom h4 {
  margin: 0;
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
}

.palette-custom__row {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid var(--border-light);
}

.palette-custom__row label {
  flex: 1;
  color: var(--text-regular);
  font-size: 13px;
}

.palette-custom__value {
  color: var(--text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.palette-custom__row :deep(.el-color-picker) {
  flex: 0 0 auto;
}
</style>
