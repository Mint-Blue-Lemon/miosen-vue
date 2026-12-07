<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getApiDefinition, getApiRevisions, type ApiRevision } from '@/api/management/api'
import { API_CHANGE_LABELS, changeTone, parseChanges } from './apiChanges'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{ api: { id: number; description?: string; path: string; apiVersion?: string } | null }>()
const records = ref<ApiRevision[]>([])
const definition = ref<Record<string, unknown> | null>(null)
const menus = ref<{ id: number; name: string }[]>([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const error = ref('')
const tab = ref('history')
const version = ref('')
const versions = ref<{ apiVersion: string; removed: boolean }[]>([])
let sequence = 0
const definitionText = computed(() => JSON.stringify(definition.value, null, 2))

async function load() {
  const id = props.api?.id
  if (!open.value || !id) return
  const request = ++sequence
  loading.value = true
  error.value = ''
  if (definition.value?.apiVersion !== version.value) definition.value = null
  try {
    const [history, current] = await Promise.all([getApiRevisions(id, pageNum.value), getApiDefinition(id, version.value || undefined)])
    if (request !== sequence) return
    records.value = history.data.records
    total.value = history.data.total
    definition.value = current.data.definition
    menus.value = current.data.menus
    versions.value = current.data.versions || []
    version.value = String(current.data.definition?.apiVersion || '')
  } catch (cause) {
    if (request === sequence) {
      records.value = []
      error.value = cause instanceof Error ? cause.message : '修订记录加载失败'
    }
  } finally { if (request === sequence) loading.value = false }
}

watch(() => [open.value, props.api?.id], () => {
  ++sequence
  records.value = []
  menus.value = []
  definition.value = null
  total.value = 0
  pageNum.value = 1
  tab.value = 'history'
  version.value = ''
  versions.value = []
  void load()
})
</script>

<template>
  <el-drawer v-model="open" title="接口变更记录" size="min(850px, 96vw)" append-to-body>
    <div class="api-history" v-loading="loading">
      <div class="api-history-heading">
        <h3>{{ api?.description || api?.path }}</h3>
        <code>{{ api?.path }}</code>
      </div>
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon>
        <template #default><el-button link @click="load">重新加载</el-button></template>
      </el-alert>
      <el-tabs v-model="tab">
        <el-tab-pane label="修订记录" name="history">
          <el-empty v-if="!records.length && !loading && !error" description="尚未建立接口定义基线" />
          <section v-for="record in records" :key="record.id" class="api-revision">
            <div class="api-revision-title">
              <strong>修订 {{ record.revision }}</strong>
              <span v-if="record.apiVersion">版本 {{ record.apiVersion }}</span>
              <el-tag :type="changeTone(record.changeType)" size="small">{{ API_CHANGE_LABELS[record.changeType] || record.changeType }}</el-tag>
              <time>{{ record.createTime }}</time>
            </div>
            <p>{{ record.summary }}</p>
            <div class="api-release">发布 {{ record.releaseId || '未标记' }} · 批次 {{ record.generation || '开发模式' }}</div>
            <el-collapse v-if="parseChanges(record.diffJson).length">
              <el-collapse-item title="字段差异" :name="record.id">
                <div v-for="(change, index) in parseChanges(record.diffJson)" :key="index" class="api-field-change">
                  <code>{{ change.field }}</code>
                  <div class="api-field-values">
                    <div><span>变更前</span><pre>{{ change.before || '不存在' }}</pre></div>
                    <div><span>变更后</span><pre>{{ change.after || '不存在' }}</pre></div>
                  </div>
                </div>
              </el-collapse-item>
            </el-collapse>
          </section>
          <AppPagination v-if="total" v-model:current-page="pageNum" :page-size="10" :total="total" layout="total, prev, pager, next" @current-change="load" />
        </el-tab-pane>
        <el-tab-pane label="当前定义" name="definition">
          <el-select v-model="version" aria-label="运行定义版本" style="width: 200px; margin-bottom: 16px" :disabled="loading" @change="load">
            <el-option v-for="item in versions" :key="item.apiVersion" :value="item.apiVersion" :label="`${item.apiVersion}${item.removed ? '（已移除）' : ''}`" />
          </el-select>
          <h4>关联菜单</h4>
          <div class="api-linked-menus"><el-tag v-for="menu in menus" :key="menu.id" type="info">{{ menu.name }}（{{ menu.id }}）</el-tag><span v-if="!menus.length">暂无关联菜单</span></div>
          <pre class="api-definition">{{ definitionText }}</pre>
        </el-tab-pane>
      </el-tabs>
    </div>
  </el-drawer>
</template>

<style scoped>
.api-history { min-width: 0; min-height: 180px; }
.api-history-heading { display: grid; gap: 8px; overflow-wrap: anywhere; }
.api-history-heading h3 { margin: 0; font-size: 17px; }
.api-history-heading span, .api-release, .api-revision-title time { color: var(--el-text-color-secondary); font-size: 12px; }
.api-revision { padding: 18px 0; border-bottom: 1px solid var(--el-border-color-lighter); }
.api-revision-title { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.api-revision-title time { margin-left: auto; }
.api-revision p { margin: 10px 0; font-size: 14px; }
.api-field-change { padding: 12px 0; border-bottom: 1px solid var(--el-border-color-lighter); }
.api-field-change > code { display: block; overflow-wrap: anywhere; }
.api-field-values { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; margin-top: 8px; }
.api-field-values span { color: var(--el-text-color-secondary); font-size: 12px; }
.api-field-values pre, .api-definition { margin: 6px 0; padding: 10px; border-radius: 4px; background: var(--el-fill-color-light); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12px; }
.api-linked-menus { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
@media (max-width: 600px) { .api-field-values { grid-template-columns: minmax(0, 1fr); } }
</style>
