/**
 * 设置项（纯数据与纯函数，供设置页、Pinia store、单测复用）。
 *
 * 三个部分：
 *   1. 记录卡片显示（cardFields）—— 只控制卡片上显示哪些信息，不改记录数据；
 *   2. 界面与交互（uiPrefs）—— 配色克制程度、强调色、动效、失效底色、启动行为、删除确认；
 *   3. 数据与存储（dataPrefs）—— 自动刷新间隔、是否记住界面状态、状态栏数据目录、设置备份。
 *
 * 约定（与 AGENTS.md 一致）：所有设置只保存在本地 localStorage，不写入 memory.json；
 * 新增设置项时在对应的 DEFAULT_* / 归一化函数 / 选项表里各补一处，界面按选项表渲染。
 */

/* ============================================================
   1. 记录卡片显示
   ============================================================ */

export const RECORD_CARD_FIELDS = [
  'date',
  'failure',
  'partNo',
  'sampleType',
  'projectNo',
  'progress',
  'labSummary',
  'abnormal',
  'report',
  'manual',
  'detailToggle',
  'detailPanel',
] as const

export type RecordCardField = (typeof RECORD_CARD_FIELDS)[number]
export type RecordCardFields = Record<RecordCardField, boolean>

/** 默认全部显示，保持与既有卡片完全一致。 */
export const DEFAULT_CARD_FIELDS: RecordCardFields = Object.fromEntries(
  RECORD_CARD_FIELDS.map((k) => [k, true]),
) as RecordCardFields

/** 精简模式：隐藏样品类型、项目号、报告、手动完成与送测明细。 */
export const COMPACT_CARD_FIELDS: RecordCardFields = {
  ...DEFAULT_CARD_FIELDS,
  sampleType: false,
  projectNo: false,
  report: false,
  manual: false,
  detailToggle: false,
  detailPanel: false,
}

export interface CardFieldMeta {
  key: RecordCardField
  name: string
  desc: string
}

export interface CardFieldGroup {
  id: string
  title: string
  sub: string
  fields: CardFieldMeta[]
}

/** 设置页分组（与设计稿 A+B 融合方案一致）。 */
export const CARD_FIELD_GROUPS: CardFieldGroup[] = [
  {
    id: 'base',
    title: '标题与日期',
    sub: '卡片第一行：名称与时间信息',
    fields: [
      { key: 'date', name: '登记 / 完成日期', desc: '进行中显示登记日期，已完成显示完成日期与登记日期' },
      { key: 'failure', name: '失效状态与原因', desc: '失效记录显示红色「失效」标签与失效原因' },
    ],
  },
  {
    id: 'ident',
    title: '标识与进度',
    sub: '识别样品与当前所处阶段',
    fields: [
      { key: 'partNo', name: '件号', desc: '关键信息：与测试名称同一行、同一颜色显示，不再单独占一排' },
      { key: 'sampleType', name: '样品类型', desc: '关键信息：紧跟在件号后面，与名称同一行同一颜色' },
      { key: 'projectNo', name: '项目号', desc: '关联的项目号，如 P-191622-09-14-03' },
      { key: 'progress', name: '三步进度徽章', desc: '拍照 / 送测 / 报告 完成状态' },
    ],
  },
  {
    id: 'lab',
    title: '送测与提示',
    sub: '信息带：送测进展与提醒标签',
    fields: [
      { key: 'labSummary', name: '送测摘要', desc: '送测项数、已完成 / 待完成、最晚完成日期' },
      { key: 'abnormal', name: '异常标记', desc: '送测结果存在异常时显示「异常 N」' },
      { key: 'report', name: '报告日期', desc: '报告完成日期或「报告已完成」' },
      { key: 'manual', name: '手动完成标签', desc: '拖入已完成或手动标记时显示' },
    ],
  },
  {
    id: 'detail',
    title: '送测明细',
    sub: '卡片底部可展开的明细区域',
    fields: [
      { key: 'detailToggle', name: '明细展开按钮', desc: '信息带右侧的「明细 / 收起」入口' },
      { key: 'detailPanel', name: '送测明细内容', desc: '展开后的实验室、完成日期、结果、取回状态与需求' },
    ],
  },
]

