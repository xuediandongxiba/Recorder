<script setup lang="ts">
/**
 * 设置 → 界面与交互：把「颜色不要太多」做成可调项。
 *
 * 所有选项都通过 <html> 上的 data-* 属性 + base.css 的设计令牌生效，因此全窗口
 * （主界面、统计、弹窗、独立窗口）一起变；草稿改动会立即写入 <html> 做实时预览，
 * 离开本页时若未保存则自动还原为已保存的设置。
 */
import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import {
  ACCENT_OPTIONS,
  COLOR_MODE_OPTIONS,
  DEFAULT_UI_PREFS,
  FAILED_ROW_OPTIONS,
  FONT_BASE_PX,
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  PAGE_FONT_OPTIONS,
  clampFontSize,
  fontSizeOf,
  fontVarsOf,
  fontZoomVarsOf,
  sameUiPrefs,
  themeAttrsOf,
  uiToneSummary,
  type ColorMode,
  type FailedRowStyle,
  type FontFamilyKey,
  type PageFontKey,
  type UiPrefs,
} from '../../ui/settings'
import { useNotice } from '../../ui/notice'
import { useUiSettingsStore } from '../../stores/settings'

const uiSettings = useUiSettingsStore()
const { notice, show } = useNotice()

const draft = reactive<UiPrefs>({
  ...uiSettings.uiPrefs,
  pageFonts: { ...uiSettings.uiPrefs.pageFonts },
  pageStyles: { ...uiSettings.uiPrefs.pageStyles },
})
const dirty = computed(() => !sameUiPrefs(draft, uiSettings.uiPrefs))
const toneSummary = computed(() => uiToneSummary(draft))
/** 已单独设置字号的界面数量。 */
const fontOverrideCount = computed(
  () => PAGE_FONT_OPTIONS.filter((p) => draft.pageFonts[p.key] != null).length,
)
/** 已单独设置样式的界面数量。 */
const styleOverrideCount = computed(
  () => PAGE_FONT_OPTIONS.filter((p) => draft.pageStyles[p.key] != null).length,
)
/** 全局配色样式的显示名（用于「跟随全局（xx）」）。 */
const globalStyleName = computed(
  () => COLOR_MODE_OPTIONS.find((o) => o.key === draft.colorMode)?.name || '',
)
function styleNameOf(key: ColorMode): string {
  return COLOR_MODE_OPTIONS.find((o) => o.key === key)?.name || key
}
/** 字号下拉候选（跟随默认 + 各档 px）。 */
const fontPxOptions = Array.from(
  { length: FONT_SIZE_MAX - FONT_SIZE_MIN + 1 },
  (_, i) => FONT_SIZE_MIN + i,
)
/** 当前所选字体的说明文案。 */
const fontFaceDesc = computed(
  () => FONT_FAMILY_OPTIONS.find((o) => o.key === draft.fontFamily)?.desc || '',
)

/** 把草稿写到 <html>（实时预览，不落盘）。 */
function applyDraft(): void {
  if (typeof document === 'undefined') return
  for (const [name, value] of Object.entries(themeAttrsOf(draft))) {
    document.documentElement.setAttribute(name, value)
  }
  for (const [name, value] of Object.entries(fontZoomVarsOf(draft))) {
    document.documentElement.style.setProperty(name, value)
  }
  for (const [name, value] of Object.entries(fontVarsOf(draft))) {
    document.documentElement.style.setProperty(name, value)
  }
}
watch(draft, applyDraft, { deep: true })
// 离开设置页（切分类 / 切页面）时把未保存的预览撤掉
onBeforeUnmount(() => uiSettings.applyTheme())

function pickColorMode(key: UiPrefs['colorMode']): void {
  draft.colorMode = key
}
function pickAccent(key: UiPrefs['accent']): void {
  draft.accent = key
}
function pickFailedRow(key: FailedRowStyle): void {
  draft.failedRow = key
}
function toggle(key: 'motion' | 'sidebarMini' | 'confirmDelete'): void {
  draft[key] = !draft[key]
}
function setFontBase(value: number | string): void {
  draft.fontBase = clampFontSize(Number(value))
}
function setFontFamily(value: string): void {
  draft.fontFamily = value as FontFamilyKey
}
function toggleFontBold(): void {
  draft.fontBold = !draft.fontBold
}
/** 单个界面字号：'' / 'default' 表示跟随默认字号。 */
function setPageFont(key: PageFontKey, value: string): void {
  draft.pageFonts[key] = value === 'default' || value === '' ? null : clampFontSize(Number(value))
}
/** 单个界面样式：'' / 'default' 表示跟随全局配色。 */
function setPageStyle(key: PageFontKey, value: string): void {
  draft.pageStyles[key] = value === 'default' || value === '' ? null : (value as ColorMode)
}
function resetStyles(): void {
  for (const p of PAGE_FONT_OPTIONS) draft.pageStyles[p.key] = null
}
function resetFonts(): void {
  draft.fontBase = FONT_BASE_PX
  for (const p of PAGE_FONT_OPTIONS) draft.pageFonts[p.key] = null
  show('字号已恢复默认（13px 基准，各页面跟随默认）')
}
function saveSettings(): void {
  const changed = uiSettings.saveUiPrefs({ ...draft })
  show(changed ? '界面设置已保存，全窗口立即生效' : '当前设置已是最新，无需保存')
}
function applyReset(): void {
  Object.assign(draft, DEFAULT_UI_PREFS, {
    pageFonts: { ...DEFAULT_UI_PREFS.pageFonts },
    pageStyles: { ...DEFAULT_UI_PREFS.pageStyles },
  })
  show('已恢复默认配色（低饱和 · 靛蓝）、默认字号与各界面样式，保存后长期生效')
}
</script>

