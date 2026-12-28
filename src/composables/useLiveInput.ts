import { computed, onUnmounted, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { sendLiveInput, type LiveInputAction } from '@/api/browser/live_input_api'
import type { LiveMouseButton } from '@/models/rpa_browser/live_stream'
import biliMessage from '@/utils/message'

/**
 * 直播画面直接交互（点击 / 鼠标移动 / 滚轮 / 键盘输入）
 *
 * - 归属者默认处于「操作」模式；只读模式**按页面独立**记录，切换标签时
 *   自动应用该页自己的只读设置；
 * - 页面正在运行工作流时（pageWorkflowRunning）强制只读且不可切换；
 * - 监管观看（forcedReadonly）始终只读，切换按钮禁用；
 * - 输入走轻量队列：同一时刻只有一个请求在途；鼠标移动 / 滚轮在发送前合并，
 *   避免高频事件把请求打爆，也不阻塞点击与按键顺序。
 */

/** 鼠标移动最小发送间隔（毫秒） */
const MOVE_THROTTLE_MS = 50
/** 滚轮事件合并窗口（毫秒） */
const WHEEL_THROTTLE_MS = 60
/** 队列上限：超出时优先丢弃旧的移动事件 */
const MAX_QUEUE_LENGTH = 32
/** 失败提示最小间隔（毫秒），避免连续失败刷屏 */
const ERROR_NOTIFY_INTERVAL_MS = 2000
/** 单次滚轮累计量上限（与后端一致） */
const MAX_WHEEL_DELTA = 2000

type QueuedInput = {
  action: LiveInputAction
  x?: number
  y?: number
  button?: LiveMouseButton
  click_count?: number
  delta_x?: number
  delta_y?: number
  text?: string
  key?: string
}

export interface UseLiveInputOptions {
  browserId: () => string
  /** 本端观看者 id（未建流时为空串） */
  viewerId: () => string
  /** 当前观看页索引（只读设置按页记录） */
  pageIndex: () => number
  /** 当前观看页是否被工作流占用（页面级强制只读） */
  pageWorkflowRunning: () => boolean
  streaming: Ref<boolean>
  paused: Ref<boolean>
  /** 强制只读（监管观看） */
  forcedReadonly: () => boolean
}

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value))

