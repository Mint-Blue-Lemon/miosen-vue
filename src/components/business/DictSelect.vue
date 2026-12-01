<template>
  <el-select
    v-model="proxyValue"
    :placeholder="placeholder"
    :clearable="clearable"
    :disabled="disabled"
    :size="size"
    :style="{ width }"
    :loading="loading"
    :filterable="filterable || allowCreate"
    :allow-create="allowCreate"
    :default-first-option="defaultFirstOption"
    :no-data-text="noDataText"
  >
    <el-option v-for="item in dictData" :key="item.value" :label="item.label" :value="item.value" />
    <template v-if="error" #empty>
      <div class="dict-select-error" role="alert">
        <span>{{ error }}</span>
        <el-button link type="primary" :loading="loading" @click.stop="refresh">重新加载</el-button>
      </div>
    </template>
  </el-select>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDict } from '@/hooks/useDict'

const model = defineModel<string | number>()

const props = withDefaults(defineProps<{
  type: string
  placeholder?: string
  clearable?: boolean
  disabled?: boolean
  size?: 'large' | 'default' | 'small'
  width?: string
  filterable?: boolean
  allowCreate?: boolean
  defaultFirstOption?: boolean
  noDataText?: string
  valueType?: 'auto' | 'string' | 'number'
}>(), {
  placeholder: '请选择',
  clearable: false,
  disabled: false,
  size: 'default',
  width: '100%',
  filterable: false,
  allowCreate: false,
  defaultFirstOption: true,
  noDataText: '暂无可选项',
  valueType: 'auto',
})

const { dictData, loading, error, refresh } = useDict(() => props.type)

// 字典键统一由接口返回字符串，业务字段可以显式要求数字类型。
const proxyValue = computed({
  get: () => model.value != null ? String(model.value) : model.value,
  set: (val: string | undefined) => {
    if (val == null) {
      model.value = undefined
    } else if (props.valueType === 'number' || (props.valueType === 'auto' && typeof model.value === 'number')) {
      model.value = Number(val)
    } else {
      model.value = val
    }
  },
})
</script>

<style scoped>
.dict-select-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: 320px;
  padding: 12px;
  color: var(--el-text-color-secondary);
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
