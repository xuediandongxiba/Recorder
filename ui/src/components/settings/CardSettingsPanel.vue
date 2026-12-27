<script setup lang="ts">
/**
 * 设置 → 记录卡片：选择卡片上要显示的字段。
 *
 * - draft 为草稿，点开关只改草稿，右侧预览即时反映（包括未保存的更改）；
 * - 「保存设置」写入 Pinia uiSettings（localStorage），主界面 / 全部记录统计的 RecordRow 立即生效；
 * - 预览直接复用 RecordRow 组件与真实记录数据，保证预览与真实卡片样式完全一致。
 */
import { computed, reactive, ref } from 'vue'
import type { RecordItem } from '../../api/types'
import { STATUS_FAILED } from '../../ui/format'
import {
  CARD_FIELD_GROUPS,
  COMPACT_CARD_FIELDS,
  DEFAULT_CARD_FIELDS,
  RECORD_CARD_FIELDS,
  countEnabledCardFields,
  sameCardFields,
  type RecordCardField,
  type RecordCardFields,
} from '../../ui/settings'
import { useNotice } from '../../ui/notice'
import { useAppStore } from '../../stores/app'
import { useUiSettingsStore } from '../../stores/settings'
import RecordRow from '../RecordRow.vue'

type PreviewType = 'progress' | 'done' | 'failed'

const PREVIEW_TYPES: { key: PreviewType; label: string }[] = [
  { key: 'progress', label: '进行中' },
  { key: 'done', label: '已完成' },
  { key: 'failed', label: '失效' },
]

const store = useAppStore()
const uiSettings = useUiSettingsStore()
const { notice, show } = useNotice()

/** 草稿：初始值与已保存值一致；保存成功后随 store 更新，dirty 自动变 false。 */
const draft = reactive<RecordCardFields>({ ...uiSettings.cardFields })
const dirty = computed(() => !sameCardFields(draft, uiSettings.cardFields))
const enabledCount = computed(() => countEnabledCardFields(draft))

const previewType = ref<PreviewType>('progress')
const previewExpanded = ref(false)
const week = computed(() => store.bootstrap?.week || ['日', '一', '二', '三', '四', '五', '六'])

function previewRecordOf(type: PreviewType): RecordItem | null {
  const p = store.panel
  const all = store.records
  if (type === 'progress') return p.progress[0] || all[0] || null
  if (type === 'failed') {
    return p.done.find((r) => r.status === STATUS_FAILED) || all.find((r) => r.status === STATUS_FAILED) || null
  }
  return p.done.find((r) => r.status !== STATUS_FAILED) || p.done[0] || all[0] || null
}
const previewRecord = computed(() => previewRecordOf(previewType.value))
const previewDone = computed(() => previewType.value !== 'progress')
const previewTypeLabel = computed(
  () => PREVIEW_TYPES.find((t) => t.key === previewType.value)?.label || '',
)

function setPreviewType(type: PreviewType): void {
  if (previewType.value === type) return
  previewType.value = type
  previewExpanded.value = false
}

function toggleField(key: RecordCardField): void {
  draft[key] = !draft[key]
}
function applyCompact(): void {
  Object.assign(draft, COMPACT_CARD_FIELDS)
  show('已应用「精简模式」，可继续微调字段后保存')
}
function applyReset(): void {
  Object.assign(draft, DEFAULT_CARD_FIELDS)
  show('已恢复默认（全部字段显示），保存后生效')
}
function saveSettings(): void {
  const changed = uiSettings.saveCardFields(draft)
  show(changed ? '设置已保存，记录卡片将按新配置显示' : '当前设置已是最新，无需保存')
}
</script>

