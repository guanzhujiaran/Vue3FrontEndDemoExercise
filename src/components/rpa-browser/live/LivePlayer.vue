<script setup lang="ts">
import { computed, onUnmounted, ref, watch, type ComponentPublicInstance, type PropType } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlayerControls } from '@/composables/usePlayerControls'
import LiveCenterPlayButton from '@/components/rpa-browser/live/LiveCenterPlayButton.vue'
import LiveOverlay from '@/components/rpa-browser/live/LiveOverlay.vue'
import LivePlayerTopbar from '@/components/rpa-browser/live/LivePlayerTopbar.vue'
import LivePlayerControlBar from '@/components/rpa-browser/live/LivePlayerControlBar.vue'
import type { StreamQualityLevelEnum } from '@/api/browser/hey-api'
import type {
  LiveMouseButton,
  LiveOverlayState,
  LiveQualityOption,
  LiveSessionState,
  LiveViewerInfo,
  LiveWebrtcStatus
} from '@/models/rpa_browser/live_stream'

/**
 * 直播画面（播放器）
 *
 * 只做展示与交互上抛：拉流 / 重连 / 清晰度等逻辑都在父组件的 `useLiveStream` 里。
 * 交互参考 B 站直播播放器：未开播显示中央大播放按钮，播放中由控制条控制，
 * **工具栏不再放「启动直播」按钮**。
 */
const props = defineProps({
  /**
   * 挂载 / 卸载 <video> 元素的回调：父组件据此拿到元素（建流时要往它上面挂 srcObject）。
   *
   * 用回调而不是传 ref：模板里顶层 ref 会被自动解包，传不成 ref 对象。
   */
  bindVideo: { type: Function as PropType<(el: HTMLVideoElement | null) => void>, required: true },
  streaming: { type: Boolean, default: false },
  webrtcStatus: { type: String as PropType<LiveWebrtcStatus>, default: 'disconnected' },
  paused: { type: Boolean, default: false },
  autoDegraded: { type: Boolean, default: false },
  qualityOptions: { type: Array as PropType<LiveQualityOption[]>, default: () => [] },
  qualityLevel: { type: String as PropType<StreamQualityLevelEnum>, default: 'high' },
  effectiveLevelLabel: { type: String, default: '' },
  settingQuality: { type: Boolean, default: false },
  togglingPause: { type: Boolean, default: false },
  viewerCount: { type: Number, default: 0 },
  viewers: { type: Array as PropType<LiveViewerInfo[]>, default: () => [] },
  activeStreamsCount: { type: Number, default: 0 },
  sessionState: {
    type: Object as PropType<LiveSessionState>,
    default: () => ({ suspended: false, closingSoon: false, idleSeconds: null, closingCountdown: null, pinned: false })
  },
  uploadSpeed: { type: String, default: '0' },
  downloadSpeed: { type: String, default: '0' },
  /** 能否开播（浏览器会话已连接且未在启动中） */
  canPlay: { type: Boolean, default: true },
  /** 启动 / 恢复中（中央按钮转圈） */
  busy: { type: Boolean, default: false },
  /** 当前是否只读（不向页面发送鼠标操作） */
  inputReadonly: { type: Boolean, default: true },
  /** 强制只读（监管观看不可切换） */
  inputForcedReadonly: { type: Boolean, default: false }
})

const emit = defineEmits<{
  (e: 'start'): void
  (e: 'stop'): void
  (e: 'resume'): void
  (e: 'toggle-pause'): void
  (e: 'live-move', x: number, y: number): void
  (e: 'live-click', x: number, y: number, button: LiveMouseButton): void
  (e: 'live-wheel', deltaX: number, deltaY: number): void
  (e: 'live-text', text: string): void
  (e: 'live-key', key: string): void
  (e: 'set-quality', level: StreamQualityLevelEnum): void
}>()

const { t } = useI18n()

const screenRef = ref<HTMLElement | null>(null)
const videoRef = ref<HTMLVideoElement | null>(null)
/** 隐藏键盘捕获层：点击画面后聚焦它，负责接收键盘 / 输入法 / 粘贴事件 */
const keyboardCaptureRef = ref<HTMLTextAreaElement | null>(null)
/** 本次按压是否从交互层开始：避免从控制条拖到画面上松开时误触发页面点击 */
const pointerDownInOverlay = ref(false)
/** 清晰度菜单 / 观看者弹层展开期间必须钉住控制层，否则鼠标移过去时控制条会淡出 */
const isQualityMenuOpen = ref(false)
const isViewersPopoverOpen = ref(false)

