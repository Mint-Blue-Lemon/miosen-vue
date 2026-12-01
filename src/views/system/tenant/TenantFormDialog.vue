<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import type { TenantFormValue } from '@/api/management/tenant'
import DictSelect from '@/components/business/DictSelect.vue'

interface Props {
  modelValue: boolean
  title: string
  form: TenantFormValue
  submitting: boolean
  editing: boolean
}

interface Emits {
  'update:modelValue': [value: boolean]
  submit: []
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()
const formRef = ref<FormInstance>()

const rules: FormRules<TenantFormValue> = {
  tenantCode: [
    { required: true, message: '请输入租户编码', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9_-]+$/, message: '只能包含字母、数字、下划线和短横线', trigger: 'blur' },
  ],
  name: [{ required: true, message: '请输入租户名称', trigger: 'blur' }],
  contactPhone: [{ max: 20, message: '联系电话不能超过20个字符', trigger: 'blur' }],
  domain: [{ max: 255, message: '域名不能超过255个字符', trigger: 'blur' }],
}

function close() {
  if (!props.submitting) emit('update:modelValue', false)
}

function onVisibleChange(visible: boolean) {
  if (visible || !props.submitting) emit('update:modelValue', visible)
}

async function submit() {
  if (props.submitting) return
  const valid = await validateForm(formRef.value)
  if (valid) emit('submit')
}
</script>

<template>
  <el-dialog
    :model-value="props.modelValue"
    :title="props.title"
    width="min(680px, 94vw)"
    destroy-on-close
    :close-on-click-modal="!props.submitting"
    :close-on-press-escape="!props.submitting"
    :show-close="!props.submitting"
    @update:model-value="onVisibleChange"
    @closed="formRef?.clearValidate()"
  >
    <el-form @submit.prevent ref="formRef" :model="props.form" :rules="rules" label-position="top" :disabled="props.submitting">
      <el-row :gutter="20">
        <el-col :xs="24" :sm="12">
          <el-form-item label="租户编码" prop="tenantCode">
            <el-input v-model="props.form.tenantCode" :disabled="props.editing" placeholder="例如 ACME_CORP" maxlength="50" show-word-limit />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item label="租户名称" prop="name">
            <el-input v-model="props.form.name" placeholder="请输入租户名称" maxlength="100" show-word-limit />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item label="联系人" prop="contactName">
            <el-input v-model="props.form.contactName" placeholder="请输入联系人" maxlength="50" />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item label="联系电话" prop="contactPhone">
            <el-input v-model="props.form.contactPhone" placeholder="请输入联系电话" maxlength="20" />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item label="域名" prop="domain">
            <el-input v-model="props.form.domain" placeholder="例如 acme.example.com" maxlength="255" />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item label="到期时间" prop="expireTime">
            <el-date-picker
              v-model="props.form.expireTime"
              type="datetime"
              placeholder="不选择表示长期有效"
              value-format="YYYY-MM-DD HH:mm:ss"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item label="状态" prop="status">
            <DictSelect v-model="props.form.status" type="sys_common_status" value-type="number" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注" prop="remark">
            <el-input v-model="props.form.remark" type="textarea" :rows="3" placeholder="请输入备注" maxlength="500" show-word-limit />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <template #footer>
      <el-button :disabled="props.submitting" @click="close">取消</el-button>
      <el-button type="primary" :loading="props.submitting" @click="submit">保存</el-button>
    </template>
  </el-dialog>
</template>
