/** 关于页用的静态信息（版本、仓库、数据文件、快捷键）。改版本号时与 tauri.conf.json 一起改。 */
export const APP_VERSION = '1.5.0'
export const REPO_URL = 'https://github.com/hype1type/Recorder'

export const ABOUT_STACK = [
  { name: 'Rust', desc: 'recorder-core 领域层 + recorder-tauri 命令层' },
  { name: 'Tauri 2', desc: '无边框自绘标题栏，单窗口多页面' },
  { name: 'Vue 3 / TS', desc: 'Vite + Element Plus + Pinia' },
]

export const ABOUT_FILES = [
  { name: 'memory.json', desc: '全部记录、项目号记忆、自定义项目' },
  { name: 'email_history.json', desc: '送测邮件收件人 / 抄送历史' },
  { name: 'fail_img/', desc: '失效记录的截图，按记录 id 命名' },
  { name: 'logs/', desc: '运行日志与崩溃日志（crash.log）' },
]

export const ABOUT_SHORTCUTS = [
  { key: 'Ctrl + K', desc: '聚焦全局搜索' },
  { key: 'Ctrl + \\', desc: '收起 / 展开侧边栏' },
  { key: 'Esc', desc: '关闭弹窗、菜单与日历' },
]

export const ABOUT_NOTES = [
  '数据文件格式与原版（raw/每日工作记录.py）完全兼容，可直接互相打开。',
  '本版设置只写本地 localStorage，不改写 memory.json 与 email_history.json。',
  'memory.json 损坏时程序拒绝覆盖并原样报错，避免历史数据被清空。',
]
