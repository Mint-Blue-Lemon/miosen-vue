<template>
  <span class="trend" :class="[`trend--${type}`, { 'trend--reverse': reverse }]">
    <span class="trend__prefix">
      <slot name="prefix" />
    </span>
    <span class="trend__value">
      <slot>{{ displayValue }}</slot>
    </span>
    <span class="trend__suffix">
      <slot name="suffix">
        <span v-if="showArrow" class="trend__arrow">
          <el-icon v-if="isUp"><Top /></el-icon>
          <el-icon v-else-if="isDown"><Bottom /></el-icon>
          <el-icon v-else><Right /></el-icon>
        </span>
        <span v-if="percentage !== undefined" class="trend__percent">
          {{ Math.abs(percentage) }}%
        </span>
      </slot>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Top, Bottom, Right } from '@element-plus/icons-vue'

const props = withDefaults(defineProps<{
  /** 当前值 */
  value?: number
  /** 上一期值（用于自动计算趋势） */
  prevValue?: number
  /** 手动指定百分比 */
  percentage?: number
  /** 手动指定趋势方向 up/down/flat */
  direction?: 'up' | 'down' | 'flat'
  /** 是否显示箭头 */
  showArrow?: boolean
  /** 是否反转颜色（上升红色，下降绿色，如股票场景） */
  reverse?: boolean
  /** 数字格式化 */
  formatter?: (val: number) => string
}>(), {
  showArrow: true,
  reverse: false,
})

const isUp = computed(() => {
  if (props.direction) return props.direction === 'up'
  if (props.value !== undefined && props.prevValue !== undefined) return props.value > props.prevValue
  if (props.percentage !== undefined) return props.percentage > 0
  return false
})

const isDown = computed(() => {
  if (props.direction) return props.direction === 'down'
  if (props.value !== undefined && props.prevValue !== undefined) return props.value < props.prevValue
  if (props.percentage !== undefined) return props.percentage < 0
  return false
})

const type = computed(() => {
  if (isUp.value) return 'up'
  if (isDown.value) return 'down'
  return 'flat'
})

const displayValue = computed(() => {
  if (props.value === undefined) return ''
  if (props.formatter) return props.formatter(props.value)
  return String(props.value)
})
</script>

<style scoped>
.trend {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  line-height: 1;
}

.trend--up {
  color: #67c23a;
}
.trend--down {
  color: #f56c6c;
}
.trend--flat {
  color: #909399;
}

.trend--reverse.trend--up {
  color: #f56c6c;
}
.trend--reverse.trend--down {
  color: #67c23a;
}

.trend__arrow {
  display: inline-flex;
  font-size: 12px;
}

.trend__percent {
  font-size: 12px;
}
</style>
