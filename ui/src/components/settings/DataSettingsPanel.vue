<script setup lang="ts">
/**
 * 设置 → 数据与存储：数据目录、存储概览、自动刷新、设置备份与本地清理。
 *
 * 红线：本页**不写** memory.json / email_history.json（所有写数据仍然只走 MemoryStore）；
 * 这里只做「读现状 + 存界面偏好 + 备份/恢复设置本身」。
 */
import { computed, reactive, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import * as sysApi from '../../api/system'
import { STATUS_FAILED } from '../../ui/format'
import {
  DEFAULT_DATA_PREFS,
  REFRESH_OPTIONS,
  parseSettingsBackup,
  sameDataPrefs,
  type DataPrefs,
} from '../../ui/settings'
import { useNotice } from '../../ui/notice'
import { useAppStore } from '../../stores/app'
import { useUiSettingsStore } from '../../stores/settings'

const store = useAppStore()
const uiSettings = useUiSettingsStore()
const { notice, show } = useNotice()

const draft = reactive<DataPrefs>({ ...uiSettings.dataPrefs })
const dirty = computed(() => !sameDataPrefs(draft, uiSettings.dataPrefs))

const dataDir = computed(() => store.bootstrap?.dataDir || '')
const importText = ref('')

const records = computed(() => store.records)
const stats = computed(() => {
  const rows = records.value
  const labCount = rows.reduce((n, r) => n + (r.lab_records?.length || 0), 0)
  const failed = rows.filter((r) => r.status === STATUS_FAILED).length
  const projects = new Set(rows.map((r) => (r.project || '').trim()).filter(Boolean))
  return {
    total: rows.length,
    progress: store.panel.progress.length,
    done: store.panel.done.length,
    labCount,
    failed,
    projects: projects.size,
  }
})

function pickRefresh(minutes: number): void {
  draft.autoRefreshMinutes = minutes
}
function toggle(key: 'rememberUiState' | 'showDataDirInStatus'): void {
  draft[key] = !draft[key]
}
function saveSettings(): void {
  const changed = uiSettings.saveDataPrefs({ ...draft })
  show(changed ? '数据与存储设置已保存' : '当前设置已是最新，无需保存')
}
function applyReset(): void {
  Object.assign(draft, DEFAULT_DATA_PREFS)
  show('已恢复默认（不自动刷新 · 记住界面状态）')
}

async function openDataDir(): Promise<void> {
  if (!dataDir.value) {
    show('还没有拿到数据目录，稍候再试')
    return
  }
  try {
    await sysApi.openPath(dataDir.value)
  } catch (e) {
    show(String(e))
  }
}

/** 复制文本：优先 Clipboard API，失败时退回 textarea + execCommand（WebView 里两种都可能可用）。 */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // 继续尝试兜底方案
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}

async function copyPath(): Promise<void> {
  if (!dataDir.value) return
  const ok = await copyText(dataDir.value)
  show(ok ? '数据目录已复制到剪贴板' : '复制失败，请手动选中路径复制')
}

async function copyBackup(): Promise<void> {
  const text = JSON.stringify(uiSettings.makeBackup(), null, 2)
  const ok = await copyText(text)
  if (ok) {
    importText.value = text
    show(`设置备份已复制（${text.length} 字符），可粘到记事本或另一台机器`)
  } else {
    importText.value = text
    show('剪贴板不可用，已把备份填在下方输入框，可手动全选复制')
  }
}

function importBackup(): void {
  const parsed = parseSettingsBackup(importText.value)
  if (!parsed.ok) {
    show(parsed.error)
    return
  }
  const changed = uiSettings.applyBackup(parsed)
  Object.assign(draft, { ...uiSettings.dataPrefs })
  show(changed ? `已导入设置（${changed} 组发生变化）` : '导入的设置与当前一致，无需变更')
}

