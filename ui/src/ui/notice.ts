import { onBeforeUnmount, ref } from 'vue'

/** 设置页各分类共用的轻提示：给一次操作一句反馈，2.2 秒后自动消失。 */
export function useNotice(duration = 2200) {
  const notice = ref('')
  let timer: ReturnType<typeof setTimeout> | null = null

  function show(text: string): void {
    notice.value = text
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      notice.value = ''
    }, duration)
  }

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
  })

  return { notice, show }
}