<template>
  <div class="set-stage">
    <div class="set-main">
      <div class="ab-banner">
        <span class="ico">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="2.5" width="12" height="11" rx="2" />
            <path d="M6 2.5v11" />
          </svg>
        </span>
        <div class="ab-banner-copy">
          <div class="ab-banner-title">界面与交互</div>
          <div class="ab-banner-sub">
            控制界面上「用多少颜色」「用什么字体」以及常用交互习惯。新增「简约清晰」配色：白底深字、边框清楚、不铺浅色，最省眼。
          </div>
        </div>
        <span class="meta">{{ toneSummary }}</span>
      </div>

      <section class="set-card" data-testid="settings-group-font">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 4.2V3h10v1.2M8 3v10M6 13h4" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">字体与字号</div>
            <div class="sc-sub">先挑一个看着清楚的字体，再按页面调字号；{{ FONT_BASE_PX }}px 为基准，调大后整页连同比距一起等比放大</div>
          </div>
          <span class="sc-count">{{ fontOverrideCount ? '已单独设置 ' + fontOverrideCount + ' 项' : '全部跟随默认' }}</span>
        </div>

        <div class="font-face-row">
          <div class="sr-text">
            <div class="sr-name">字体</div>
            <div class="sr-desc">{{ fontFaceDesc }}</div>
          </div>
          <select
            class="font-select wide"
            :value="draft.fontFamily"
            aria-label="字体"
            data-testid="font-family"
            @change="setFontFamily(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="o in FONT_FAMILY_OPTIONS" :key="o.key" :value="o.key">{{ o.name }}</option>
          </select>
          <span class="font-bold-label">加粗</span>
          <button
            type="button"
            class="set-switch"
            :class="{ on: draft.fontBold }"
            role="switch"
            :aria-checked="draft.fontBold"
            aria-label="文字加粗一档"
            title="小字号下更清楚（正文加到中等字重）"
            data-testid="font-bold"
            @click="toggleFontBold"
          ></button>
        </div>

        <div class="font-base-row">
          <div class="sr-text">
            <div class="sr-name">默认字号</div>
            <div class="sr-desc">所有「跟随默认」的界面都用这个字号</div>
          </div>
          <input
            class="font-slider"
            type="range"
            :min="FONT_SIZE_MIN"
            :max="FONT_SIZE_MAX"
            step="1"
            :value="draft.fontBase"
            aria-label="默认字号"
            data-testid="font-base"
            @input="setFontBase(($event.target as HTMLInputElement).value)"
          />
          <span class="font-px" data-testid="font-base-value">{{ draft.fontBase }} px</span>
        </div>

        <div class="font-group-head">
          <span class="fg-title">单独设置各页面</span>
          <span class="fg-sub">只给需要的页面单独调，其余选「跟随默认」</span>
          <button type="button" class="set-btn ghost tiny" data-testid="font-reset" @click="resetFonts">
            字号恢复默认
          </button>
        </div>
        <div class="font-grid">
          <label v-for="p in PAGE_FONT_OPTIONS" :key="p.key" class="font-item" :data-testid="'font-' + p.key">
            <span class="fi-text">
              <span class="fi-name">
                {{ p.name }}
                <span class="fi-px" :class="{ own: draft.pageFonts[p.key] != null }">{{ fontSizeOf(draft, p.key) }}px</span>
              </span>
              <span class="fi-desc">{{ p.desc }}</span>
            </span>
            <select
              class="font-select"
              :value="draft.pageFonts[p.key] ?? 'default'"
              :aria-label="p.name + ' 字号'"
              @change="setPageFont(p.key, ($event.target as HTMLSelectElement).value)"
            >
              <option value="default">跟随默认</option>
              <option v-for="px in fontPxOptions" :key="px" :value="px">{{ px }}px</option>
            </select>
          </label>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-color">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="8" cy="8" r="5.8" />
              <path d="M8 2.2c2.4 1.4 2.4 10.2 0 11.6" />
              <path d="M8 2.2C5.6 3.6 5.6 12.4 8 13.8" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">配色克制程度</div>
            <div class="sc-sub">彩色面积越大越容易累眼，默认「低饱和」已经去掉大部分浅色铺底</div>
          </div>
          <span class="sc-count">{{ COLOR_MODE_OPTIONS.length }} 档</span>
        </div>
        <div class="opt-grid cols-4">
          <button
            v-for="o in COLOR_MODE_OPTIONS"
            :key="o.key"
            type="button"
            class="opt-card"
            :class="{ on: draft.colorMode === o.key }"
            :data-testid="'color-mode-' + o.key"
            @click="pickColorMode(o.key)"
          >
            <span class="opt-top">
              <span class="opt-name">{{ o.name }}</span>
              <span class="opt-check"></span>
            </span>
            <span class="swatch-row">
              <i v-for="(c, i) in o.swatch" :key="i" :style="{ background: c }"></i>
            </span>
            <span class="opt-desc">{{ o.desc }}</span>
          </button>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-page-style">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2.2" y="3" width="5" height="10" rx="1.2" />
              <rect x="8.8" y="3" width="5" height="10" rx="1.2" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">各界面样式</div>
            <div class="sc-sub">给每个界面单独选一套配色外观，换个界面换种观感；选「跟随全局」则与上面的配色保持一致</div>
          </div>
          <span class="sc-count">{{ styleOverrideCount ? '已单独设置 ' + styleOverrideCount + ' 项' : '全部跟随全局' }}</span>
        </div>
        <div class="font-group-head">
          <span class="fg-title">按界面覆盖</span>
          <span class="fg-sub">只影响该界面内容区，不影响弹窗与其他页面</span>
          <button type="button" class="set-btn ghost tiny" data-testid="page-style-reset" @click="resetStyles">
            样式恢复跟随全局
          </button>
        </div>
        <div class="font-grid">
          <label v-for="p in PAGE_FONT_OPTIONS" :key="p.key" class="font-item" :data-testid="'page-style-' + p.key">
            <span class="fi-text">
              <span class="fi-name">
                {{ p.name }}
                <span class="fi-px" :class="{ own: draft.pageStyles[p.key] != null }">
                  {{ draft.pageStyles[p.key] ? styleNameOf(draft.pageStyles[p.key] as ColorMode) : '跟随全局' }}
                </span>
              </span>
              <span class="fi-desc">{{ p.desc }}</span>
            </span>
            <select
              class="font-select"
              :value="draft.pageStyles[p.key] ?? 'default'"
              :aria-label="p.name + ' 样式'"
              @change="setPageStyle(p.key, ($event.target as HTMLSelectElement).value)"
            >
              <option value="default">跟随全局（{{ globalStyleName }}）</option>
              <option v-for="o in COLOR_MODE_OPTIONS" :key="o.key" :value="o.key">{{ o.name }}</option>
            </select>
          </label>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-accent">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 2.4l4.4 8.2H3.6z" />
              <path d="M6.2 10.6h3.6" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">强调色</div>
            <div class="sc-sub">只影响按钮、选中态与强调文字，都是降饱和后的颜色</div>
          </div>
          <span class="sc-count">{{ ACCENT_OPTIONS.length }} 种</span>
        </div>
        <div class="accent-grid">
          <button
            v-for="a in ACCENT_OPTIONS"
            :key="a.key"
            type="button"
            class="accent-dot"
            :class="{ on: draft.accent === a.key }"
            :title="a.desc"
            :data-testid="'accent-' + a.key"
            @click="pickAccent(a.key)"
          >
            <i :style="{ background: a.swatch }"></i>
            {{ a.name }}
          </button>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-failed">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 2.6l5.4 9.4H2.6z" />
              <path d="M8 6.4v2.6M8 10.6v.1" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">失效记录底色</div>
            <div class="sc-sub">整行铺红最显眼也最累眼；左侧色条同样一眼能找到</div>
          </div>
          <span class="sc-count">2 种</span>
        </div>
        <div class="opt-grid cols-2">
          <button
            v-for="o in FAILED_ROW_OPTIONS"
            :key="o.key"
            type="button"
            class="opt-card"
            :class="{ on: draft.failedRow === o.key }"
            :data-testid="'failed-row-' + o.key"
            @click="pickFailedRow(o.key)"
          >
            <span class="opt-top">
              <span class="opt-name">{{ o.name }}</span>
              <span class="opt-check"></span>
            </span>
            <span class="opt-desc">{{ o.desc }}</span>
          </button>
        </div>
      </section>

      <section class="set-card" data-testid="settings-group-behavior">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 5.4h10M3 10.6h10" />
              <circle cx="6" cy="5.4" r="1.6" />
              <circle cx="10.2" cy="10.6" r="1.6" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">交互习惯</div>
            <div class="sc-sub">动效、侧边栏与删除确认</div>
          </div>
          <span class="sc-count">3 项</span>
        </div>
        <div class="set-row">
          <div class="sr-text">
            <div class="sr-name">界面过渡动效</div>
            <div class="sr-desc">关闭后去掉抽屉入场、悬停过渡等动画，切换更干脆也更省电</div>
          </div>
          <button
            type="button"
            class="set-switch"
            :class="{ on: draft.motion }"
            role="switch"
            :aria-checked="draft.motion"
            aria-label="界面过渡动效"
            data-testid="toggle-motion"
            @click="toggle('motion')"
          ></button>
        </div>
        <div class="set-row">
          <div class="sr-text">
            <div class="sr-name">启动时收起侧边栏</div>
            <div class="sr-desc">打开程序就是 56px 图标栏，需要时用 Ctrl+\ 或标题栏按钮展开</div>
          </div>
          <button
            type="button"
            class="set-switch"
            :class="{ on: draft.sidebarMini }"
            role="switch"
            :aria-checked="draft.sidebarMini"
            aria-label="启动时收起侧边栏"
            data-testid="toggle-sidebar-mini"
            @click="toggle('sidebarMini')"
          ></button>
        </div>
        <div class="set-row">
          <div class="sr-text">
            <div class="sr-name">删除记录前二次确认</div>
            <div class="sr-desc">关闭后右键「删除」会直接删除，不再弹出确认框（不推荐）</div>
          </div>
          <button
            type="button"
            class="set-switch"
            :class="{ on: draft.confirmDelete }"
            role="switch"
            :aria-checked="draft.confirmDelete"
            aria-label="删除记录前二次确认"
            data-testid="toggle-confirm-delete"
            @click="toggle('confirmDelete')"
          ></button>
        </div>
      </section>
    </div>

    <div class="set-side">
      <aside class="ab-preview" aria-label="配色样板" data-testid="tone-preview">
        <div class="bp-head">
          <div class="bp-title">配色样板 <span class="bp-live">LIVE</span></div>
          <span class="mini-count">{{ toneSummary }}</span>
        </div>
        <div class="tone-stage">
          <div class="tone-block">
            <span class="tone-cap">强调色 · 按钮与选中态</span>
            <div class="tone-line">
              <span class="tone-btn">主要操作</span>
              <span class="tone-btn soft">次要操作</span>
              <span class="tone-btn plain">普通</span>
            </div>
          </div>
          <div class="tone-block">
            <span class="tone-cap">状态标签 · 只留文字与描边</span>
            <div class="tone-line">
              <span class="tone-tag accent">送测中</span>
              <span class="tone-tag success">已完成</span>
              <span class="tone-tag warning">待完成</span>
              <span class="tone-tag danger">异常</span>
            </div>
          </div>
          <div class="tone-block">
            <span class="tone-cap">记录行 · 失效样式</span>
            <div class="tone-row-demo">
              <span class="tone-dot"></span>
              <span class="tone-title">HCF 耐久</span>
              <span class="tone-sub">NR001 · 内部</span>
            </div>
            <div class="tone-row-demo failed">
              <span class="tone-title">静扭</span>
              <span class="tone-sub">NR002 · 失效</span>
            </div>
          </div>
        </div>
        <div class="tone-foot">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="8" cy="8" r="5.8" />
            <path d="M8 7.2v3.4M8 5.1v.1" />
          </svg>
          <span>样板用的是真实界面令牌，切换上方选项会立即反映在这里，也会同步到主界面、统计页与各弹窗。</span>
        </div>
      </aside>

      <div class="ab-savebar">
        <div class="save-state" :class="{ dirty }" data-testid="ui-save-state">
          <span class="dot"></span>
          <span>{{ dirty ? '有未保存的更改 · 已实时预览' : '所有更改已保存' }}</span>
        </div>
        <div class="save-actions">
          <button type="button" class="set-btn ghost" data-testid="ui-reset" @click="applyReset">
            恢复默认
          </button>
          <button type="button" class="set-btn primary" data-testid="ui-save" @click="saveSettings">
            保存设置
          </button>
        </div>
      </div>
    </div>

    <div v-if="notice" class="settings-toast">{{ notice }}</div>
  </div>
</template>