<template>
  <div class="set-stage">
    <div class="set-main">
      <div class="ab-banner">
        <span class="ico">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2.5" y="3" width="11" height="10.5" rx="1.8" />
            <path d="M2.5 6.6h11M5.5 8.7h5M5.5 11h3.2" />
          </svg>
        </span>
        <div class="ab-banner-copy">
          <div class="ab-banner-title">记录卡片显示</div>
          <div class="ab-banner-sub">选择记录卡片上需要展示的信息，隐藏不常用的字段可以让列表更清爽。</div>
        </div>
        <span class="meta">{{ enabledCount }}/{{ RECORD_CARD_FIELDS.length }} 开启</span>
        <div class="banner-actions">
          <button type="button" class="set-btn" data-testid="settings-compact" @click="applyCompact">
            精简模式
          </button>
          <button type="button" class="set-btn ghost" data-testid="settings-reset" @click="applyReset">
            恢复默认
          </button>
        </div>
      </div>

      <section
        v-for="g in CARD_FIELD_GROUPS"
        :key="g.id"
        class="set-card"
        :data-testid="'settings-group-' + g.id"
      >
        <div class="sc-head">
          <span class="sc-ico">
            <svg v-if="g.id === 'base'" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2.2" y="3" width="11.6" height="10.2" rx="1.8" />
              <path d="M2.2 6.4h11.6M5.2 1.8v2.4M10.8 1.8v2.4" />
            </svg>
            <svg v-else-if="g.id === 'ident'" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2.5 4.3h11M2.5 8h11M2.5 11.7h7" />
            </svg>
            <svg v-else-if="g.id === 'lab'" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 2.2h4M6.8 2.2v4.1L3 12.3a1 1 0 0 0 .9 1.5h8.2a1 1 0 0 0 .9-1.5L9.2 6.3V2.2" />
              <path d="M4.9 10h6.2" />
            </svg>
            <svg v-else width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2.5" y="2.2" width="11" height="11.6" rx="1.8" />
              <path d="M5.2 6h5.6M5.2 8.6h5.6M5.2 11.2h3.4" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">{{ g.title }}</div>
            <div class="sc-sub">{{ g.sub }}</div>
          </div>
          <span class="sc-count">
            {{ g.fields.filter((x) => draft[x.key]).length }}/{{ g.fields.length }}
          </span>
        </div>
        <div v-for="field in g.fields" :key="field.key" class="set-row">
          <div class="sr-text">
            <div class="sr-name">{{ field.name }}</div>
            <div class="sr-desc">{{ field.desc }}</div>
          </div>
          <button
            type="button"
            class="set-switch"
            :class="{ on: draft[field.key] }"
            role="switch"
            :aria-checked="draft[field.key]"
            :aria-label="field.name"
            :title="draft[field.key] ? '点击隐藏' : '点击显示'"
            :data-testid="'field-toggle-' + field.key"
            @click="toggleField(field.key)"
          ></button>
        </div>
      </section>
    </div>

    <div class="set-side">
      <aside class="ab-preview" aria-label="实时预览" data-testid="card-preview">
        <div class="bp-head">
          <div class="bp-title">实时预览 <span class="bp-live">LIVE</span></div>
          <div class="set-seg">
            <button
              v-for="t in PREVIEW_TYPES"
              :key="t.key"
              type="button"
              :class="{ on: previewType === t.key }"
              :data-testid="'preview-type-' + t.key"
              @click="setPreviewType(t.key)"
            >
              {{ t.label }}
            </button>
          </div>
        </div>
        <div class="bp-stage">
          <div v-if="previewRecord" class="group-shell">
            <RecordRow
              :key="previewRecord.id + ':' + previewType"
              :record="previewRecord"
              :done="previewDone"
              :expanded="previewExpanded"
              :calendar-open="false"
              :week="week"
              :fields="draft"
              @toggle-detail="previewExpanded = !previewExpanded"
            />
          </div>
          <div v-else class="preview-empty">暂无「{{ previewTypeLabel }}」记录可预览</div>
        </div>
        <div class="bp-expand-row">
          <label>
            <input v-model="previewExpanded" type="checkbox" data-testid="preview-expand" />
            预览展开送测明细
          </label>
          <span class="mini-count">字段 {{ enabledCount }}/{{ RECORD_CARD_FIELDS.length }}</span>
        </div>
        <div class="bp-hint">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="8" cy="8" r="5.8" />
            <path d="M8 7.2v3.4M8 5.1v.1" />
          </svg>
          <span>标题「测试名称」始终显示；失效原因仅在失效记录上出现。预览卡片上的「明细」按钮也可以点击展开。</span>
        </div>
        <div class="bp-note"><i></i><span>预览会即时反映当前开关（包括未保存的更改）</span></div>
      </aside>

      <div class="ab-savebar">
        <div class="save-state" :class="{ dirty }" data-testid="settings-save-state">
          <span class="dot"></span>
          <span>{{ dirty ? '有未保存的更改 · 预览已实时生效' : '所有更改已保存' }}</span>
        </div>
        <div class="save-actions">
          <button type="button" class="set-btn ghost" data-testid="settings-reset-bottom" @click="applyReset">
            恢复默认
          </button>
          <button type="button" class="set-btn primary" data-testid="settings-save" @click="saveSettings">
            保存设置
          </button>
        </div>
      </div>
    </div>

    <div v-if="notice" class="settings-toast" data-testid="settings-toast">{{ notice }}</div>
  </div>
</template>
