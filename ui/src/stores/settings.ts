import { defineStore } from 'pinia'
import { reactive } from 'vue'
import {
  CARD_FIELDS_STORAGE_KEY,
  DATA_PREFS_STORAGE_KEY,
  DEFAULT_CARD_FIELDS,
  DEFAULT_DATA_PREFS,
  DEFAULT_UI_PREFS,
  UI_PREFS_STORAGE_KEY,
  buildSettingsBackup,
  normalizeCardFields,
  normalizeDataPrefs,
  normalizeUiPrefs,
  sameCardFields,
  sameDataPrefs,
  sameUiPrefs,
  themeAttrsOf,
  fontZoomVarsOf,
  fontVarsOf,
  type DataPrefs,
  type RecordCardFields,
  type SettingsBackup,
  type UiPrefs,
} from '../ui/settings'

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 本地存储不可用时保持内存生效，不影响本次使用
  }
}

/**
 * 界面偏好设置（仅本地 localStorage，不进入 memory.json）。
 * - cardFields：记录卡片显示字段，RecordRow 通过 props.fields 读取；
 * - uiPrefs：配色克制程度 / 强调色 / 动效 / 失效底色 / 启动行为 / 删除确认；
 * - dataPrefs：自动刷新 / 记住界面状态 / 状态栏数据目录。
 * uiPrefs 通过 <html> 的 data-* 属性驱动 base.css 的令牌切换，因此全窗口（含弹窗、独立窗口）一起生效。
 */
export const useUiSettingsStore = defineStore('uiSettings', () => {
  const cardFields = reactive<RecordCardFields>(
    normalizeCardFields(readJson(CARD_FIELDS_STORAGE_KEY)),
  )
  const uiPrefs = reactive<UiPrefs>(normalizeUiPrefs(readJson(UI_PREFS_STORAGE_KEY)))
  const dataPrefs = reactive<DataPrefs>(normalizeDataPrefs(readJson(DATA_PREFS_STORAGE_KEY)))

  /** 把当前界面偏好写到 <html> 上（base.css 用属性选择器切换令牌，pages.css 用变量做每页缩放）。 */
  function applyTheme(): void {
    if (typeof document === 'undefined') return
    const el = document.documentElement
    for (const [name, value] of Object.entries(themeAttrsOf(uiPrefs))) {
      el.setAttribute(name, value)
    }
    for (const [name, value] of Object.entries(fontZoomVarsOf(uiPrefs))) {
      el.style.setProperty(name, value)
    }
    for (const [name, value] of Object.entries(fontVarsOf(uiPrefs))) {
      el.style.setProperty(name, value)
    }
  }

  /** 保存一组完整字段；返回是否发生了实际变化。 */
  function saveCardFields(next: RecordCardFields): boolean {
    const normalized = normalizeCardFields(next)
    if (sameCardFields(cardFields, normalized)) return false
    Object.assign(cardFields, normalized)
    writeJson(CARD_FIELDS_STORAGE_KEY, normalized)
    return true
  }

  function saveUiPrefs(next: UiPrefs): boolean {
    const normalized = normalizeUiPrefs(next)
    if (sameUiPrefs(uiPrefs, normalized)) return false
    Object.assign(uiPrefs, normalized)
    writeJson(UI_PREFS_STORAGE_KEY, normalized)
    applyTheme()
    return true
  }

  function saveDataPrefs(next: DataPrefs): boolean {
    const normalized = normalizeDataPrefs(next)
    if (sameDataPrefs(dataPrefs, normalized)) return false
    Object.assign(dataPrefs, normalized)
    writeJson(DATA_PREFS_STORAGE_KEY, normalized)
    return true
  }

  /** 恢复全部字段显示（界面与交互只重置配色相关项，不动卡片字段）。 */
  function resetCardFields(): void {
    saveCardFields({ ...DEFAULT_CARD_FIELDS })
  }

  function resetUiPrefs(): void {
    saveUiPrefs({ ...DEFAULT_UI_PREFS })
  }

  function resetDataPrefs(): void {
    saveDataPrefs({ ...DEFAULT_DATA_PREFS })
  }

  /** 三项设置一起恢复默认（设置页「全部恢复默认」）。 */
  function resetAll(): void {
    resetCardFields()
    resetUiPrefs()
    resetDataPrefs()
  }

  /** 生成设置备份（剪贴板 / 手工保存都使用这份结构）。 */
  function makeBackup(): SettingsBackup {
    return buildSettingsBackup(
      cardFields,
      uiPrefs,
      dataPrefs,
      new Date().toISOString().replace('T', ' ').slice(0, 19),
    )
  }

  /** 用备份内容覆盖当前设置；返回实际变化的项数。 */
  function applyBackup(payload: {
    cardFields: RecordCardFields
    uiPrefs: UiPrefs
    dataPrefs: DataPrefs
  }): number {
    let changed = 0
    if (saveCardFields(payload.cardFields)) changed += 1
    if (saveUiPrefs(payload.uiPrefs)) changed += 1
    if (saveDataPrefs(payload.dataPrefs)) changed += 1
    return changed
  }

  /** 清空本应用的本地设置缓存（recorder.ui.*），随后按默认值运行。 */
  function clearLocalCache(): void {
    const keys = [CARD_FIELDS_STORAGE_KEY, UI_PREFS_STORAGE_KEY, DATA_PREFS_STORAGE_KEY]
    for (const key of keys) {
      try {
        localStorage.removeItem(key)
      } catch {
        // 忽略
      }
    }
    // 顺带清掉主界面的折叠 / 展开 / 筛选记忆
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('recorder.ui.')) localStorage.removeItem(key)
      }
    } catch {
      // 忽略
    }
    Object.assign(cardFields, { ...DEFAULT_CARD_FIELDS })
    Object.assign(uiPrefs, { ...DEFAULT_UI_PREFS })
    Object.assign(dataPrefs, { ...DEFAULT_DATA_PREFS })
    applyTheme()
  }

  applyTheme()

  return {
    cardFields,
    uiPrefs,
    dataPrefs,
    applyTheme,
    saveCardFields,
    saveUiPrefs,
    saveDataPrefs,
    resetCardFields,
    resetUiPrefs,
    resetDataPrefs,
    resetAll,
    makeBackup,
    applyBackup,
    clearLocalCache,
  }
})
