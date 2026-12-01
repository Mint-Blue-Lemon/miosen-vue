<template>
  <div class="password-container">
    <el-card shadow="never" style="max-width: 500px">
      <template #header>
        <span>修改密码</span>
      </template>

      <el-alert v-if="saveError" :title="saveError" type="error" show-icon :closable="false" class="save-error" />
      <el-form @submit.prevent
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        :disabled="saving"
      >
        <el-form-item label="旧密码" prop="oldPassword">
          <el-input
            v-model="form.oldPassword"
            type="password"
            placeholder="请输入旧密码"
            show-password
            autocomplete="current-password"
          />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input
            v-model="form.newPassword"
            type="password"
            placeholder="请输入新密码"
            show-password
            autocomplete="new-password"
          />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input
            v-model="form.confirmPassword"
            type="password"
            placeholder="请再次输入新密码"
            show-password
            autocomplete="new-password"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="saving" @click="handleSave">
            确认修改
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { updatePassword } from '@/api/management/user'
import { clearAuth } from '@/utils/auth'

const router = useRouter()
const formRef = ref<FormInstance>()
const saving = ref(false)
const saveError = ref('')

const form = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const validateConfirmPassword = (_rule: any, value: string, callback: any) => {
  if (value !== form.newPassword) {
    callback(new Error('两次输入的密码不一致'))
  } else {
    callback()
  }
}

const rules: FormRules = {
  oldPassword: [
    { required: true, message: '请输入旧密码', trigger: 'blur' },
  ],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '密码长度不能少于6位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' },
  ],
}

async function handleSave() {
  if (saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    const valid = await validateForm(formRef.value)
    if (!valid) return
    await updatePassword({
      oldPassword: form.oldPassword,
      newPassword: form.newPassword,
    })
    ElMessage.success('密码修改成功，请重新登录')
    clearAuth()
    form.oldPassword = ''
    form.newPassword = ''
    form.confirmPassword = ''
    router.push('/login')
  } catch (error: unknown) {
    saveError.value = error instanceof Error ? error.message : '密码修改失败，请重试'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.password-container {
  padding: 20px;
}
.save-error { margin-bottom: 16px; }
</style>
