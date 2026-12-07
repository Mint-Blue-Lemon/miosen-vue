<script setup lang="ts">
import { computed } from 'vue'
import { buildPaletteTokens, paletteSurfaces, type PaletteMode, type PalettePair } from '@/utils/themePalette'

const props = defineProps<{ colors: PalettePair; mode: PaletteMode }>()
const style = computed(() => {
  const surfaces = paletteSurfaces(props.colors[props.mode], props.mode)
  const tokens = buildPaletteTokens(props.colors, props.mode)
  return {
    '--preview-canvas': surfaces.canvas,
    '--preview-surface': surfaces.surface,
    '--preview-sidebar': surfaces.sidebar,
    '--preview-border': surfaces.border,
    '--preview-selected': surfaces.selected,
    '--preview-action': tokens['--admin-action-bg'],
    '--preview-accent': tokens['--brand-accent'],
    '--preview-text': props.mode === 'light' ? '#858a96' : '#969aa6',
  }
})
</script>

<template>
  <span class="palette-preview" :style="style" :data-mode="mode" aria-hidden="true">
    <span class="preview-rail">
      <i class="preview-mark" />
      <i class="preview-nav" />
      <i class="preview-nav is-active" />
      <i class="preview-nav" />
    </span>
    <span class="preview-main">
      <span class="preview-top"><i /><i /></span>
      <span class="preview-body">
        <span class="preview-toolbar"><i class="preview-title" /><i class="preview-button" /></span>
        <span v-for="row in 3" :key="row" class="preview-row">
          <i class="preview-dot" /><i class="preview-line" /><i class="preview-status" />
        </span>
      </span>
    </span>
  </span>
</template>

<style scoped>
.palette-preview { display: flex; width: 100%; height: 76px; overflow: hidden; border: 1px solid var(--preview-border); border-radius: 4px; background: var(--preview-canvas); }
.palette-preview i { display: block; flex-shrink: 0; border-radius: 1px; }
.preview-rail { display: flex; flex: 0 0 24%; flex-direction: column; gap: 6px; padding: 7px 3px; background: var(--preview-sidebar); border-right: 1px solid var(--preview-border); }
.preview-mark { width: 6px; height: 6px; margin-bottom: 5px; background: var(--preview-action); border-radius: 2px; }
.preview-nav { height: 3px; width: 75%; background: var(--preview-border); }
.preview-nav.is-active { height: 6px; width: 100%; border-left: 2px solid var(--preview-action); background: var(--preview-selected); }
.preview-main { display: flex; min-width: 0; flex: 1; flex-direction: column; }
.preview-top { display: flex; height: 12px; padding: 4px 5px; gap: 4px; background: var(--preview-surface); border-bottom: 1px solid var(--preview-border); }
.preview-top i { width: 10px; height: 2px; background: var(--preview-border); }
.preview-top i:last-child { width: 3px; margin-left: auto; background: var(--preview-accent); }
.preview-body { margin: 6px 4px; }
.preview-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 3px; margin-bottom: 5px; }
.preview-title { height: 3px; width: 35%; background: var(--preview-text); }
.preview-button { width: 14px; height: 6px; background: var(--preview-action); }
.preview-row { display: flex; align-items: center; height: 11px; gap: 4px; padding-inline: 3px; border-bottom: 1px solid var(--preview-border); background: var(--preview-surface); }
.preview-dot { width: 3px; height: 3px; background: var(--preview-border); }
.preview-line { width: 36%; height: 2px; background: var(--preview-text); opacity: .65; }
.preview-status { width: 9px; height: 3px; margin-left: auto; background: var(--preview-accent); opacity: .7; }
</style>