/** localStorage 持久化 key（仅前端界面偏好，不写入 memory.json）。 */
export const CARD_FIELDS_STORAGE_KEY = 'recorder.ui.cardFields.v1'

/** 把任意本地存储/外部输入归一化为完整字段表：布尔值按原值，缺失或非法回退默认 true。 */
export function normalizeCardFields(raw: unknown): RecordCardFields {
  const out: RecordCardFields = { ...DEFAULT_CARD_FIELDS }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const obj = raw as Record<string, unknown>
  for (const key of RECORD_CARD_FIELDS) {
    if (typeof obj[key] === 'boolean') out[key] = obj[key] as boolean
  }
  return out
}

export function countEnabledCardFields(fields: RecordCardFields): number {
  return RECORD_CARD_FIELDS.filter((k) => fields[k]).length
}

/** 比较两份字段表是否一致（用于设置页「有未保存更改」提示）。 */
export function sameCardFields(a: RecordCardFields, b: RecordCardFields): boolean {
  return RECORD_CARD_FIELDS.every((k) => a[k] === b[k])
}

/* ============================================================
   2. 界面与交互
   ============================================================ */

/**
 * 配色克制程度（核心解决「颜色太多累眼」）：
 * - crisp：简约清晰。纯白卡片 + 深色文字 + 更清楚的细边框，去掉阴影与浅色铺底，字口最清楚。
 * - calm：低饱和（默认）。强调色与状态色只出现在文字/描边/小圆点上，大面积铺底改成中性灰。
 * - standard：标准。保留原版 CarRe 的浅色铺底（蓝色浅底、失效红底等）。
 * - mono：单色。除一个强调色外全部走中性灰，状态只靠文字与图标区分。
 */
export const COLOR_MODES = ['crisp', 'calm', 'standard', 'mono'] as const
export type ColorMode = (typeof COLOR_MODES)[number]

export interface ColorModeOption {
  key: ColorMode
  name: string
  desc: string
  /** 预览色卡（3 个色块，与实际令牌一致） */
  swatch: [string, string, string]
}

export const COLOR_MODE_OPTIONS: ColorModeOption[] = [
  {
    key: 'crisp',
    name: '简约清晰',
    desc: '白底 + 深字 + 清楚的细边框，去掉阴影与浅色铺底；想看得最清楚时选它',
    swatch: ['#ffffff', '#111827', '#3b6fd8'],
  },
  {
    key: 'calm',
    name: '低饱和',
    desc: '推荐。彩色只做点缀，卡片底色走中性灰，长时间看不累眼',
    swatch: ['#eef1f6', '#8b96a8', '#4a69bd'],
  },
  {
    key: 'standard',
    name: '标准',
    desc: '保留原有浅色铺底：蓝色浅底标签、失效记录浅红底',
    swatch: ['#e8edf9', '#fdf2f2', '#4a69bd'],
  },
  {
    key: 'mono',
    name: '单色',
    desc: '几乎不用彩色，状态只靠文字与图标区分，最素净',
    swatch: ['#f1f2f4', '#6b7280', '#4b5563'],
  },
]

/** 强调色：都经过降饱和处理，避免刺眼。 */
export const ACCENTS = ['blue', 'ink', 'forest', 'clay'] as const
export type AccentKey = (typeof ACCENTS)[number]

export interface AccentOption {
  key: AccentKey
  name: string
  desc: string
  swatch: string
}

export const ACCENT_OPTIONS: AccentOption[] = [
  { key: 'blue', name: '靛蓝', desc: '默认，接近原来的主色', swatch: '#4a69bd' },
  { key: 'ink', name: '石墨', desc: '接近中性灰，最不抢眼', swatch: '#4b5563' },
  { key: 'forest', name: '墨绿', desc: '偏冷的深绿，适合长期盯屏', swatch: '#3f6b5f' },
  { key: 'clay', name: '陶土', desc: '暖调棕橙，低饱和', swatch: '#8a5a44' },
]

