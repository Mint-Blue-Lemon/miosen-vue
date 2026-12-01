<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, type CSSProperties } from 'vue'
import type { SocialProviderItem } from '@/api/common/social'
import SocialProviderIcon from './SocialProviderIcon.vue'

const EXPAND_DELAY_MS = 3000

const props = defineProps<{
  provider: SocialProviderItem
  disabled?: boolean
}>()

const emit = defineEmits<{
  select: [providerType: string]
}>()

const expanded = shallowRef(false)
let expandTimer: ReturnType<typeof setTimeout> | undefined

const loginLabel = computed(() => `${props.provider.providerName}\u767b\u5f55`)
const buttonStyle = computed<CSSProperties>(() => {
  const nameLength = Array.from(props.provider.providerName || '').length
  const expandedWidth = Math.max(116, Math.min(196, 68 + nameLength * 14))
  return { '--provider-expanded-width': `${expandedWidth}px` }
})

function cancelExpandTimer() {
  if (expandTimer) clearTimeout(expandTimer)
  expandTimer = undefined
}

function scheduleExpand() {
  if (props.disabled || expanded.value) return
  cancelExpandTimer()
  expandTimer = setTimeout(() => {
    expanded.value = true
    expandTimer = undefined
  }, EXPAND_DELAY_MS)
}

function collapse() {
  cancelExpandTimer()
  expanded.value = false
}

function selectProvider() {
  if (!props.disabled) emit('select', props.provider.providerType)
}

onBeforeUnmount(cancelExpandTimer)
</script>

<template>
  <button
    type="button"
    class="social-login-button"
    :class="{ 'is-expanded': expanded }"
    :style="buttonStyle"
    :disabled="disabled"
    :aria-label="loginLabel"
    :title="expanded ? undefined : loginLabel"
    @mouseenter="scheduleExpand"
    @mouseleave="collapse"
    @focus="scheduleExpand"
    @blur="collapse"
    @click="selectProvider"
  >
    <SocialProviderIcon />
    <span class="social-login-button__label" aria-hidden="true">{{ loginLabel }}</span>
  </button>
</template>

<style scoped>
.social-login-button {
  width: 44px;
  min-width: 44px;
  max-width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  padding: 0 10px;
  overflow: hidden;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
  color: var(--el-text-color-primary);
  cursor: pointer;
  white-space: nowrap;
  transition:
    width 280ms ease,
    max-width 280ms ease,
    border-color 160ms ease,
    background-color 160ms ease,
    box-shadow 160ms ease;
}

.social-login-button:hover,
.social-login-button:focus-visible {
  border-color: var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
  box-shadow: 0 0 0 2px var(--el-color-primary-light-9);
}

.social-login-button:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.social-login-button.is-expanded {
  width: var(--provider-expanded-width);
  max-width: var(--provider-expanded-width);
}

.social-login-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.social-login-button__label {
  max-width: 0;
  margin-left: 0;
  overflow: hidden;
  opacity: 0;
  font-size: 14px;
  letter-spacing: 0;
  transform: translateX(-4px);
  transition:
    max-width 240ms ease,
    margin-left 240ms ease,
    opacity 160ms ease 80ms,
    transform 240ms ease;
}

.is-expanded .social-login-button__label {
  max-width: 140px;
  margin-left: 8px;
  opacity: 1;
  transform: translateX(0);
}

@media (prefers-reduced-motion: reduce) {
  .social-login-button,
  .social-login-button__label {
    transition-duration: 1ms;
  }
}
</style>