export function useLiveInput(options: UseLiveInputOptions) {
  const { t } = useI18n()

  /** 用户按页面设置的只读开关（key=页面索引；true=只读）；默认空 = 全部可操作 */
  const readonlyByPage = ref<Record<number, boolean>>({})

  /** 当前页是否被工作流占用（强制只读） */
  const isWorkflowLocked = computed(() => options.pageWorkflowRunning())

  /** 当前页生效的只读状态：监管强制 / 用户按页设置 / 工作流页面只读 */
  const isReadonly = computed(
    () =>
      options.forcedReadonly() ||
      isWorkflowLocked.value ||
      readonlyByPage.value[options.pageIndex()] === true
  )

  /** 指定页面是否被用户设为只读（供标签栏显示锁图标） */
  const isPageUserReadonly = (index: number): boolean =>
    options.forcedReadonly() || readonlyByPage.value[index] === true

  /** 是否可以交互（直播中、未暂停、当前页非只读、非强制只读） */
  const canInteract = computed(
    () => options.streaming.value && !options.paused.value && !isReadonly.value
  )

  // ── 待发送队列 ──
  const queue: QueuedInput[] = []
  let pumping = false

  // 移动 / 滚轮的本端节流状态
  let pendingMove: { x: number; y: number } | null = null
  let moveTimer: number | null = null
  let lastMoveSentAt = 0
  let pendingWheelX = 0
  let pendingWheelY = 0
  let wheelTimer: number | null = null

  let lastErrorNotifyAt = 0

  const clearTimers = () => {
    if (moveTimer !== null) {
      window.clearTimeout(moveTimer)
      moveTimer = null
    }
    if (wheelTimer !== null) {
      window.clearTimeout(wheelTimer)
      wheelTimer = null
    }
    pendingMove = null
    pendingWheelX = 0
    pendingWheelY = 0
  }

  const clearPending = () => {
    clearTimers()
    queue.length = 0
  }

  const notifyFailure = (msg?: string) => {
    const now = Date.now()
    if (now - lastErrorNotifyAt < ERROR_NOTIFY_INTERVAL_MS) return
    lastErrorNotifyAt = now
    biliMessage.error(msg || t('rpa.liveInputFailed'))
  }

  const enqueue = (event: QueuedInput) => {
    if (!canInteract.value) return

    const last = queue[queue.length - 1]
    if (event.action === 'move' && last?.action === 'move') {
      // 只保留最新位置
      queue[queue.length - 1] = event
    } else if (event.action === 'wheel' && last?.action === 'wheel') {
      queue[queue.length - 1] = {
        action: 'wheel',
        delta_x: (last.delta_x ?? 0) + (event.delta_x ?? 0),
        delta_y: (last.delta_y ?? 0) + (event.delta_y ?? 0)
      }
    } else if (event.action === 'text' && last?.action === 'text') {
      // 连续文本合并，避免每个字符一个请求
      queue[queue.length - 1] = {
        action: 'text',
        text: `${last.text ?? ''}${event.text ?? ''}`
      }
    } else {
      queue.push(event)
    }

    // 队列过长时优先丢弃旧的移动事件，保证点击 / 按键不被积压挤掉
    while (queue.length > MAX_QUEUE_LENGTH) {
      const moveIndex = queue.findIndex((item) => item.action === 'move')
      if (moveIndex >= 0) queue.splice(moveIndex, 1)
      else queue.shift()
    }

    void pump()
  }

  const pump = async () => {
    if (pumping) return
    pumping = true
    try {
      while (queue.length > 0) {
        if (!canInteract.value || !options.viewerId()) {
          queue.length = 0
          break
        }
        const event = queue.shift()
        if (!event) break

        const result = await sendLiveInput(options.browserId(), {
          viewer_id: options.viewerId(),
          ...event
        })
        if (!result.success) {
          // 输入失败（如页面关闭 / 工作流占用）时清空积压，避免队列在超时里排队
          clearPending()
          if (event.action !== 'move') notifyFailure(result.msg)
          break
        }
      }
    } finally {
      pumping = false
    }
  }

  const handleMove = (x: number, y: number) => {
    if (!canInteract.value) return

    const now = performance.now()
    const elapsed = now - lastMoveSentAt
    if (elapsed >= MOVE_THROTTLE_MS) {
      pendingMove = null
      lastMoveSentAt = now
      enqueue({ action: 'move', x, y })
      return
    }

    pendingMove = { x, y }
    if (moveTimer === null) {
      moveTimer = window.setTimeout(() => {
        moveTimer = null
        const next = pendingMove
        pendingMove = null
        if (!next || !canInteract.value) return
        lastMoveSentAt = performance.now()
        enqueue({ action: 'move', x: next.x, y: next.y })
      }, MOVE_THROTTLE_MS - elapsed)
    }
  }

  const flushWheel = () => {
    const deltaX = clamp(pendingWheelX, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA)
    const deltaY = clamp(pendingWheelY, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA)
    pendingWheelX = 0
    pendingWheelY = 0
    if (deltaX === 0 && deltaY === 0) return
    enqueue({ action: 'wheel', delta_x: deltaX, delta_y: deltaY })
  }

  const handleWheel = (deltaX: number, deltaY: number) => {
    if (!canInteract.value) return

    pendingWheelX += deltaX
    pendingWheelY += deltaY
    if (wheelTimer === null) {
      wheelTimer = window.setTimeout(() => {
        wheelTimer = null
        if (!canInteract.value) {
          pendingWheelX = 0
          pendingWheelY = 0
          return
        }
        flushWheel()
      }, WHEEL_THROTTLE_MS)
    }
  }

  const handleClick = (x: number, y: number, button: LiveMouseButton = 'left') => {
    if (!canInteract.value) return
    // 点击前把待发送的移动位置刷新掉，避免旧位置覆盖点击后的悬停
    pendingMove = null
    enqueue({ action: 'click', x, y, button, click_count: 1 })
  }

  const handleText = (text: string) => {
    if (!canInteract.value || !text) return
    enqueue({ action: 'text', text })
  }

  const handleKey = (key: string) => {
    if (!canInteract.value) return
    const normalized = key.trim()
    if (!normalized) return
    enqueue({ action: 'key', key: normalized })
  }

  /** 设置当前页的只读开关（工作流占用 / 监管强制时不可修改） */
  const setReadonly = (value: boolean) => {
    if (options.forcedReadonly() || isWorkflowLocked.value) return
    const index = options.pageIndex()
    const next = { ...readonlyByPage.value }
    if (value) next[index] = true
    else delete next[index]
    readonlyByPage.value = next
    if (value) clearPending()
  }

  const toggleReadonly = () => {
    if (options.forcedReadonly() || isWorkflowLocked.value) return
    const index = options.pageIndex()
    setReadonly(!(readonlyByPage.value[index] === true))
  }

  /** 页面被关闭时同步迁移其它页的只读设置（索引整体前移） */
  const notifyPageClosed = (closedIndex: number) => {
    const next: Record<number, boolean> = {}
    for (const [key, value] of Object.entries(readonlyByPage.value)) {
      const index = Number(key)
      if (!Number.isFinite(index) || index === closedIndex) continue
      next[index > closedIndex ? index - 1 : index] = value
    }
    readonlyByPage.value = next
  }

  // 进入只读 / 切页 / 暂停 / 停止直播时清理未发送输入
  watch(isReadonly, (readonly) => {
    if (readonly) clearPending()
  })

  watch(
    () => options.pageIndex(),
    () => clearPending()
  )

  watch(
    () => options.streaming.value,
    (streaming) => {
      if (!streaming) clearPending()
    }
  )

  watch(
    () => options.paused.value,
    (paused) => {
      if (paused) clearPending()
    }
  )

  onUnmounted(clearPending)

  return {
    isReadonly,
    isWorkflowLocked,
    isPageUserReadonly,
    canInteract,
    setReadonly,
    toggleReadonly,
    notifyPageClosed,
    handleMove,
    handleClick,
    handleWheel,
    handleText,
    handleKey
  }
}