/** 失效记录底色：edge = 白底 + 左侧色条（默认，最克制）；tint = 原版浅红底。 */
export const FAILED_ROW_STYLES = ['edge', 'tint'] as const
export type FailedRowStyle = (typeof FAILED_ROW_STYLES)[number]

export const FAILED_ROW_OPTIONS: { key: FailedRowStyle; name: string; desc: string }[] = [
  { key: 'edge', name: '左侧色条', desc: '白底 + 左侧一条细红线，信息更清楚' },
  { key: 'tint', name: '浅红铺底', desc: '与原来一致，整行浅红底' },
]

export interface UiPrefs {
  /** 配色克制程度 */
  colorMode: ColorMode
  /** 强调色 */
  accent: AccentKey
  /** 保留界面过渡与入场动效 */
  motion: boolean
  /** 失效记录底色 */
  failedRow: FailedRowStyle
  /** 启动时收起侧边栏 */
  sidebarMini: boolean
  /** 删除记录前二次确认 */
  confirmDelete: boolean
  /** 字体族（不同字体的字口清晰度差别很明显） */
  fontFamily: FontFamilyKey
  /** 文字加粗一档（小字号下更清楚） */
  fontBold: boolean
  /** 默认字号（px，13 为基准；各页等比缩放） */
  fontBase: number
  /** 各页面单独字号覆盖，null = 跟随默认字号 */
  pageFonts: PageFonts
  /** 各页面单独的配色样式覆盖，null = 跟随全局 colorMode */
  pageStyles: PageStyles
}

/* ---------------- 字体族 ---------------- */

export const FONT_FAMILIES = ['system', 'yahei', 'dengxian', 'segoe', 'mono'] as const
export type FontFamilyKey = (typeof FONT_FAMILIES)[number]

export interface FontFamilyOption {
  key: FontFamilyKey
  name: string
  desc: string
  /** 实际写进 CSS 的 font-family 栈 */
  stack: string
}

export const FONT_FAMILY_OPTIONS: FontFamilyOption[] = [
  {
    key: 'system',
    name: '系统默认',
    desc: '微软雅黑 UI 打头，和改造前一致',
    stack: "'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', system-ui, sans-serif",
  },
  {
    key: 'yahei',
    name: '微软雅黑',
    desc: '字形更饱满，小字号也稳',
    stack: "'Microsoft YaHei', 'Microsoft YaHei UI', 'Source Han Sans SC', 'Noto Sans SC', sans-serif",
  },
  {
    key: 'dengxian',
    name: '等线 DengXian',
    desc: 'Windows 自带，笔画细、字口清楚，看长列表最省力',
    stack: "'DengXian', 'DengXian Light', 'Microsoft YaHei UI', sans-serif",
  },
  {
    key: 'segoe',
    name: 'Segoe UI 混排',
    desc: '英文数字用 Segoe UI，中文回退雅黑，件号日期更利落',
    stack: "'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif",
  },
  {
    key: 'mono',
    name: '等宽',
    desc: 'Consolas + 雅黑，列对齐最整齐，适合盯数据',
    stack: "'Cascadia Mono', Consolas, 'Microsoft YaHei UI', monospace",
  },
]

export const FONT_FAMILY_VAR = '--ui-font-family'

/** 字体族 key → CSS 栈（非法 key 回退系统默认）。 */
export function fontFamilyStackOf(key: FontFamilyKey): string {
  const hit = FONT_FAMILY_OPTIONS.find((o) => o.key === key) ?? FONT_FAMILY_OPTIONS[0]
  return hit.stack
}

/** 字体相关 CSS 变量（body 的 font-family 直接消费）。 */
export function fontVarsOf(prefs: Pick<UiPrefs, 'fontFamily'>): Record<string, string> {
  return { [FONT_FAMILY_VAR]: fontFamilyStackOf(prefs.fontFamily) }
}

/** 可单独设置字号的界面（对应各页面根节点的 data-page）。 */
export const PAGE_FONT_KEYS = ['main', 'pending', 'summary', 'settings'] as const
export type PageFontKey = (typeof PAGE_FONT_KEYS)[number]
export type PageFonts = Record<PageFontKey, number | null>

