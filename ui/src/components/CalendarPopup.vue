<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { buildMonth, parseYmd, shiftMonth, todayStr, yesterdayStr } from '../ui/date'

/**
 * 日历弹层（对应原版 CalendarPopup）：周日开头、只显示本月日期、左下"昨天"按钮。
 *
 * 定位：传送到 <body> 并使用 fixed 定位，锚点为父级 .date-anchor（触发按钮的容器），
 * 因此不会被 el-dialog / 抽屉的 overflow 裁切；下方空间不足时自动向上展开，
 * 并在窗口缩放 / 内部滚动时重新定位。
 */
const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    week?: string[]
    /** auto：下方不够就向上；down/up：强制方向 */
    placement?: 'auto' | 'down' | 'up'
  }>(),
  { modelValue: null, week: () => ['日', '一', '二', '三', '四', '五', '六'], placement: 'auto' },
)

const emit = defineEmits<{
  (e: 'pick', date: string): void
  (e: 'close'): void
}>()

const today = todayStr()
const selected = computed(() => props.modelValue || today)
const base = parseYmd(selected.value) ?? parseYmd(today)!
const viewYear = ref(base.getFullYear())
const viewMonth0 = ref(base.getMonth()) // 0-based

const title = computed(() => `${viewYear.value}年${viewMonth0.value + 1}月`)
const weeks = computed(() => buildMonth(viewYear.value, viewMonth0.value))

function prevMonth(): void {
  ;[viewYear.value, viewMonth0.value] = shiftMonth(viewYear.value, viewMonth0.value, -1)
}
function nextMonth(): void {
  ;[viewYear.value, viewMonth0.value] = shiftMonth(viewYear.value, viewMonth0.value, 1)
}
function pick(d: string): void {
  emit('pick', d)
}

const root = ref<HTMLElement | null>(null)
/** 留在原 DOM 树里的占位节点，用它的父容器作为定位锚点（即使弹层被 teleport 走）。 */
const host = ref<HTMLElement | null>(null)
const posStyle = ref<Record<string, string>>({ visibility: 'hidden' })

const GAP = 6
const EDGE = 8

function updatePosition(): void {
  const el = root.value
  const anchor = host.value?.parentElement
  if (!el || !anchor) return
  const ar = anchor.getBoundingClientRect()
  if (ar.width === 0 && ar.height === 0) return
  const pw = el.offsetWidth || 246
  const ph = el.offsetHeight || 286
  const spaceBelow = window.innerHeight - ar.bottom
  const spaceAbove = ar.top
  const shouldUp =
    props.placement === 'up' ||
    (props.placement === 'auto' && spaceBelow < ph + GAP + EDGE && spaceAbove > spaceBelow)

  let top: number
  if (shouldUp) {
    top = ar.top - ph - GAP
    if (top < EDGE) top = EDGE
  } else {
    top = ar.bottom + GAP
    if (top + ph > window.innerHeight - EDGE) top = Math.max(EDGE, window.innerHeight - ph - EDGE)
  }
  // 默认与锚点右边缘对齐，再夹到视口内
  let left = ar.right - pw
  left = Math.max(EDGE, Math.min(left, window.innerWidth - pw - EDGE))
  posStyle.value = {
    position: 'fixed',
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    right: 'auto',
    bottom: 'auto',
    zIndex: '9000',
    visibility: 'visible',
  }
}

function onDocMouseDown(e: MouseEvent): void {
  const t = e.target as Node
  if (root.value?.contains(t)) return
  // 点触发按钮（锚点容器内）时交给按钮自己的 click 切换，避免先关后开闪烁
  if (host.value?.parentElement?.contains(t)) return
  emit('close')
}
function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') emit('close')
}

onMounted(() => {
  document.addEventListener('mousedown', onDocMouseDown, true)
  document.addEventListener('keydown', onKey, true)
  window.addEventListener('resize', updatePosition)
  window.addEventListener('scroll', updatePosition, true)
  void nextTick(updatePosition)
})
watch([viewYear, viewMonth0, () => props.modelValue], () => void nextTick(updatePosition))
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocMouseDown, true)
  document.removeEventListener('keydown', onKey, true)
  window.removeEventListener('resize', updatePosition)
  window.removeEventListener('scroll', updatePosition, true)
})
</script>

<template>
  <span ref="host" class="cal-host" aria-hidden="true"></span>
  <Teleport to="body">
    <div ref="root" class="cal-pop" :style="posStyle" @mousedown.stop>
      <div class="cal-head">
        <button class="cal-nav" type="button" @click="prevMonth">‹</button>
        <span class="cal-title">{{ title }}</span>
        <button class="cal-nav" type="button" @click="nextMonth">›</button>
      </div>
      <div class="cal-week">
        <span v-for="(w, i) in props.week" :key="i">{{ w }}</span>
      </div>
      <div class="cal-grid">
        <template v-for="(week, wi) in weeks" :key="wi">
          <template v-for="(cell, ci) in week" :key="`${wi}-${ci}`">
            <button
              v-if="cell"
              type="button"
              class="cal-cell"
              :class="{ today: cell.date === today, selected: cell.date === selected }"
              @click="pick(cell.date)"
            >
              {{ cell.day }}
            </button>
            <span v-else></span>
          </template>
        </template>
      </div>
      <div class="cal-foot">
        <button type="button" @click="pick(yesterdayStr())">昨天</button>
        <button type="button" @click="pick(today)">今天</button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.cal-host {
  display: none;
}
</style>
