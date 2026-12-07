<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { computed, reactive, ref, shallowRef } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { registerAccount, type PasswordCaptchaProof, type RegistrationResult } from '@/api/common/auth'
import PasswordCaptcha from './PasswordCaptcha.vue'

const props = defineProps<{ tenantEnabled: boolean; captchaEnabled?: boolean }>()
const emit = defineEmits<{ registered: [result: RegistrationResult]; close: [] }>()
const formRef = ref<FormInstance>()
const saving = shallowRef(false)
const error = shallowRef('')
const captcha = shallowRef<PasswordCaptchaProof>()
const captchaField = ref<InstanceType<typeof PasswordCaptcha>>()
const form = reactive({ username: '', nickname: '', password: '', confirmation: '', email: '',
  tenantName: '', tenantCode: '', termsAccepted: false })
const rules = computed<FormRules>(() => ({
  username: [{ required: true, pattern: /^[A-Za-z0-9_.-]{3,50}$/, message: '请输入3到50位字母、数字或 _ . -', trigger: 'blur' }],
  nickname: [{ required: true, whitespace: true, message: '请输入昵称', trigger: 'blur' }],
  password: [{ required: true, min: 8, max: 64, message: '密码须为8到64位', trigger: 'blur' }],
  confirmation: [{ validator: (_rule, value, done) => done(value === form.password ? undefined : new Error('两次密码不一致')), trigger: 'blur' }],
  email: [{ type: 'email', message: '请输入有效邮箱', trigger: 'blur' }],
  tenantName: [{ required: props.tenantEnabled, message: '请输入企业名称', trigger: 'blur' }],
  tenantCode: [{ required: props.tenantEnabled, pattern: /^[A-Za-z0-9_-]{3,50}$/, message: '请输入3到50位字母、数字、下划线或短横线', trigger: 'blur' }],
  termsAccepted: [{ validator: (_rule, value, done) => done(value ? undefined : new Error('请先同意服务条款和隐私政策')), trigger: 'change' }],
}))

async function submit() {
  if (saving.value || (props.captchaEnabled && !captcha.value) || !(await validateForm(formRef.value))) return
  saving.value = true
  error.value = ''
  try {
    const result = await registerAccount({ username: form.username, nickname: form.nickname,
      password: form.password, email: form.email, termsAccepted: form.termsAccepted,
      ...(props.tenantEnabled ? { tenantName: form.tenantName, tenantCode: form.tenantCode } : {}),
      ...(props.captchaEnabled ? captcha.value : {}) })
    form.password = ''
    form.confirmation = ''
    ElMessage.success(result.data.pendingApproval ? '企业资料已提交，审核通过后可登录' : '账号已创建，请登录')
    emit('registered', result.data)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '注册失败，请稍后重试'
    void captchaField.value?.refresh()
  } finally {
    saving.value = false
  }
}

</script>

<template>
  <el-dialog :model-value="true" :title="tenantEnabled ? '创建企业账号' : '创建账号'"
    width="min(500px, 94vw)" :close-on-click-modal="false" :close-on-press-escape="!saving" :show-close="!saving" destroy-on-close @close="emit('close')">
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" :disabled="saving" @submit.prevent="submit">
      <template v-if="tenantEnabled">
        <el-form-item label="企业名称" prop="tenantName"><el-input v-model="form.tenantName" maxlength="100" autocomplete="organization" /></el-form-item>
        <el-form-item label="企业编码" prop="tenantCode"><el-input v-model="form.tenantCode" maxlength="50" /></el-form-item>
      </template>
      <el-form-item label="用户名" prop="username"><el-input v-model="form.username" autocomplete="username" maxlength="50" /></el-form-item>
      <el-form-item label="昵称" prop="nickname"><el-input v-model="form.nickname" maxlength="50" /></el-form-item>
      <el-form-item label="邮箱（选填）" prop="email"><el-input v-model="form.email" autocomplete="email" maxlength="100" /></el-form-item>
      <el-form-item label="密码" prop="password"><el-input v-model="form.password" type="password" autocomplete="new-password" show-password maxlength="64" /></el-form-item>
      <el-form-item label="确认密码" prop="confirmation"><el-input v-model="form.confirmation" type="password" autocomplete="new-password" show-password maxlength="64" /></el-form-item>
      <PasswordCaptcha v-if="captchaEnabled" ref="captchaField" v-model="captcha" purpose="REGISTER" :disabled="saving" />
      <el-form-item prop="termsAccepted"><el-checkbox v-model="form.termsAccepted">同意服务条款和隐私政策</el-checkbox></el-form-item>
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon class="registration-error" />
      <el-button type="primary" native-type="submit" :loading="saving" :disabled="captchaEnabled && !captcha" class="registration-submit">创建账号</el-button>
    </el-form>
  </el-dialog>
</template>

<style scoped>
.registration-submit { width: 100%; }
.registration-error { margin-bottom: 16px; }
</style>