export const PAGE_FONT_OPTIONS: { key: PageFontKey; name: string; desc: string }[] = [
  { key: 'main', name: '主界面', desc: '记录列表、筛选条与「新增记录」' },
  { key: 'pending', name: '送测中', desc: '时间轴项目卡与待完成送测' },
  { key: 'summary', name: '全部记录统计', desc: '项目侧栏、统计磁贴与导出' },
  { key: 'settings', name: '设置', desc: '本页的分类导航与各面板' },
]

/** 字号基准：13px 时缩放为 1，其它值等比放大 / 缩小。 */
export const FONT_BASE_PX = 13
export const FONT_SIZE_MIN = 11
export const FONT_SIZE_MAX = 18

export const DEFAULT_PAGE_FONTS: PageFonts = {
  main: null,
  pending: null,
  summary: null,
  settings: null,
}

/** 各界面可单独指定的配色样式（复用 ColorMode 四套令牌）；null = 跟随全局。 */
export type PageStyles = Record<PageFontKey, ColorMode | null>

export const DEFAULT_PAGE_STYLES: PageStyles = {
  main: null,
  pending: null,
  summary: null,
  settings: null,
}

export const DEFAULT_UI_PREFS: UiPrefs = {
  colorMode: 'calm',
  accent: 'blue',
  motion: true,
  failedRow: 'edge',
  sidebarMini: false,
  confirmDelete: true,
  fontFamily: 'system',
  fontBold: false,
  fontBase: FONT_BASE_PX,
  pageFonts: { ...DEFAULT_PAGE_FONTS },
  pageStyles: { ...DEFAULT_PAGE_STYLES },
}

export const UI_PREFS_STORAGE_KEY = 'recorder.ui.prefs.v1'

function isOneOf<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
}

/** 字号取整并夹到可用区间；非法值返回 fallback。 */
export function clampFontSize(raw: unknown, fallback = FONT_BASE_PX): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback
  return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(raw)))
}

function normalizePageFonts(raw: unknown): PageFonts {
  const out: PageFonts = { ...DEFAULT_PAGE_FONTS }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const obj = raw as Record<string, unknown>
  for (const key of PAGE_FONT_KEYS) {
    const value = obj[key]
    out[key] = typeof value === 'number' && Number.isFinite(value) ? clampFontSize(value) : null
  }
  return out
}

function normalizePageStyles(raw: unknown): PageStyles {
  const out: PageStyles = { ...DEFAULT_PAGE_STYLES }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const obj = raw as Record<string, unknown>
  for (const key of PAGE_FONT_KEYS) {
    const value = obj[key]
    out[key] = isOneOf<ColorMode>(value, COLOR_MODES) ? value : null
  }
  return out
}

