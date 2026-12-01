import { onScopeDispose, watch } from 'vue'
import { useAppStore } from '@/stores/modules/app'

export interface EChartsTheme {
  text: string
  muted: string
  axis: string
  grid: string
  surface: string
  border: string
  empty: string
  success: string
  warning: string
  danger: string
  series: string[]
}

export function readEChartsTheme(): EChartsTheme {
  const styles = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback

  return {
    text: read('--text-primary', '#222729'),
    muted: read('--text-secondary', '#687174'),
    axis: read('--chart-axis', '#737d80'),
    grid: read('--chart-grid', '#e6e9e8'),
    surface: read('--card-bg', '#ffffff'),
    border: read('--border-color', '#e0e3e5'),
    empty: read('--chart-empty', '#858d90'),
    success: read('--status-success-strong', '#28784a'),
    warning: read('--status-warning-strong', '#a66f23'),
    danger: read('--status-danger-strong', '#b64b48'),
    series: [
      read('--chart-series-1', '#687d86'),
      read('--chart-series-2', '#788d7a'),
      read('--chart-series-3', '#b18a61'),
      read('--chart-series-4', '#8e7d91'),
      read('--chart-series-5', '#a47162'),
      read('--chart-series-6', '#82939a'),
      read('--chart-series-7', '#999c72'),
      read('--chart-series-8', '#9b8878'),
    ],
  }
}

export function useEChartsTheme(refresh: () => void) {
  const appStore = useAppStore()
  let frame = 0
  watch(
    () => [appStore.isDark, appStore.paletteId, appStore.customPalette] as const,
    () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(refresh)
    },
  )
  onScopeDispose(() => cancelAnimationFrame(frame))
}
