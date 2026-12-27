<script setup lang="ts">
/** 设置 → 关于：版本、技术栈、数据文件、快捷键与仓库入口。 */
import { computed } from 'vue'
import {
  ABOUT_FILES,
  ABOUT_NOTES,
  ABOUT_SHORTCUTS,
  ABOUT_STACK,
  APP_VERSION,
  REPO_URL,
} from '../../ui/appInfo'
import * as sysApi from '../../api/system'
import { useNotice } from '../../ui/notice'
import { useAppStore } from '../../stores/app'

const store = useAppStore()
const { notice, show } = useNotice()
const dataDir = computed(() => store.bootstrap?.dataDir || '—')

async function openRepo(): Promise<void> {
  try {
    await sysApi.openPath(REPO_URL)
  } catch {
    show(`请在浏览器里打开：${REPO_URL}`)
  }
}
</script>

<template>
  <div class="set-stage">
    <div class="set-main">
      <div class="set-card" data-testid="settings-group-about">
        <div class="about-head">
          <span class="about-logo">R</span>
          <div class="ab-banner-copy">
            <div class="about-name">Recorder · 每日工作记录</div>
            <div class="about-ver">版本 v{{ APP_VERSION }} · 本机桌面版（Windows）</div>
          </div>
          <button type="button" class="set-btn" data-testid="open-repo" @click="openRepo">
            打开仓库
          </button>
        </div>
        <div class="kv-list">
          <div class="kv"><div class="k">技术栈</div><div class="v">Rust core + Tauri 2 + Vue 3 / TypeScript</div></div>
          <div class="kv"><div class="k">数据目录</div><div class="v"><code>{{ dataDir }}</code></div></div>
          <div class="kv"><div class="k">仓库</div><div class="v"><code>{{ REPO_URL }}</code></div></div>
          <div class="kv">
            <div class="k">快捷键</div>
            <div class="v">
              <span v-for="s in ABOUT_SHORTCUTS" :key="s.key" style="margin-right: 10px; white-space: nowrap">
                <span class="kbd">{{ s.key }}</span> {{ s.desc }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <section class="set-card">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2.4" y="2.4" width="11.2" height="11.2" rx="2" />
              <path d="M2.4 6h11.2M6 6v7.6" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">数据文件</div>
            <div class="sc-sub">与原版 Python 程序共用同一套文件，可直接互换</div>
          </div>
        </div>
        <div class="kv-list">
          <div v-for="f in ABOUT_FILES" :key="f.name" class="kv">
            <div class="k"><code>{{ f.name }}</code></div>
            <div class="v">{{ f.desc }}</div>
          </div>
        </div>
      </section>

      <section class="set-card">
        <div class="sc-head">
          <span class="sc-ico">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="8" cy="8" r="5.8" />
              <path d="M8 7.2v3.4M8 5.1v.1" />
            </svg>
          </span>
          <div class="sc-head-copy">
            <div class="sc-title">说明</div>
            <div class="sc-sub">数据安全与兼容性约定</div>
          </div>
        </div>
        <div class="note-list">
          <div v-for="(n, i) in ABOUT_NOTES" :key="i" class="note-item">{{ n }}</div>
        </div>
      </section>
    </div>

    <div class="set-side">
      <aside class="ab-preview">
        <div class="bp-head">
          <div class="bp-title">组件版本</div>
        </div>
        <div class="kv-list">
          <div v-for="s in ABOUT_STACK" :key="s.name" class="kv">
            <div class="k">{{ s.name }}</div>
            <div class="v">{{ s.desc }}</div>
          </div>
        </div>
        <div class="bp-note"><i></i><span>设置只写本地 localStorage，不进入 memory.json</span></div>
      </aside>
    </div>

    <div v-if="notice" class="settings-toast">{{ notice }}</div>
  </div>
</template>
