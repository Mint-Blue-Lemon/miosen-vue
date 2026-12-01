import { onBeforeUnmount } from 'vue'

interface ElementRef {
  value?: Element | null
}

interface ResizableChart {
  resize: () => void
}

/**
 * 父级布局变化但窗口没有触发 resize 时，保持 ECharts 尺寸同步。
 */
export function useEChartsResize(
  targets: readonly ElementRef[],
  getCharts: () => readonly (ResizableChart | null)[],
) {
  let observer: ResizeObserver | null = null

  function resize() {
    getCharts().forEach(chart => chart?.resize())
  }

  function observe() {
    observer?.disconnect()
    if (typeof ResizeObserver === 'undefined') return

    observer = new ResizeObserver(resize)
    targets.forEach((target) => {
      if (target.value) observer?.observe(target.value)
    })
  }

  onBeforeUnmount(() => observer?.disconnect())

  return { observe, resize }
}