async function resetAllSettings(): Promise<void> {
  try {
    await ElMessageBox.confirm(
      '将把「记录卡片 / 界面与交互 / 数据与存储」全部恢复默认，并清掉本地界面缓存。\n\n不会动 memory.json 与任何记录数据。',
      '恢复默认设置',
      { confirmButtonText: '恢复默认', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  uiSettings.resetAll()
  Object.assign(draft, { ...uiSettings.dataPrefs })
  show('全部设置已恢复默认')
}

async function clearCache(): Promise<void> {
  try {
    await ElMessageBox.confirm(
      '将清空本机保存的界面偏好（字段开关、配色、折叠展开记忆等）。\n\n记录数据不受影响。',
      '清除本地界面缓存',
      { confirmButtonText: '清除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  uiSettings.clearLocalCache()
  Object.assign(draft, { ...uiSettings.dataPrefs })
  show('本地界面缓存已清除，已回到默认外观')
}
</script>

<template>
  <div class="set-stage">
    <div class="set-main">
      <div class="ab-banner">
        <span class="ico">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
            <ellipse cx="8" cy="3.6" rx="5" ry="2" />
            <path d="M3 3.6v4.4c0 1.1 2.2 2 5 2s5-.9 5-2V3.6M3 8v4.4c0 1.1 2.2 2 5 2s5-.9 5-2V8" />
          </svg>
        </span>
        <div class="ab-banner-copy">
          <div class="ab-banner-title">数据与存储</div>
          <div class="ab-banner-sub">
            数据始终留在本机 {{ dataDir ? '数据目录' : 'data/' }} 里，本页只调整读取节奏与界面偏好，不会修改记录文件。
          </div>
        </div>
        <span class="meta">{{ stats.total }} 条记录</span>
      </div>

      <section class="set-card" data-testid="settings-group-datadir">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2.2 5.2V4a1 1 0 0 1 1-1h2.6l1.2 1.4h5.8a1 1 0 0 1 1 1v6.8a1 1 0 0 1-1 1H3.2a1 1 0 0 1-1-1z" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">数据目录</div>
            <div class="sc-sub">memory.json / email_history.json / fail_img 都放在这里</div>
          </div>
          <button type="button" class="set-btn" data-testid="open-data-dir" @click="openDataDir">
            打开目录
          </button>
        </div>
        <div class="data-path">
          <code :title="dataDir">{{ dataDir || '（未就绪）' }}</code>
          <button type="button" class="set-btn ghost" data-testid="copy-data-dir" @click="copyPath">
            复制
          </button>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-stats">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2.6 13.4V9M6.4 13.4V5.6M10.2 13.4V7.6M14 13.4V3.4" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">存储概览</div>
            <div class="sc-sub">当前这份数据文件的规模，记录多了可以按项目导出归档</div>
          </div>
          <span class="sc-count">实时</span>
        </div>
        <div class="stat-grid">
          <div class="stat-tile">
            <div class="v">{{ stats.total }}</div>
            <div class="k">记录总数</div>
          </div>
          <div class="stat-tile">
            <div class="v">{{ stats.progress }}</div>
            <div class="k">进行中</div>
          </div>
          <div class="stat-tile">
            <div class="v">{{ stats.done }}</div>
            <div class="k">已完成</div>
          </div>
          <div class="stat-tile">
            <div class="v">{{ stats.labCount }}</div>
            <div class="k">送测项</div>
          </div>
          <div class="stat-tile danger">
            <div class="v">{{ stats.failed }}</div>
            <div class="k">失效记录</div>
          </div>
          <div class="stat-tile">
            <div class="v">{{ stats.projects }}</div>
            <div class="k">项目数</div>
          </div>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-refresh">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M13.4 8a5.4 5.4 0 1 1-1.6-3.8" />
              <path d="M13.6 2.4v2.8h-2.8" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">自动刷新</div>
            <div class="sc-sub">定期重读本地数据文件；只读不写，用于多窗口或多台机器同时改数据</div>
          </div>
          <span class="sc-count">{{ draft.autoRefreshMinutes ? draft.autoRefreshMinutes + ' 分钟' : '关闭' }}</span>
        </div>
        <div class="opt-grid cols-2">
          <button
            v-for="o in REFRESH_OPTIONS"
            :key="o.minutes"
            type="button"
            class="opt-card"
            :class="{ on: draft.autoRefreshMinutes === o.minutes }"
            :data-testid="'refresh-' + o.minutes"
            @click="pickRefresh(o.minutes)"
          >
            <span class="opt-top">
              <span class="opt-name">{{ o.label }}</span>
              <span class="opt-check"></span>
            </span>
            <span class="opt-desc">{{ o.desc }}</span>
          </button>
        </div>
        <div class="set-row">
          <div class="sr-text">
            <div class="sr-name">记住界面状态</div>
            <div class="sr-desc">折叠的分组、展开的明细、筛选条件与时间范围在重启后保留</div>
          </div>
          <button
            type="button"
            class="set-switch"
            :class="{ on: draft.rememberUiState }"
            role="switch"
            :aria-checked="draft.rememberUiState"
            aria-label="记住界面状态"
            data-testid="toggle-remember-ui"
            @click="toggle('rememberUiState')"
          ></button>
        </div>
        <div class="set-row">
          <div class="sr-text">
            <div class="sr-name">状态栏显示数据目录</div>
            <div class="sr-desc">底部状态栏左侧显示当前使用的数据目录名，切换数据盘时更容易确认</div>
          </div>
          <button
            type="button"
            class="set-switch"
            :class="{ on: draft.showDataDirInStatus }"
            role="switch"
            :aria-checked="draft.showDataDirInStatus"
            aria-label="状态栏显示数据目录"
            data-testid="toggle-show-datadir"
            @click="toggle('showDataDirInStatus')"
          ></button>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-backup">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 2.4v7.2M5 6.8l3 3 3-3" />
              <path d="M2.8 11.4v1.4a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1v-1.4" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">设置备份</div>
            <div class="sc-sub">只备份设置本身（字段开关 / 配色 / 交互习惯），换机器时粘贴即恢复</div>
          </div>
          <button type="button" class="set-btn" data-testid="backup-copy" @click="copyBackup">
            复制备份
          </button>
        </div>
        <div class="backup-area">
          <textarea
            v-model="importText"
            placeholder="粘贴备份 JSON 后点「导入备份」；留空则只导出。"
            rows="3"
            data-testid="backup-text"
          ></textarea>
          <div class="backup-actions">
            <button type="button" class="set-btn primary" data-testid="backup-import" @click="importBackup">
              导入备份
            </button>
            <button type="button" class="set-btn ghost" @click="importText = ''">清空</button>
            <span class="backup-hint">仅包含界面偏好，不含任何记录数据。</span>
          </div>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-maintenance">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 2.6l4.8 1.8v3.9c0 2.6-1.9 4.5-4.8 5.1-2.9-.6-4.8-2.5-4.8-5.1V4.4z" />
              <path d="M6.2 7.9l1.4 1.4 2.4-2.4" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">维护</div>
            <div class="sc-sub">只影响界面偏好；记录数据与失效图片不会被改动</div>
          </div>
        </div>
        <div class="set-row">
          <div class="sr-text">
            <div class="sr-name">全部恢复默认</div>
            <div class="sr-desc">卡片字段、配色、交互习惯一起回到出厂状态</div>
          </div>
          <button type="button" class="set-btn danger" data-testid="reset-all" @click="resetAllSettings">
            恢复默认
          </button>
        </div>
        <div class="set-row">
          <div class="sr-text">
            <div class="sr-name">清除本地界面缓存</div>
            <div class="sr-desc">清空 localStorage 里的 recorder.ui.* 记忆项，界面回到初始外观</div>
          </div>
          <button type="button" class="set-btn" data-testid="clear-cache" @click="clearCache">
            清除
          </button>
        </div>
      </section>
    </div>

    <div class="set-side">
      <aside class="ab-preview" aria-label="数据说明" data-testid="data-preview">
        <div class="bp-head">
          <div class="bp-title">数据文件说明</div>
        </div>
        <div class="kv-list">
          <div class="kv"><div class="k">数据目录</div><div class="v"><code>{{ dataDir || '—' }}</code></div></div>
          <div class="kv"><div class="k">memory.json</div><div class="v">记录、项目号记忆、自定义项目（与原版完全兼容）</div></div>
          <div class="kv"><div class="k">email_history.json</div><div class="v">送测邮件收件人 / 抄送历史</div></div>
          <div class="kv"><div class="k">fail_img/</div><div class="v">失效记录截图</div></div>
          <div class="kv"><div class="k">logs/</div><div class="v">运行日志；异常退出会写 crash.log</div></div>
        </div>
        <div class="bp-hint">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="8" cy="8" r="5.8" />
            <path d="M8 7.2v3.4M8 5.1v.1" />
          </svg>
          <span>自动刷新只重读数据文件；写入仍然由程序在每次操作后原子替换，读到损坏的 JSON 时会报错而不是覆盖。</span>
        </div>
        <div class="bp-note"><i></i><span>建议每月把整个数据目录复制一份做归档</span></div>
      </aside>

      <div class="ab-savebar">
        <div class="save-state" :class="{ dirty }" data-testid="data-save-state">
          <span class="dot"></span>
          <span>{{ dirty ? '有未保存的更改' : '所有更改已保存' }}</span>
        </div>
        <div class="save-actions">
          <button type="button" class="set-btn ghost" data-testid="data-reset" @click="applyReset">
            恢复默认
          </button>
          <button type="button" class="set-btn primary" data-testid="data-save" @click="saveSettings">
            保存设置
          </button>
        </div>
      </div>
    </div>

    <div v-if="notice" class="settings-toast">{{ notice }}</div>
  </div>
</template>
