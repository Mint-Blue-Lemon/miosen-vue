<template>
  <span class="count-to">{{ displayValue }}</span>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'

const props = withDefaults(defineProps<{
  /** 目标值 */
  endVal: number
  /** 起始值 */
  startVal?: number
  /** 动画时长(ms) */
  duration?: number
  /** 小数位数 */
  decimals?: number
  /** 千分位分隔符 */
  separator?: string
  /** 前缀 */
  prefix?: string
  /** 后缀 */
  suffix?: string
  /** 是否使用缓动函数 */
  useEasing?: boolean
}>(), {
  startVal: 0,
  duration: 2000,
  decimals: 0,
  separator: ',',
  prefix: '',
  suffix: '',
  useEasing: true,
})

const displayValue = ref(formatNumber(props.startVal))
let startTime = 0
let rafId = 0
let currentVal = props.startVal

function formatNumber(val: number): string {
  const fixed = val.toFixed(props.decimals)
  const [intPart = '0', decPart] = fixed.split('.')
  const formatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, props.separator)
  let result = props.prefix + formatted
  if (props.decimals > 0 && decPart) result += '.' + decPart
  result += props.suffix
  return result
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

function animate(timestamp: number) {
  if (!startTime) startTime = timestamp
  const progress = Math.min((timestamp - startTime) / props.duration, 1)
  const easedProgress = props.useEasing ? easeOutCubic(progress) : progress
  currentVal = props.startVal + (props.endVal - props.startVal) * easedProgress
  displayValue.value = formatNumber(currentVal)
  if (progress < 1) {
    rafId = requestAnimationFrame(animate)
  }
}

function start() {
  cancelAnimationFrame(rafId)
  startTime = 0
  currentVal = props.startVal
  rafId = requestAnimationFrame(animate)
}

watch(() => props.endVal, start)

onMounted(start)
onUnmounted(() => cancelAnimationFrame(rafId))
</script>

<style scoped>
.count-to {
  font-variant-numeric: tabular-nums;
}
</style>
