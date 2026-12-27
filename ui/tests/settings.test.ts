import { describe, expect, it } from 'vitest'
import {
  ACCENTS,
  COLOR_MODES,
  DEFAULT_CARD_FIELDS,
  DEFAULT_DATA_PREFS,
  DEFAULT_UI_PREFS,
  buildSettingsBackup,
  countEnabledCardFields,
  normalizeCardFields,
  normalizeDataPrefs,
  normalizeUiPrefs,
  parseSettingsBackup,
  sameDataPrefs,
  sameUiPrefs,
  themeAttrsOf,
  uiToneSummary,
} from '../src/ui/settings'

describe('记录卡片字段', () => {
  it('默认全部开启，共 12 项', () => {
    expect(countEnabledCardFields(DEFAULT_CARD_FIELDS)).toBe(12)
  })

  it('非法输入回退默认且忽略未知键', () => {
    const f = normalizeCardFields({ date: false, nope: 1 })
    expect(f.date).toBe(false)
    expect(f.partNo).toBe(true)
    expect(Object.keys(f)).toHaveLength(12)
  })
})

describe('界面与交互偏好', () => {
  it('默认是低饱和 + 靛蓝 + 左侧色条 + 保留动效 + 删除确认', () => {
    expect(DEFAULT_UI_PREFS.colorMode).toBe('calm')
    expect(DEFAULT_UI_PREFS.accent).toBe('blue')
    expect(DEFAULT_UI_PREFS.failedRow).toBe('edge')
    expect(DEFAULT_UI_PREFS.motion).toBe(true)
    expect(DEFAULT_UI_PREFS.confirmDelete).toBe(true)
    expect(DEFAULT_UI_PREFS.sidebarMini).toBe(false)
  })

  it('归一化：非法枚举回退默认，布尔值按原值', () => {
    const p = normalizeUiPrefs({
      colorMode: 'rainbow',
      accent: 'forest',
      failedRow: 'tint',
      motion: false,
      confirmDelete: 'yes',
    })
    expect(p.colorMode).toBe('calm')
    expect(p.accent).toBe('forest')
    expect(p.failedRow).toBe('tint')
    expect(p.motion).toBe(false)
    expect(p.confirmDelete).toBe(true)
  })

  it('空值/数组/字符串都回退到默认', () => {
    for (const raw of [null, undefined, [], 'calm', 0]) {
      expect(normalizeUiPrefs(raw)).toEqual(DEFAULT_UI_PREFS)
    }
  })

  it('所有选项 key 都在枚举内', () => {
    expect(COLOR_MODES).toEqual(['calm', 'standard', 'mono'])
    expect(ACCENTS).toEqual(['blue', 'ink', 'forest', 'clay'])
  })

  it('themeAttrsOf 生成 base.css 需要的 data-* 属性', () => {
    const attrs = themeAttrsOf({ ...DEFAULT_UI_PREFS, colorMode: 'mono', accent: 'clay', motion: false })
    expect(attrs).toEqual({
      'data-color-mode': 'mono',
      'data-accent': 'clay',
      'data-motion': 'off',
      'data-failed-row': 'edge',
    })
  })

  it('sameUiPrefs 能识别差异', () => {
    expect(sameUiPrefs(DEFAULT_UI_PREFS, { ...DEFAULT_UI_PREFS })).toBe(true)
    expect(sameUiPrefs(DEFAULT_UI_PREFS, { ...DEFAULT_UI_PREFS, accent: 'ink' })).toBe(false)
    expect(sameUiPrefs(DEFAULT_UI_PREFS, { ...DEFAULT_UI_PREFS, motion: false })).toBe(false)
  })

  it('uiToneSummary 汇总当前组合', () => {
    const text = uiToneSummary({ ...DEFAULT_UI_PREFS, accent: 'forest' })
    expect(text).toContain('低饱和')
    expect(text).toContain('墨绿')
    expect(text).toContain('左侧色条')
  })
})

describe('数据与存储偏好', () => {
  it('只接受选项表里的刷新间隔', () => {
    expect(normalizeDataPrefs({ autoRefreshMinutes: 5 }).autoRefreshMinutes).toBe(5)
    expect(normalizeDataPrefs({ autoRefreshMinutes: 7 }).autoRefreshMinutes).toBe(0)
    expect(normalizeDataPrefs({ autoRefreshMinutes: '5' }).autoRefreshMinutes).toBe(0)
  })

  it('布尔项按原值，缺失回退默认', () => {
    const p = normalizeDataPrefs({ rememberUiState: false, showDataDirInStatus: false })
    expect(p.rememberUiState).toBe(false)
    expect(p.showDataDirInStatus).toBe(false)
    expect(p.autoRefreshMinutes).toBe(DEFAULT_DATA_PREFS.autoRefreshMinutes)
  })

  it('sameDataPrefs 比较三项', () => {
    expect(sameDataPrefs(DEFAULT_DATA_PREFS, { ...DEFAULT_DATA_PREFS })).toBe(true)
    expect(sameDataPrefs(DEFAULT_DATA_PREFS, { ...DEFAULT_DATA_PREFS, rememberUiState: false })).toBe(false)
  })
})

describe('设置备份', () => {
  const backup = buildSettingsBackup(
    { ...DEFAULT_CARD_FIELDS, report: false },
    { ...DEFAULT_UI_PREFS, colorMode: 'standard', accent: 'ink' },
    { ...DEFAULT_DATA_PREFS, autoRefreshMinutes: 15 },
    '2026-12-27 10:00:00',
  )

  it('导出的结构能原样导入', () => {
    const parsed = parseSettingsBackup(JSON.stringify(backup))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.cardFields.report).toBe(false)
    expect(parsed.uiPrefs.colorMode).toBe('standard')
    expect(parsed.uiPrefs.accent).toBe('ink')
    expect(parsed.dataPrefs.autoRefreshMinutes).toBe(15)
  })

  it('拒绝空内容、非 JSON、非对象', () => {
    expect(parseSettingsBackup('')).toEqual({ ok: false, error: '内容为空，请先粘贴设置备份' })
    expect(parseSettingsBackup('not json').ok).toBe(false)
    expect(parseSettingsBackup('[1,2]').ok).toBe(false)
    expect(parseSettingsBackup('{"foo":1}').ok).toBe(false)
  })

  it('缺项按默认补齐，非法值回退', () => {
    const parsed = parseSettingsBackup('{"uiPrefs":{"accent":"clay","colorMode":"???"}}')
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.uiPrefs.accent).toBe('clay')
    expect(parsed.uiPrefs.colorMode).toBe('calm')
    expect(parsed.dataPrefs).toEqual(DEFAULT_DATA_PREFS)
    expect(countEnabledCardFields(parsed.cardFields)).toBe(12)
  })
})