const { showControls, isFullscreen, handleScreenMouseMove, handleScreenMouseLeave, toggleFullscreen, keepControlsAlive } =
  usePlayerControls({
    screenRef,
    pinned: () =>
      props.paused || !props.streaming || isQualityMenuOpen.value || isViewersPopoverOpen.value
  })

/** 是否曾经播过：用于区分「从未开播」与「直播已停止」两种空态文案 */
const hasPlayed = ref(false)
watch(
  () => props.streaming,
  (streaming) => {
    if (streaming) hasPlayed.value = true
  }
)

/** 覆盖层状态（互斥） */
const overlayState = computed<LiveOverlayState>(() => {
  if (!props.streaming && props.sessionState.suspended) return 'suspended'
  if (!props.streaming && props.sessionState.closingSoon) return 'closing'
  if (props.webrtcStatus === 'connecting') return 'connecting'
  if (!props.streaming) return hasPlayed.value ? 'stopped' : 'idle'
  return 'none'
})

/** 中央大播放按钮：未开播 → 启动直播；已暂停 → 继续播放 */
const centerButtonVisible = computed(
  () => overlayState.value === 'idle' || overlayState.value === 'stopped' || (props.streaming && props.paused)
)

const centerButtonTitle = computed(() =>
  props.streaming && props.paused ? t('rpa.resumePausedStream') : t('rpa.startLive')
)

const handleCenterButtonClick = () => {
  if (props.streaming && props.paused) {
    emit('toggle-pause')
    return
  }
  emit('start')
}

/** 是否允许在画面上直接操作页面（直播中、未暂停、非只读且非强制只读） */
const interactive = computed(
  () => props.streaming && !props.paused && !props.inputReadonly && !props.inputForcedReadonly
)

watch(interactive, (enabled) => {
  if (!enabled) {
    pointerDownInOverlay.value = false
    dropPendingText()
  }
})

/** 把 <video> 元素回传给父组件（卸载时为 null） */
const onVideoRef = (el: Element | ComponentPublicInstance | null) => {
  const video = (el as HTMLVideoElement | null) ?? null
  videoRef.value = video
  props.bindVideo(video)
}

/** DOM_DELTA_LINE / DOM_DELTA_PAGE 换算为像素（与浏览器滚轮口径对齐） */
const normalizeWheelDelta = (delta: number, mode: number): number => {
  if (mode === 1) return delta * 16
  if (mode === 2) return delta * 400
  return delta
}

/**
 * 把视口坐标换算为视频内容区域的归一化坐标（0~1）。
 *
 * `<video>` 使用 object-contain，可能存在上下 / 左右黑边；只映射实际画面区域，
 * 黑边上的点击 / 移动直接忽略。坐标归一化后由后端按页面真实视口折算 CSS 像素，
 * 与采集分辨率 / 清晰度档位无关。
 */
const toNormalizedPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
  const video = videoRef.value
  if (!video) return null
  const intrinsicWidth = video.videoWidth
  const intrinsicHeight = video.videoHeight
  if (!intrinsicWidth || !intrinsicHeight) return null

  const rect = video.getBoundingClientRect()
  if (!rect.width || !rect.height) return null

  const scale = Math.min(rect.width / intrinsicWidth, rect.height / intrinsicHeight)
  const contentWidth = intrinsicWidth * scale
  const contentHeight = intrinsicHeight * scale
  if (contentWidth <= 0 || contentHeight <= 0) return null

  const offsetX = rect.left + (rect.width - contentWidth) / 2
  const offsetY = rect.top + (rect.height - contentHeight) / 2
  const localX = clientX - offsetX
  const localY = clientY - offsetY
  if (localX < 0 || localY < 0 || localX > contentWidth || localY > contentHeight) return null

  return {
    x: Math.min(1, Math.max(0, localX / contentWidth)),
    y: Math.min(1, Math.max(0, localY / contentHeight))
  }
}

const handleInteractionMove = (event: MouseEvent) => {
  if (!interactive.value) return
  const point = toNormalizedPoint(event.clientX, event.clientY)
  if (!point) return
  emit('live-move', point.x, point.y)
}

/** 鼠标按键：0=左键 / 1=中键 / 2=右键（用 mouseup 统一覆盖三种按键） */
const toMouseButton = (button: number): LiveMouseButton => {
  if (button === 2) return 'right'
  if (button === 1) return 'middle'
  return 'left'
}

