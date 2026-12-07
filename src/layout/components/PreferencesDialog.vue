<template>
  <el-drawer v-model="visible" title="偏好设置" size="min(448px, 100vw)" direction="rtl">
    <el-tabs v-model="activeTab" class="pref-tabs">
      <!-- 外观 -->
      <el-tab-pane label="外观" name="appearance">
        <div class="pref-section">
          <div class="pref-label">主题模式</div>
          <div class="theme-options">
            <button
              v-for="item in themeOptions"
              :key="item.value"
              type="button"
              class="theme-option"
              :class="{ active: appStore.theme === item.value }"
              :aria-pressed="appStore.theme === item.value"
              @click="appStore.setTheme(item.value)"
            >
              <div class="theme-preview" :class="item.value">
                <div class="tp-sidebar"></div>
                <div class="tp-content">
                  <div class="tp-header"></div>
                  <div class="tp-body"></div>
                </div>
              </div>
              <span class="theme-name">{{ item.label }}</span>
            </button>
          </div>
        </div>

        <PaletteSettings
          class="pref-section"
          :palette-id="appStore.paletteId"
          :custom-palette="appStore.customPalette"
          :is-dark="appStore.isDark"
          @select="appStore.setPalette"
          @change-color="appStore.setCustomColor"
          @reset="appStore.resetPalette"
        />

        <div class="pref-section">
          <div class="pref-label">字体大小</div>
          <el-radio-group v-model="appStore.fontSize" size="small" aria-label="字体大小">
            <el-radio-button value="small">小</el-radio-button>
            <el-radio-button value="medium">中</el-radio-button>
            <el-radio-button value="large">大</el-radio-button>
          </el-radio-group>
        </div>

        <div class="pref-section">
          <div class="pref-label">界面密度</div>
          <el-segmented
            v-model="appStore.density"
            :options="[{ label: '舒适', value: 'comfortable' }, { label: '紧凑', value: 'compact' }]"
            aria-label="界面密度"
          />
        </div>

        <div class="pref-section">
          <div class="pref-label">圆角大小</div>
          <div class="radius-control">
            <el-slider v-model="appStore.borderRadius" :min="0" :max="8" :step="2" show-stops aria-label="圆角大小" />
          </div>
        </div>
      </el-tab-pane>

      <!-- 布局 -->
      <el-tab-pane label="布局" name="layout">
        <div class="pref-item">
          <span class="pref-item__label">侧边栏折叠</span>
          <el-switch v-model="appStore.sidebarCollapsed" aria-label="侧边栏折叠" />
        </div>
        <div class="pref-item">
          <span class="pref-item__label">显示标签栏</span>
          <el-switch v-model="appStore.showTagsView" aria-label="显示标签栏" />
        </div>
        <div class="pref-item">
          <span class="pref-item__label">显示面包屑</span>
          <el-switch v-model="appStore.showBreadcrumb" aria-label="显示面包屑" />
        </div>
        <div class="pref-item">
          <span class="pref-item__label">侧边栏 Logo</span>
          <el-switch v-model="appStore.showLogo" aria-label="侧边栏 Logo" />
        </div>
        <div class="pref-item">
          <span class="pref-item__label">内容区域全宽</span>
          <el-switch v-model="appStore.contentFullWidth" aria-label="内容区域全宽" />
        </div>
      </el-tab-pane>

      <!-- 通用 -->
      <el-tab-pane label="通用" name="general">
        <div class="pref-item">
          <span class="pref-item__label">页面动画</span>
          <el-switch v-model="appStore.enableAnimation" aria-label="页面动画" />
        </div>
        <div class="pref-item">
          <span class="pref-item__label">动画效果</span>
          <el-select v-model="appStore.animationType" :disabled="!appStore.enableAnimation" style="width: 140px" aria-label="动画效果">
            <el-option label="淡入淡出" value="fade" />
            <el-option label="滑动" value="slide" />
            <el-option label="缩放" value="zoom" />
          </el-select>
        </div>
        <div class="pref-item">
          <span class="pref-item__label">水印</span>
          <el-switch v-model="appStore.showWatermark" aria-label="水印" />
        </div>
        <div class="pref-item">
          <span class="pref-item__label">页脚</span>
          <el-switch v-model="appStore.showFooter" aria-label="页脚" />
        </div>
        <div class="pref-item">
          <span class="pref-item__label">回车确认</span>
          <el-switch v-model="appStore.enterToConfirm" aria-label="回车确认" />
        </div>
        <el-divider />
        <el-button size="small" @click="handleReset">恢复默认设置</el-button>
      </el-tab-pane>
    </el-tabs>
  </el-drawer>
