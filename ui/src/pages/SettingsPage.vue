<script setup lang="ts">
/**
 * 设置页外壳：左侧分类导航 + 右侧分类面板（记录卡片 / 界面与交互 / 数据与存储 / 关于）。
 *
 * 每个分类自己管草稿、保存与实时预览（见 components/settings/*Panel.vue）；
 * 本文件只负责分类切换、页头文案与右侧计数胶囊，保持单一职责。
 */
import { computed, ref } from 'vue'
import {
  RECORD_CARD_FIELDS,
  countEnabledCardFields,
  uiToneSummary,
} from '../ui/settings'
import { APP_VERSION } from '../ui/appInfo'
import { useAppStore } from '../stores/app'
import { useUiSettingsStore } from '../stores/settings'
import CardSettingsPanel from '../components/settings/CardSettingsPanel.vue'
import UiSettingsPanel from '../components/settings/UiSettingsPanel.vue'
import DataSettingsPanel from '../components/settings/DataSettingsPanel.vue'
import AboutSettingsPanel from '../components/settings/AboutSettingsPanel.vue'

type SettingsTab = 'card' | 'ui' | 'data' | 'about'

const TABS: { key: SettingsTab; label: string; sub: string }[] = [
  { key: 'card', label: '记录卡片', sub: '选择记录卡片上展示哪些信息 · 修改后可在右侧实时预览' },
  { key: 'ui', label: '界面与交互', sub: '控制界面上用多少颜色、动效与常用交互习惯 · 可选即时预览' },
  { key: 'data', label: '数据与存储', sub: '数据目录、存储概览、自动刷新与设置备份' },
  { key: 'about', label: '关于', sub: '版本、数据文件与快捷键' },
]

const tab = ref<SettingsTab>('card')
const store = useAppStore()
const uiSettings = useUiSettingsStore()

const current = computed(() => TABS.find((t) => t.key === tab.value) || TABS[0])
const chip = computed(() => {
  if (tab.value === 'card') {
    return `已开启 ${countEnabledCardFields(uiSettings.cardFields)} / ${RECORD_CARD_FIELDS.length} 项`
  }
  if (tab.value === 'ui') return uiToneSummary(uiSettings.uiPrefs)
  if (tab.value === 'data') return `共 ${store.records.length} 条记录`
  return `v${APP_VERSION}`
})

function select(next: SettingsTab): void {
  tab.value = next
}
</script>

<template>
  <section
    class="page-pane settings-page"
    data-page="settings"
    :data-color-mode="uiSettings.uiPrefs.pageStyles.settings ?? undefined"
  >
    <div class="page-head">
      <h1 class="page-title">设置</h1>
      <span class="page-sub">{{ current.sub }}</span>
      <span class="sp"></span>
      <span class="count-chip" data-testid="settings-count">{{ chip }}</span>
    </div>

    <div class="set-scroll">
      <div class="set-layout">
        <aside class="ab-nav" aria-label="设置分类">
          <div class="ab-nav-cap">设置分类</div>
          <button
            v-for="t in TABS"
            :key="t.key"
            type="button"
            class="ab-nav-item"
            :class="{ on: tab === t.key }"
            :data-testid="'settings-nav-' + t.key"
            :aria-current="tab === t.key ? 'page' : undefined"
            @click="select(t.key)"
          >
            <span class="ico">
              <svg v-if="t.key === 'card'" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2.5" y="3" width="11" height="10.5" rx="1.8" />
                <path d="M2.5 6.6h11M5.5 8.7h5M5.5 11h3.2" />
              </svg>
              <svg v-else-if="t.key === 'ui'" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="2.5" width="12" height="11" rx="2" />
                <path d="M6 2.5v11" />
              </svg>
              <svg v-else-if="t.key === 'data'" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
                <ellipse cx="8" cy="3.6" rx="5" ry="2" />
                <path d="M3 3.6v4.4c0 1.1 2.2 2 5 2s5-.9 5-2V3.6M3 8v4.4c0 1.1 2.2 2 5 2s5-.9 5-2V8" />
              </svg>
              <svg v-else width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="8" cy="8" r="5.8" />
                <path d="M8 7.2v3.4M8 5.1v.1" />
              </svg>
            </span>
            <span>{{ t.label }}</span>
            <span v-if="t.key === 'card'" class="nav-badge">
              {{ countEnabledCardFields(uiSettings.cardFields) }}/{{ RECORD_CARD_FIELDS.length }}
            </span>
          </button>
          <div class="ab-nav-tip">
            <b>先选分类</b>
            三个分类各自独立保存：记录卡片管显示字段，界面与交互管配色与动效，数据与存储管数据目录与刷新节奏。
          </div>
        </aside>

        <CardSettingsPanel v-if="tab === 'card'" />
        <UiSettingsPanel v-else-if="tab === 'ui'" />
        <DataSettingsPanel v-else-if="tab === 'data'" />
        <AboutSettingsPanel v-else />
      </div>
    </div>
  </section>
</template>
