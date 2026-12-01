import { describe, expect, it } from 'vitest'
import {
  buildPaletteTokens,
  contrastRatio,
  normalizeHexColor,
  PALETTE_PRESETS,
  paletteSurfaces,
  sanitizePalettePair,
} from '../themePalette'

describe('theme palettes', () => {
  it('keeps preset interaction text, button text and accent readable in both modes', () => {
    for (const preset of PALETTE_PRESETS) {
      for (const mode of ['light', 'dark'] as const) {
        const surfaces = paletteSurfaces(preset.colors[mode], mode)
        const tokens = buildPaletteTokens(preset.colors, mode)
        expect(contrastRatio(tokens['--brand-text-accent']!, surfaces.surface)).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(tokens['--admin-action-text']!, tokens['--admin-action-bg']!)).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(tokens['--brand-accent']!, surfaces.surface)).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('adjusts extreme DIY colors while rejecting malformed persisted input', () => {
    const pair = {
      light: { action: '#ffffff', accent: '#ffffff', tint: '#ff0000' },
      dark: { action: '#000000', accent: '#000000', tint: '#00ff00' },
    }
    for (const mode of ['light', 'dark'] as const) {
      const tokens = buildPaletteTokens(pair, mode)
      const surface = paletteSurfaces(pair[mode], mode).surface
      expect(contrastRatio(tokens['--brand-text-accent']!, surface)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--brand-accent']!, surface)).toBeGreaterThanOrEqual(3)
    }
    expect(normalizeHexColor('red; background: url(x)')).toBeNull()
    expect(sanitizePalettePair({ light: pair.light, dark: { ...pair.dark, action: 'bad' } })).toBeNull()
  })
})