</template>

<script setup lang="ts">
import { shallowRef } from 'vue'
import { useAppStore } from '@/stores'
import { ElMessage } from 'element-plus'
import PaletteSettings from './PaletteSettings.vue'

const appStore = useAppStore()
const visible = defineModel<boolean>({ default: false })
const activeTab = shallowRef('appearance')

const themeOptions: Array<{ label: string; value: 'light' | 'dark' | 'auto' }> = [
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
  { label: '跟随系统', value: 'auto' },
]

function handleReset() {
  appStore.resetPreferences()
  ElMessage.success('已恢复默认设置')
}
</script>

<style scoped>
.pref-tabs :deep(.el-tabs__header) {
  margin-bottom: 16px;
}

.pref-section {
  margin-bottom: 20px;
}

.pref-label {
  font-size: var(--font-sm);
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 10px;
}

.radius-control {
  padding-inline: 18px;
}

/* 主题选项 */
.theme-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.theme-option {
  min-width: 0;
  padding: 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  color: inherit;
  background: transparent;
  cursor: pointer;
  text-align: center;
  transition: border-color var(--motion-fast) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease);
}

.theme-option:hover {
  background: var(--el-fill-color-light);
}

.theme-option:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.theme-option.active {
  border-color: var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
}

.theme-option.active .theme-preview {
  border-color: var(--el-color-primary);
}

.theme-preview {
  width: 100%;
  max-width: 76px;
  height: 48px;
  border-radius: 6px;
  border: 2px solid var(--border-color);
  overflow: hidden;
  display: flex;
  transition: border-color 0.2s;
  margin: 0 auto 6px;
}

.theme-preview.light {
  background: var(--theme-light-canvas);
}
.theme-preview.light .tp-sidebar {
  width: 20px;
  background: var(--theme-light-sidebar);
  border-right: 1px solid var(--theme-light-border);
}
.theme-preview.light .tp-header {
  height: 10px;
  background: var(--theme-light-surface);
  border-bottom: 1px solid var(--theme-light-border);
}
.theme-preview.light .tp-body {
  flex: 1;
  background: var(--theme-light-muted);
}

.theme-preview.dark {
  background: var(--theme-dark-canvas);
}
.theme-preview.dark .tp-sidebar {
  width: 20px;
  background: var(--theme-dark-sidebar);
  border-right: 1px solid var(--theme-dark-border);
}
.theme-preview.dark .tp-header {
  height: 10px;
  background: var(--theme-dark-surface);
  border-bottom: 1px solid var(--theme-dark-border);
}
.theme-preview.dark .tp-body {
  flex: 1;
  background: var(--theme-dark-canvas);
}

.theme-preview.auto {
  background: linear-gradient(135deg, var(--theme-light-canvas) 50%, var(--theme-dark-canvas) 50%);
}
.theme-preview.auto .tp-sidebar {
  width: 20px;
  background: linear-gradient(180deg, var(--theme-light-sidebar) 50%, var(--theme-dark-sidebar) 50%);
}
.theme-preview.auto .tp-header { display: none; }
.theme-preview.auto .tp-body { display: none; }

.tp-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.theme-name {
  font-size: var(--font-sm);
  color: var(--text-secondary);
}

/* 偏好设置项 */
.pref-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--border-light);
}

.pref-item:last-child {
  border-bottom: none;
}

.pref-item__label {
  font-size: var(--font-sm);
  color: var(--text-primary);
}

@media (max-width: 420px) {
  .theme-options {
    gap: 6px;
  }

  .theme-option {
    padding: 4px;
  }
}
</style>
