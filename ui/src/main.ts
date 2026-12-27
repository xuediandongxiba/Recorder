import { createApp, type Component } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import './styles/base.css'
import './styles/pages.css'
import './styles/settings.css'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useUiSettingsStore } from './stores/settings'
import App from './App.vue'
import SummaryWindow from './windows/SummaryWindow.vue'
import SendPendingWindow from './windows/SendPendingWindow.vue'
import SnipperWindow from './components/SnipperWindow.vue'

/** 所有窗口共用同一份 index.html，按 Tauri window label 决定根组件。 */
function resolveRoot(): Component {
  let label = 'main'
  try {
    label = getCurrentWindow().label
  } catch {
    label = 'main'
  }
  if (label.startsWith('summary-')) return SummaryWindow
  if (label === 'send-pending') return SendPendingWindow
  if (label === 'snipper') return SnipperWindow
  return App
}

const app = createApp(resolveRoot())
const pinia = createPinia()
app.use(pinia)
app.use(ElementPlus, { locale: zhCn, size: 'small', zIndex: 3000 })
// 首帧前先把「界面与交互」里的配色写到 <html>，避免启动瞬间闪一下默认配色
useUiSettingsStore(pinia).applyTheme()
app.mount('#app')