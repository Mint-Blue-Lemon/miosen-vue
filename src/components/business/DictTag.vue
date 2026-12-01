<template>
  <el-tag
    v-if="item"
    :type="(item.listClass || undefined) as any"
    :class="item.cssClass || undefined"
    :effect="effect"
    :size="size"
    :round="round"
  >{{ item.label }}</el-tag>
  <span v-else>{{ value }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDict } from '@/hooks/useDict'

const props = withDefaults(defineProps<{
  /** 字典类型 */
  type: string
  /** 字典键值 */
  value: string | number
  /** 标签效果 */
  effect?: 'dark' | 'light' | 'plain'
  /** 标签大小 */
  size?: 'large' | 'default' | 'small'
  /** 是否圆角 */
  round?: boolean
}>(), {
  effect: 'dark',
  size: 'default',
  round: false,
})

const { dictData } = useDict(props.type)

const item = computed(() =>
  dictData.value.find((d: any) => d.value === String(props.value))
)
</script>
