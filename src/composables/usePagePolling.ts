import { onActivated, onDeactivated, onMounted, onUnmounted, watch } from 'vue'

/**
 * 页面内定时刷新（轮询）通用封装。
 *
 * 只在「用户当前正在查看该页面」时运行定时器：
 * - 浏览器标签页不可见（切到其它标签 / 最小化）→ 暂停；
 * - 组件被 keep-alive 缓存且已失活（路由切走）→ 暂停；
 * - 组件已卸载 → 停止。
 * 重新可见 / 重新激活后恢复轮询（不立即补发请求，避免与页面自身的 onActivated 加载重复）。
 */

export interface UsePagePollingOptions {
  /** 轮询间隔（毫秒） */
  intervalMs: number
  /** 是否启用（自动刷新开关 / 登录态 / 权限等），支持响应式 getter，变化时自动启停 */
  enabled?: () => boolean
  /** 每次启动（首次挂载 / 重新激活 / 恢复可见）时是否立即执行一次任务，默认 false */
  immediate?: boolean
}

export interface UsePagePollingController {
  /** 手动触发一次同步：满足条件则启动，否则停止 */
  sync: () => void
  /** 手动停止（enabled 仍为 true 时，后续可见性或激活变化仍可能重新启动） */
  stop: () => void
}

export function usePagePolling(
  task: () => void | Promise<void>,
  options: UsePagePollingOptions
): UsePagePollingController {
  let timer: number | null = null
  let mounted = false
  let activated = true

  const isEnabled = (): boolean => (options.enabled ? options.enabled() : true)
  const isDocumentVisible = (): boolean =>
    typeof document === 'undefined' || document.visibilityState !== 'hidden'
  const canRun = (): boolean => mounted && activated && isEnabled() && isDocumentVisible()

  const stop = () => {
    if (timer !== null) {
      window.clearInterval(timer)
      timer = null
    }
  }

  const sync = () => {
    if (!canRun()) {
      stop()
      return
    }
    if (timer !== null) return
    if (options.immediate) void task()
    timer = window.setInterval(() => {
      if (!canRun()) {
        stop()
        return
      }
      void task()
    }, options.intervalMs)
  }

  const handleVisibilityChange = () => sync()

  onMounted(() => {
    mounted = true
    document.addEventListener('visibilitychange', handleVisibilityChange)
    sync()
  })

  onUnmounted(() => {
    mounted = false
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
    stop()
  })

  // keep-alive 缓存页面：失活停止，重新激活恢复
  onActivated(() => {
    activated = true
    sync()
  })

  onDeactivated(() => {
    activated = false
    stop()
  })

  watch(
    () => (options.enabled ? options.enabled() : true),
    () => sync()
  )

  return { sync, stop }
}
