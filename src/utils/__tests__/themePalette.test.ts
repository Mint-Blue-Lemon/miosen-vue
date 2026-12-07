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
        for (const background of [surfaces.surface, surfaces.canvas, surfaces.muted, surfaces.selected]) {
          expect(contrastRatio(tokens['--brand-text-accent']!, background)).toBeGreaterThanOrEqual(4.5)
          expect(contrastRatio(tokens['--brand-text-hover']!, background)).toBeGreaterThanOrEqual(4.5)
        }
        expect(contrastRatio(tokens['--admin-action-text']!, tokens['--admin-action-bg']!)).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(tokens['--admin-action-hover-text']!, tokens['--admin-action-hover']!)).toBeGreaterThanOrEqual(4.5)
        expect(tokens['--admin-action-hover-text']).toBe(tokens['--admin-action-text'])
        expect(contrastRatio(tokens['--brand-text-hover']!, tokens['--action-soft-hover-bg']!)).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(tokens['--brand-accent']!, surfaces.surface)).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('separates dark filled controls from readable links and keeps surfaces neutral', () => {
    const selected = new Set<string>()
    for (const preset of PALETTE_PRESETS) {
      const tokens = buildPaletteTokens(preset.colors, 'dark')
      if (preset.id !== 'zinc') expect(tokens['--admin-action-bg']).not.toBe(tokens['--brand-text-accent'])
      const surfaces = paletteSurfaces(preset.colors.light, 'light')
      expect(surfaces.surface).toBe('#ffffff')
      selected.add(surfaces.selected)
    }
    expect(selected.size).toBe(PALETTE_PRESETS.length)
  })

  it('adjusts extreme DIY colors while rejecting malformed persisted input', () => {
    const pair = {
      light: { action: '#ffffff', accent: '#ffffff', tint: '#ff0000' },
      dark: { action: '#000000', accent: '#000000', tint: '#00ff00' },
    }
    for (const mode of ['light', 'dark'] as const) {
      const tokens = buildPaletteTokens(pair, mode)
      const surfaces = paletteSurfaces(pair[mode], mode)
      for (const background of [surfaces.surface, surfaces.canvas, surfaces.muted, surfaces.selected]) {
        expect(contrastRatio(tokens['--brand-text-accent']!, background)).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrastRatio(tokens['--admin-action-text']!, tokens['--admin-action-bg']!)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--admin-action-hover-text']!, tokens['--admin-action-hover']!)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(tokens['--brand-accent']!, surfaces.surface)).toBeGreaterThanOrEqual(3)
    }
    expect(normalizeHexColor('red; background: url(x)')).toBeNull()
    expect(sanitizePalettePair({ light: pair.light, dark: { ...pair.dark, action: 'bad' } })).toBeNull()
  })
})