/** 归一化界面偏好：逐项校验，非法值回退默认。 */
export function normalizeUiPrefs(raw: unknown): UiPrefs {
  const out: UiPrefs = {
    ...DEFAULT_UI_PREFS,
    pageFonts: { ...DEFAULT_PAGE_FONTS },
    pageStyles: { ...DEFAULT_PAGE_STYLES },
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const obj = raw as Record<string, unknown>
  if (isOneOf<ColorMode>(obj.colorMode, COLOR_MODES)) out.colorMode = obj.colorMode
  if (isOneOf<AccentKey>(obj.accent, ACCENTS)) out.accent = obj.accent
  if (isOneOf<FailedRowStyle>(obj.failedRow, FAILED_ROW_STYLES)) out.failedRow = obj.failedRow
  if (typeof obj.motion === 'boolean') out.motion = obj.motion
  if (typeof obj.sidebarMini === 'boolean') out.sidebarMini = obj.sidebarMini
  if (typeof obj.confirmDelete === 'boolean') out.confirmDelete = obj.confirmDelete
  if (isOneOf<FontFamilyKey>(obj.fontFamily, FONT_FAMILIES)) out.fontFamily = obj.fontFamily
  if (typeof obj.fontBold === 'boolean') out.fontBold = obj.fontBold
  if (obj.fontBase !== undefined) out.fontBase = clampFontSize(obj.fontBase)
  out.pageFonts = normalizePageFonts(obj.pageFonts)
  out.pageStyles = normalizePageStyles(obj.pageStyles)
  return out
}

/** 某个界面实际生效的字号（px）：页面单独设置优先，否则用默认字号。 */
export function fontSizeOf(prefs: UiPrefs, page: PageFontKey): number {
  const own = prefs.pageFonts?.[page]
  return typeof own === 'number' ? clampFontSize(own) : clampFontSize(prefs.fontBase)
}

/** 某个界面实际生效的配色样式：页面单独指定优先，否则跟随全局配色。 */
export function pageStyleOf(prefs: UiPrefs, page: PageFontKey): ColorMode {
  return prefs.pageStyles?.[page] ?? prefs.colorMode
}

/** 某个界面的缩放比例（13px 基准）。 */
export function fontZoomOf(prefs: UiPrefs, page: PageFontKey): number {
  return Math.round((fontSizeOf(prefs, page) / FONT_BASE_PX) * 1000) / 1000
}

/**
 * 各界面的缩放 CSS 变量（base.css / pages.css 里 .page-pane[data-page=...] 直接消费）。
 * 纯函数，便于单测与在 main.ts 首帧前应用。
 */
export function fontZoomVarsOf(prefs: UiPrefs): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of PAGE_FONT_KEYS) out[`--font-zoom-${key}`] = String(fontZoomOf(prefs, key))
  return out
}

export function sameUiPrefs(a: UiPrefs, b: UiPrefs): boolean {
  return (
    a.colorMode === b.colorMode &&
    a.accent === b.accent &&
    a.motion === b.motion &&
    a.failedRow === b.failedRow &&
    a.sidebarMini === b.sidebarMini &&
    a.confirmDelete === b.confirmDelete &&
    a.fontFamily === b.fontFamily &&
    a.fontBold === b.fontBold &&
    a.fontBase === b.fontBase &&
    PAGE_FONT_KEYS.every((k) => (a.pageFonts?.[k] ?? null) === (b.pageFonts?.[k] ?? null)) &&
    PAGE_FONT_KEYS.every((k) => (a.pageStyles?.[k] ?? null) === (b.pageStyles?.[k] ?? null))
  )
}

/**
 * 把界面偏好翻译成 <html> 上的 data-* 属性（base.css 用属性选择器切换令牌）。
 * 纯函数，便于单测与在 main.ts 里首帧前应用，避免闪烁。
 */
export function themeAttrsOf(prefs: UiPrefs): Record<string, string> {
  return {
    'data-color-mode': prefs.colorMode,
    'data-accent': prefs.accent,
    'data-motion': prefs.motion ? 'on' : 'off',
    'data-failed-row': prefs.failedRow,
    'data-font-weight': prefs.fontBold ? 'medium' : 'normal',
  }
}

/* ============================================================
   3. 数据与存储
   ============================================================ */

export interface RefreshOption {
  minutes: number
  label: string
  desc: string
}

/** 自动刷新（只重读本地数据文件，不会写盘）。 */
export const REFRESH_OPTIONS: RefreshOption[] = [
  { minutes: 0, label: '关闭', desc: '完全手动刷新' },
  { minutes: 1, label: '1 分钟', desc: '频繁切换窗口时保持最新' },
  { minutes: 5, label: '5 分钟', desc: '推荐，开销很小' },
  { minutes: 15, label: '15 分钟', desc: '长时间挂在后台时使用' },
]

export const REMEMBER_UI_OPTIONS = [
  { key: 'on', name: '记住界面状态', desc: '折叠的分组、展开的明细、筛选条件在重启后保留' },
  { key: 'off', name: '每次重置', desc: '启动时恢复到全部展开、无筛选的状态' },
] as const

