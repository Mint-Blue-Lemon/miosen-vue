<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { getPasswordCaptcha, type PasswordCaptchaProof, type PasswordCaptchaPurpose } from '@/api/common/auth'

const props = defineProps<{ purpose: PasswordCaptchaPurpose; disabled?: boolean }>()
const proof = defineModel<PasswordCaptchaProof | undefined>()
const id = shallowRef('')
const image = shallowRef('')
const code = shallowRef('')
const loading = shallowRef(false)
const error = shallowRef('')

async function refresh() {
  if (loading.value) return
  loading.value = true
  proof.value = undefined
  id.value = ''
  code.value = ''
  image.value = ''
  error.value = ''
  try {
    const { data } = await getPasswordCaptcha(props.purpose)
    id.value = data.id
    image.value = data.image
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '图形验证码加载失败'
  } finally {
    loading.value = false
  }
}

function update(value: string) {
  code.value = value.trim().toUpperCase()
  proof.value = id.value && /^[A-Z0-9]{5}$/.test(code.value)
    ? { captchaId: id.value, captchaCode: code.value }
    : undefined
}

onMounted(refresh)
defineExpose({ refresh })
</script>

<template>
  <el-form-item>
    <div class="captcha-row">
      <el-input :model-value="code" :disabled="disabled || !id" aria-label="图形验证码"
        placeholder="图形验证码" maxlength="5" autocomplete="off" @update:model-value="update" />
      <el-button class="captcha-image" native-type="button" aria-label="刷新图形验证码"
        title="刷新图形验证码" :loading="loading" :disabled="disabled" @click="refresh">
        <img v-if="image" :src="image" width="136" height="40" alt="图形验证码" />
        <el-icon v-else-if="!loading"><Refresh /></el-icon>
      </el-button>
    </div>
    <span v-if="error" class="captcha-error" role="status">{{ error }}</span>
  </el-form-item>
</template>

<style scoped>
.captcha-row { display: grid; grid-template-columns: minmax(0, 1fr) 112px; gap: 8px; width: 100%; }
.captcha-image { padding: 0; height: 34px; }
.captcha-image img { display: block; width: 110px; height: auto; }
.captcha-error { color: var(--el-color-danger); line-height: 1.4; margin-top: 4px; }
</style>
