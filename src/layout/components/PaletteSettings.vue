<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Check, EditPen, RefreshLeft } from '@element-plus/icons-vue'
import PalettePreview from './PalettePreview.vue'
import { PALETTE_PRESETS, resolvePalettePair, type PaletteColorKey, type PaletteMode, type PalettePair } from '@/utils/themePalette'

const props = defineProps<{ paletteId: string; customPalette: PalettePair | null; isDark: boolean }>()
const emit = defineEmits<{
  select: [id: string]
  changeColor: [mode: PaletteMode, key: PaletteColorKey, value: string]
  reset: []
}>()
const mode = computed<PaletteMode>(() => props.isDark ? 'dark' : 'light')
const editMode = shallowRef<PaletteMode>(mode.value)
const modeOptions: Array<{ label: string; value: PaletteMode }> = [
  { label: '浅色', value: 'light' }, { label: '深色', value: 'dark' },
]
const selectedPair = computed(() => resolvePalettePair(props.paletteId, props.customPalette))
const activeColors = computed(() => selectedPair.value[editMode.value])
const customColors = computed(() => (props.customPalette ?? selectedPair.value)[mode.value])
const colorFields: Array<{ key: PaletteColorKey; label: string }> = [
  { key: 'action', label: '交互色' }, { key: 'accent', label: '点缀色' }, { key: 'tint', label: '底色色调' },
]
function changeColor(key: PaletteColorKey, value: string | null) {
  if (value) emit('changeColor', editMode.value, key, value)
}
watch(mode, value => { editMode.value = value })
</script>

<template>
  <section class="palette-settings" aria-labelledby="palette-heading">
    <div class="palette-heading-row">
      <h3 id="palette-heading">配色方案</h3>
      <el-tooltip content="恢复默认配色" placement="top">
        <el-button text circle :icon="RefreshLeft" aria-label="恢复默认配色" @click="emit('reset')" />
      </el-tooltip>
    </div>
    <div class="palette-grid">
      <button v-for="option in PALETTE_PRESETS" :key="option.id" type="button"
        class="palette-option" :class="{ 'is-selected': paletteId === option.id }"
        :aria-pressed="paletteId === option.id" :aria-label="`选择${option.name}配色`"
        @click="emit('select', option.id)">
        <span class="palette-option__previews">
          <PalettePreview :colors="option.colors" mode="light" />
          <PalettePreview :colors="option.colors" mode="dark" />
        </span>
        <span class="palette-option__footer">
          <span>{{ option.name }}</span>
          <span class="palette-swatches" aria-hidden="true">
            <i :style="{ backgroundColor: option.colors.light.action }" />
            <i :style="{ backgroundColor: option.colors.light.accent }" />
          </span>
          <span class="palette-check"><el-icon v-if="paletteId === option.id" aria-hidden="true"><Check /></el-icon></span>
        </span>
      </button>
    </div>
    <button type="button" class="palette-custom-choice" :class="{ 'is-selected': paletteId === 'custom' }"
      :aria-pressed="paletteId === 'custom'" aria-label="选择自定义配色" @click="emit('select', 'custom')">
      <el-icon aria-hidden="true"><EditPen /></el-icon>
      <span>自定义配色</span>
      <span class="palette-swatches" aria-hidden="true">
        <i :style="{ backgroundColor: customColors.action }" />
        <i :style="{ backgroundColor: customColors.accent }" />
        <i :style="{ backgroundColor: customColors.tint }" />
      </span>
      <span class="palette-check"><el-icon v-if="paletteId === 'custom'" aria-hidden="true"><Check /></el-icon></span>
    </button>
    <div v-if="paletteId === 'custom'" class="palette-custom">
      <div class="palette-custom__heading">
        <h4>自定义配色</h4>
        <el-segmented v-model="editMode" :options="modeOptions" size="small" aria-label="编辑配色模式" />
      </div>
      <div v-for="field in colorFields" :key="field.key" class="palette-custom__row">
        <label :for="`palette-${field.key}`">{{ field.label }}</label>
        <span class="palette-custom__value">{{ activeColors[field.key].toUpperCase() }}</span>
        <el-color-picker :id="`palette-${field.key}`" :model-value="activeColors[field.key]"
          :aria-label="`${editMode === 'dark' ? '深色' : '浅色'}${field.label}`" color-format="hex"
          @update:model-value="(value: string | null) => changeColor(field.key, value)" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.palette-heading-row { display: flex; min-height: 32px; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.palette-heading-row h3 { margin: 0; color: var(--text-primary); font-size: var(--font-sm); font-weight: 600; }
.palette-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.palette-option { min-width: 0; padding: 7px; border: 1px solid var(--border-color); border-radius: 8px; background: var(--card-bg); color: var(--text-regular); text-align: left; cursor: pointer; transition: border-color var(--motion-fast), box-shadow var(--motion-fast); }
.palette-option:hover { border-color: var(--field-border-hover); box-shadow: var(--shadow-sm); }
.palette-option:focus-visible, .palette-custom-choice:focus-visible { outline: 2px solid var(--brand-text-accent); outline-offset: 3px; }
.palette-option.is-selected { border-color: var(--brand-text-accent); box-shadow: 0 0 0 1px var(--brand-text-accent); }
.palette-option__previews { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
.palette-option__footer { display: flex; min-height: 32px; align-items: center; gap: 6px; padding-top: 5px; font-size: var(--font-sm); font-weight: 550; }
.palette-swatches { display: flex; align-items: center; gap: 3px; margin-left: auto; }
.palette-swatches i { width: 8px; height: 8px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 8%); }
.palette-check { display: flex; align-items: center; justify-content: center; flex: 0 0 16px; height: 16px; color: var(--brand-text-accent); }
.palette-custom-choice { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 44px; margin-top: 12px; padding: 9px 10px; border: 1px solid var(--border-color); border-radius: 6px; color: var(--text-regular); background: transparent; cursor: pointer; font: inherit; font-size: var(--font-sm); }
.palette-custom-choice:hover { background: var(--surface-muted); }
.palette-custom-choice.is-selected { border-color: var(--brand-text-accent); background: var(--surface-selected); }
.palette-custom { margin-top: 12px; border-top: 1px solid var(--border-light); }
.palette-custom__heading { display: flex; min-height: 48px; align-items: center; justify-content: space-between; gap: 10px; }
.palette-custom h4 { margin: 0; color: var(--text-primary); font-size: var(--font-sm); font-weight: 600; }
.palette-custom__row { display: flex; min-height: 44px; align-items: center; gap: 10px; border-bottom: 1px solid var(--border-light); }
.palette-custom__row label { flex: 1; color: var(--text-regular); font-size: var(--font-sm); }
.palette-custom__value { color: var(--text-secondary); font-size: var(--font-xs); font-variant-numeric: tabular-nums; }
.palette-custom__row :deep(.el-color-picker) { flex: 0 0 auto; }
@media (max-width: 359px) {
  .palette-grid { gap: 9px; }
  .palette-option { padding: 5px; }
  .palette-option__footer { gap: 3px; font-size: var(--font-xs); }
}
</style>