export interface DataPrefs {
  /** 自动刷新间隔（分钟），0 = 关闭 */
  autoRefreshMinutes: number
  /** 记住界面状态（折叠 / 展开 / 筛选 / 时间范围） */
  rememberUiState: boolean
  /** 状态栏显示数据目录 */
  showDataDirInStatus: boolean
}

export const DEFAULT_DATA_PREFS: DataPrefs = {
  autoRefreshMinutes: 0,
  rememberUiState: true,
  showDataDirInStatus: true,
}

export const DATA_PREFS_STORAGE_KEY = 'recorder.ui.dataPrefs.v1'

export function normalizeDataPrefs(raw: unknown): DataPrefs {
  const out: DataPrefs = { ...DEFAULT_DATA_PREFS }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const obj = raw as Record<string, unknown>
  if (typeof obj.autoRefreshMinutes === 'number') {
    const hit = REFRESH_OPTIONS.find((o) => o.minutes === obj.autoRefreshMinutes)
    if (hit) out.autoRefreshMinutes = hit.minutes
  }
  if (typeof obj.rememberUiState === 'boolean') out.rememberUiState = obj.rememberUiState
  if (typeof obj.showDataDirInStatus === 'boolean') {
    out.showDataDirInStatus = obj.showDataDirInStatus
  }
  return out
}

export function sameDataPrefs(a: DataPrefs, b: DataPrefs): boolean {
  return (
    a.autoRefreshMinutes === b.autoRefreshMinutes &&
    a.rememberUiState === b.rememberUiState &&
    a.showDataDirInStatus === b.showDataDirInStatus
  )
}

/** 设置备份格式（剪贴板文本 / 手工保存的 JSON 都能互导）。 */
export const BACKUP_FORMAT = 'recorder-settings'
export const BACKUP_VERSION = 1

export interface SettingsBackup {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  cardFields: RecordCardFields
  uiPrefs: UiPrefs
  dataPrefs: DataPrefs
}

export function buildSettingsBackup(
  cardFields: RecordCardFields,
  uiPrefs: UiPrefs,
  dataPrefs: DataPrefs,
  exportedAt: string,
): SettingsBackup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    cardFields: normalizeCardFields(cardFields),
    uiPrefs: normalizeUiPrefs(uiPrefs),
    dataPrefs: normalizeDataPrefs(dataPrefs),
  }
}

export type BackupParseResult =
  | { ok: true; cardFields: RecordCardFields; uiPrefs: UiPrefs; dataPrefs: DataPrefs }
  | { ok: false; error: string }

/**
 * 解析备份文本。要求是 JSON 对象且至少含一个可识别字段；
 * 缺失的项按默认补齐，非法值按默认回退（宽容导入，避免用户丢设置）。
 */
export function parseSettingsBackup(text: string): BackupParseResult {
  const raw = (text || '').trim()
  if (!raw) return { ok: false, error: '内容为空，请先粘贴设置备份' }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: '不是合法的 JSON，请确认复制了完整内容' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '备份内容格式不正确（应为 JSON 对象）' }
  }
  const obj = parsed as Record<string, unknown>
  const hasAny =
    obj.cardFields !== undefined || obj.uiPrefs !== undefined || obj.dataPrefs !== undefined
  if (!hasAny) {
    return { ok: false, error: '备份里没有找到 cardFields / uiPrefs / dataPrefs' }
  }
  return {
    ok: true,
    cardFields: normalizeCardFields(obj.cardFields),
    uiPrefs: normalizeUiPrefs(obj.uiPrefs),
    dataPrefs: normalizeDataPrefs(obj.dataPrefs),
  }
}

/** 由界面偏好推导「离低饱和目标还有几处彩色」之类的提示文案，用于设置页小结。 */
export function uiToneSummary(prefs: UiPrefs): string {
  const modeName = COLOR_MODE_OPTIONS.find((o) => o.key === prefs.colorMode)?.name || '低饱和'
  const accentName = ACCENT_OPTIONS.find((o) => o.key === prefs.accent)?.name || '靛蓝'
  const failed = prefs.failedRow === 'edge' ? '失效记录只留左侧色条' : '失效记录保留浅红底'
  return `${modeName} · ${accentName} · ${failed}`
}
