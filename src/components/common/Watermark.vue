<template>
  <div class="watermark-container" ref="containerRef">
    <slot />
    <div class="watermark-overlay" :style="overlayStyle" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useUserStore } from '@/stores'

const props = withDefaults(defineProps<{
  /** 水印文字 */
  text?: string
  /** 字体大小 */
  fontSize?: number
  /** 字体颜色(rgba) */
  color?: string
  /** 旋转角度 */
  rotate?: number
  /** 水印间距 X */
  gapX?: number
  /** 水印间距 Y */
  gapY?: number
}>(), {
  fontSize: 14,
  color: 'rgba(0, 0, 0, 0.06)',
  rotate: -22,
  gapX: 100,
  gapY: 100,
})

const userStore = useUserStore()
const containerRef = ref<HTMLElement>()

const watermarkText = computed(() => {
  return props.text || userStore.userInfo?.username || 'Miosen'
})

function createWatermarkUrl(): string {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const text = watermarkText.value
  const size = props.fontSize

  // 测量文字宽度
  ctx.font = `${size}px sans-serif`
  const textWidth = ctx.measureText(text).width
  const textHeight = size * 1.5

  canvas.width = textWidth + props.gapX
  canvas.height = textHeight + props.gapY

  // 绘制水印
  ctx.font = `${size}px sans-serif`
  ctx.fillStyle = props.color
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((props.rotate * Math.PI) / 180)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 0, 0)

  return canvas.toDataURL()
}

const overlayStyle = computed(() => ({
  backgroundImage: `url(${createWatermarkUrl()})`,
  backgroundRepeat: 'repeat',
}))

  // 防止通过开发者工具移除水印
let observer: MutationObserver | null = null

onMounted(() => {
  if (!containerRef.value) return
  observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
  // 如果水印节点被移除，重新添加
      if (m.removedNodes.length) {
        const removed = Array.from(m.removedNodes).some(
          (n) => n instanceof HTMLElement && n.classList.contains('watermark-overlay')
        )
        if (removed) {
      // 强制重新渲染
          const overlay = document.createElement('div')
          overlay.className = 'watermark-overlay'
          const style = overlayStyle.value
          Object.assign(overlay.style, {
            position: 'absolute',
            inset: '0',
            pointerEvents: 'none',
            zIndex: '9999',
            ...style,
          })
          containerRef.value?.appendChild(overlay)
        }
      }
    }
  })
  observer.observe(containerRef.value, { childList: true })
})

onUnmounted(() => {
  observer?.disconnect()
})
</script>

<style scoped>
.watermark-container {
  position: relative;
  width: 100%;
  height: 100%;
}

.watermark-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 9999;
}
</style>