const handleInteractionDown = (event: MouseEvent) => {
  if (!interactive.value) return
  event.preventDefault()
  pointerDownInOverlay.value = true
  // 聚焦隐藏捕获层，确保键盘 / 输入法组合事件落在视频画面上
  keyboardCaptureRef.value?.focus({ preventScroll: true })
}

const handleInteractionClick = (event: MouseEvent) => {
  if (!interactive.value || !pointerDownInOverlay.value) return
  pointerDownInOverlay.value = false
  const point = toNormalizedPoint(event.clientX, event.clientY)
  if (!point) return
  emit('live-click', point.x, point.y, toMouseButton(event.button))
}

const handleInteractionLeave = () => {
  pointerDownInOverlay.value = false
}

const handleInteractionWheel = (event: WheelEvent) => {
  if (!interactive.value) return
  const deltaX = normalizeWheelDelta(event.deltaX, event.deltaMode)
  const deltaY = normalizeWheelDelta(event.deltaY, event.deltaMode)
  if (deltaX === 0 && deltaY === 0) return
  emit('live-wheel', deltaX, deltaY)
}

// ── 键盘输入转发 ──
const SPECIAL_KEYS = new Set([
  'Enter',
  'Escape',
  'Backspace',
  'Delete',
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Insert'
])

let textBuffer = ''
let textTimer: number | null = null

const dropPendingText = () => {
  if (textTimer !== null) {
    window.clearTimeout(textTimer)
    textTimer = null
  }
  textBuffer = ''
}

const flushPendingText = () => {
  if (textTimer !== null) {
    window.clearTimeout(textTimer)
    textTimer = null
  }
  if (!textBuffer) return
  const text = textBuffer
  textBuffer = ''
  if (interactive.value) emit('live-text', text)
}

const queueText = (char: string) => {
  textBuffer += char
  if (textTimer === null) {
    textTimer = window.setTimeout(() => {
      textTimer = null
      flushPendingText()
    }, 20)
  }
}

const isReservedShortcut = (event: KeyboardEvent): boolean => {
  const key = event.key.toLowerCase()
  if ((event.ctrlKey || event.metaKey) && (key === 'l' || key === 'r')) return true
  if (event.key === 'F5' && !event.ctrlKey && !event.metaKey) return true
  if (
    event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
  ) {
    return true
  }
  return false
}

const normalizeKeyName = (key: string): string => {
  if (key === ' ') return 'Space'
  if (key.length === 1) return key.toUpperCase()
  return key
}

const buildKeyCombo = (event: KeyboardEvent): string => {
  const modifiers: string[] = []
  if (event.ctrlKey) modifiers.push('Control')
  if (event.altKey) modifiers.push('Alt')
  if (event.shiftKey) modifiers.push('Shift')
  if (event.metaKey) modifiers.push('Meta')
  const keyName = normalizeKeyName(event.key)
  return [...modifiers, keyName].join('+')
}

let isComposing = false

const handleCaptureKeydown = (event: KeyboardEvent) => {
  if (!interactive.value) return
  if (event.defaultPrevented || event.isComposing) return
  if (isReservedShortcut(event)) return

  const key = event.key
  if (key === 'Control' || key === 'Shift' || key === 'Alt' || key === 'Meta') return

  // Ctrl/Cmd+V 交给 paste 事件处理（把剪贴板文本作为 text 键入，避免依赖远程剪贴板）
  if ((event.ctrlKey || event.metaKey) && !event.altKey && key.toLowerCase() === 'v') {
    return
  }

  // 组合键（Ctrl/Cmd/Alt）：直接按 Playwright 组合键语法发送
  if (event.ctrlKey || event.metaKey || event.altKey) {
    flushPendingText()
    emit('live-key', buildKeyCombo(event))
    event.preventDefault()
    return
  }

  // 可打印字符（含 Shift+字符）：合并为 text 键入，支持输入法组合
  if (key.length === 1) {
    queueText(key)
    event.preventDefault()
    return
  }

  // 功能键（Enter / Backspace / 方向键 / F1~F12 等）
  if (SPECIAL_KEYS.has(key) || /^F([1-9]|1[0-2])$/.test(key)) {
    flushPendingText()
    emit('live-key', event.shiftKey ? buildKeyCombo(event) : key)
    event.preventDefault()
  }
}

const handleCaptureInput = (event: Event) => {
  if (isComposing) return
  const target = event.target as HTMLTextAreaElement | null
  if (!target) return
  if (target.value) {
    const text = target.value
    target.value = ''
    queueText(text)
  }
}

const handleCompositionStart = () => {
  isComposing = true
}

