<script setup lang="ts">
import { onUnmounted, shallowRef, watch } from 'vue'

const props = withDefaults(defineProps<{
  active?: boolean
  delay?: number
}>(), {
  active: false,
  delay: 180,
})

const visible = shallowRef(false)
let showTimer: ReturnType<typeof setTimeout> | null = null

function clearShowTimer() {
  if (!showTimer) return
  clearTimeout(showTimer)
  showTimer = null
}

watch(
  () => props.active,
  (active) => {
    clearShowTimer()
    if (!active) {
      visible.value = false
      return
    }
    showTimer = setTimeout(() => {
      visible.value = true
      showTimer = null
    }, props.delay)
  },
  { immediate: true },
)

onUnmounted(clearShowTimer)
</script>

<template>
  <Transition name="activity-fade">
    <div
      v-if="visible"
      class="global-activity"
      role="progressbar"
      aria-label="页面正在更新"
    >
      <span class="global-activity__indicator" />
    </div>
  </Transition>
</template>

<style scoped>
.global-activity {
  position: fixed;
  z-index: 5000;
  top: 0;
  right: 0;
  left: 0;
  height: 3px;
  overflow: hidden;
  pointer-events: none;
  background: var(--el-color-primary-light-8);
}

.global-activity__indicator {
  display: block;
  width: 38%;
  height: 100%;
  background: var(--el-color-primary);
  transform: translateX(-110%);
  animation: activity-slide 1.05s var(--motion-ease) infinite;
}

.activity-fade-enter-active,
.activity-fade-leave-active {
  transition: opacity var(--motion-fast) var(--motion-ease);
}

.activity-fade-enter-from,
.activity-fade-leave-to {
  opacity: 0;
}

@keyframes activity-slide {
  to { transform: translateX(360%); }
}

@media (prefers-reduced-motion: reduce) {
  .global-activity__indicator {
    width: 100%;
    transform: none;
    animation: none;
  }
}
</style>