const handleCompositionEnd = (event: CompositionEvent) => {
  isComposing = false
  const target = event.target as HTMLTextAreaElement | null
  if (target) target.value = ''
  if (!interactive.value) return
  if (event.data) queueText(event.data)
}

const handlePaste = (event: ClipboardEvent) => {
  if (!interactive.value) return
  const text = event.clipboardData?.getData('text') ?? ''
  if (text) queueText(text)
}

onUnmounted(() => {
  dropPendingText()
})
</script>

<template>
  <div
    ref="screenRef"
    class="live-player relative flex-1 overflow-hidden bg-black"
    @mousemove="handleScreenMouseMove"
    @mouseleave="handleScreenMouseLeave"
  >
    <video
      :ref="onVideoRef"
      class="live-player__video h-full w-full object-contain"
      :class="props.streaming && !showControls && !interactive ? 'cursor-none' : 'cursor-default'"
      autoplay
      playsinline
    ></video>

    <!-- 直播画面直接交互层：仅可操作状态下存在，盖在视频上、控制条 / 顶栏 / 覆盖层之下 -->
    <div
      v-if="interactive"
      class="live-player__interaction absolute inset-0 cursor-default outline-none"
      @mousedown="handleInteractionDown"
      @mousemove="handleInteractionMove"
      @mouseup="handleInteractionClick"
      @mouseleave="handleInteractionLeave"
      @wheel.prevent="handleInteractionWheel"
      @contextmenu.prevent
      @auxclick.prevent
    ></div>

    <!-- 隐藏键盘捕获层：点击画面后聚焦，接收键盘 / 输入法 / 粘贴事件 -->
    <textarea
      v-if="interactive"
      ref="keyboardCaptureRef"
      class="live-player__keyboard-capture pointer-events-none absolute top-0 left-0 h-8 w-40 resize-none opacity-0 outline-none"
      aria-hidden="true"
      tabindex="-1"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      @keydown="handleCaptureKeydown"
      @input="handleCaptureInput"
      @compositionstart="handleCompositionStart"
      @compositionend="handleCompositionEnd"
      @paste.prevent="handlePaste"
    ></textarea>

    <LivePlayerTopbar
      v-if="props.streaming"
      :visible="showControls"
      :paused="props.paused"
      :auto-degraded="props.autoDegraded"
      :effective-level-label="props.effectiveLevelLabel"
      :viewer-count="props.viewerCount"
      :viewers="props.viewers"
      :session-pinned="props.sessionState.pinned"
      :upload-speed="props.uploadSpeed"
      :download-speed="props.downloadSpeed"
      :active-streams-count="props.activeStreamsCount"
      @viewers-open="isViewersPopoverOpen = true; keepControlsAlive()"
      @viewers-close="isViewersPopoverOpen = false; keepControlsAlive()"
    />

    <LivePlayerControlBar
      v-if="props.streaming"
      :visible="showControls"
      :paused="props.paused"
      :toggling-pause="props.togglingPause"
      :quality-options="props.qualityOptions"
      :quality-level="props.qualityLevel"
      :effective-level-label="props.effectiveLevelLabel"
      :setting-quality="props.settingQuality"
      :is-fullscreen="isFullscreen"
      :viewer-count="props.viewerCount"
      @toggle-pause="emit('toggle-pause')"
      @set-quality="(level) => emit('set-quality', level)"
      @toggle-fullscreen="toggleFullscreen()"
      @stop="emit('stop')"
      @quality-menu-visible="(visible) => { isQualityMenuOpen = visible; keepControlsAlive() }"
    />

    <LiveOverlay
      :state="overlayState"
      :idle-seconds="props.sessionState.idleSeconds"
      :closing-countdown="props.sessionState.closingCountdown"
      :busy="props.busy"
      @resume="emit('resume')"
    />

    <!-- 中央大播放按钮：未开播 → 启动直播；已暂停 → 继续播放。
         放在覆盖层之后，保证它盖在空态 / 已停止遮罩之上可点击。 -->
    <LiveCenterPlayButton
      v-if="centerButtonVisible"
      :title="centerButtonTitle"
      :disabled="!props.canPlay"
      :loading="props.busy"
      @click="handleCenterButtonClick"
    />

    <!-- 用户暂停态：后端已停止出帧，画面停留在最后一帧。只压一层淡遮罩，
         pointer-events-none 保证控制条与中央按钮仍可点击。 -->
    <div
      v-if="props.streaming && props.paused"
      class="live-player__paused-mask pointer-events-none absolute inset-0 bg-black/25"
    ></div>
  </div>
</template>
