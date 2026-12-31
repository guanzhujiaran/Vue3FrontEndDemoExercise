/**
 * 工作流触发方式（manual / cron / random）展示与配置读取工具。
 *
 * 定时（cron）与每日随机（random）二选一：
 * - cron：trigger_config = { cron: '分 时 日 月 周' }
 * - random：trigger_config = { random_scope: 'full_day' | 'morning' | 'afternoon' | 'evening' | 'custom',
 *                              start_hour?, end_hour? }（仅 custom 带小时字段）
 * 后端解析与校验见 RPA-Browser/app/services/execution/workflow_scheduler.py。
 */

export type RandomScope = 'full_day' | 'morning' | 'afternoon' | 'evening' | 'custom'

/** trigger_config 中一次性手动指定下次运行时间的键（与后端 MANUAL_NEXT_RUN_CONFIG_KEY 对齐） */
export const MANUAL_NEXT_RUN_CONFIG_KEY = 'manual_next_run'

/** 手动指定下次运行时间必须晚于当前时间的分钟数（与后端 MANUAL_NEXT_RUN_MIN_MINUTES 对齐） */
export const MIN_NEXT_RUN_MINUTES = 5

export interface RandomScopeOption {
  value: RandomScope
  /** 下拉选项文案 */
  label: string
  /** 卡片 / 标签里用的简称 */
  shortLabel: string
  startHour?: number
  endHour?: number
}

export const RANDOM_SCOPE_OPTIONS: RandomScopeOption[] = [
  {
    value: 'full_day',
    label: '全日随机（00:00-24:00）',
    shortLabel: '全天',
    startHour: 0,
    endHour: 24,
  },
  {
    value: 'morning',
    label: '上午随机（06:00-12:00）',
    shortLabel: '上午',
    startHour: 6,
    endHour: 12,
  },
  {
    value: 'afternoon',
    label: '下午随机（12:00-18:00）',
    shortLabel: '下午',
    startHour: 12,
    endHour: 18,
  },
  {
    value: 'evening',
    label: '晚上随机（18:00-24:00）',
    shortLabel: '晚上',
    startHour: 18,
    endHour: 24,
  },
  {
    value: 'custom',
    label: '自定义时间段',
    shortLabel: '自定义',
  },
]

const RANDOM_SCOPE_MAP: Record<string, RandomScopeOption> = Object.fromEntries(
  RANDOM_SCOPE_OPTIONS.map((option) => [option.value, option])
)

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function asHour(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 24
    ? value
    : null
}

export interface RandomWindow {
  scope: RandomScope
  startHour: number
  endHour: number
}

/** 解析 trigger_config 中的随机时间段；缺失或非法返回 null */
export function randomWindowOf(
  config: Record<string, unknown> | null | undefined
): RandomWindow | null {
  const scope = config?.random_scope
  if (typeof scope !== 'string') return null
  const preset = RANDOM_SCOPE_MAP[scope]
  if (!preset) return null
  if (preset.value !== 'custom' && preset.startHour !== undefined && preset.endHour !== undefined) {
    return { scope: preset.value, startHour: preset.startHour, endHour: preset.endHour }
  }
  const startHour = asHour(config?.start_hour)
  const endHour = asHour(config?.end_hour)
  if (startHour === null || endHour === null || startHour >= endHour) return null
  return { scope: 'custom', startHour, endHour }
}

/** 随机时间段的中文描述，例如「上午随机（06:00-12:00）」 */
export function describeRandomWindow(window: RandomWindow | null): string {
  if (!window) return '未配置'
  if (window.scope === 'custom') {
    return `自定义时间段（${pad2(window.startHour)}:00-${pad2(window.endHour)}:00）`
  }
  return RANDOM_SCOPE_MAP[window.scope]?.label || '自定义'
}

export function isScheduledTrigger(triggerType: string | null | undefined): boolean {
  return triggerType === 'cron' || triggerType === 'random'
}

/** 调度方式的中文简称：定时 / 随机 / 手动 */
export function scheduleKindText(triggerType: string | null | undefined): '定时' | '随机' | '手动' {
  if (triggerType === 'cron') return '定时'
  if (triggerType === 'random') return '随机'
  return '手动'
}

/** 触发方式标签文案（卡片 / 列表 / 详情共用） */
export function triggerScheduleText(item: {
  trigger_type: string
  trigger_config: Record<string, unknown> | null
}): string {
  if (item.trigger_type === 'cron') {
    const cron = item.trigger_config?.cron
    return `定时（${typeof cron === 'string' && cron.trim() ? cron : '未配置'}）`
  }
  if (item.trigger_type === 'random') {
    const window = randomWindowOf(item.trigger_config)
    if (!window) return '随机（未配置）'
    const range = `${pad2(window.startHour)}:00-${pad2(window.endHour)}:00`
    const option = RANDOM_SCOPE_MAP[window.scope]
    const label = window.scope === 'custom' ? range : `${option?.shortLabel || '自定义'} ${range}`
    return `随机（${label}）`
  }
  return '手动'
}

/** 触发配置是否合法（与后端 is_schedulable 判定对齐） */
export function hasValidScheduleConfig(item: {
  trigger_type: string
  trigger_config: Record<string, unknown> | null
}): boolean {
  if (item.trigger_type === 'cron') {
    const cron = item.trigger_config?.cron
    return typeof cron === 'string' && cron.trim().length > 0
  }
  if (item.trigger_type === 'random') {
    return randomWindowOf(item.trigger_config) !== null
  }
  return true
}

/** 下次运行时间是否为一次性手动指定（执行后后端自动清除标记） */
export function isManualNextRun(config: Record<string, unknown> | null | undefined): boolean {
  return typeof config?.[MANUAL_NEXT_RUN_CONFIG_KEY] === 'string'
    && Boolean(String(config[MANUAL_NEXT_RUN_CONFIG_KEY]).trim())
}

/** 下次运行时间统一展示为「YYYY-MM-DD HH:mm」（本地时间，分钟粒度） */
export function formatNextRunTime(t: string | null | undefined): string {
  if (!t) return '-'
  const date = new Date(t)
  if (Number.isNaN(date.getTime())) return '-'
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} `
    + `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/** 下次运行时间的相对描述，方便一眼看出还有多久 */
export function formatNextRunRelative(t: string | null | undefined, nowMs: number): string {
  if (!t) return ''
  const diffMs = new Date(t).getTime() - nowMs
  if (Number.isNaN(diffMs)) return ''
  if (diffMs <= 0) return '已到期，待补跑'
  const totalMinutes = Math.floor(diffMs / 60_000)
  if (totalMinutes < 1) return '不到 1 分钟后'
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60
  if (days > 0) return hours > 0 ? `约 ${days} 天 ${hours} 小时后` : `约 ${days} 天后`
  if (hours > 0) return `约 ${hours} 小时 ${minutes} 分钟后`
  return `约 ${minutes} 分钟后`
}

/** 把本地 Date 转成无时区的 ISO 字符串（YYYY-MM-DDTHH:mm:00），与后端 naive datetime 口径一致 */
export function formatLocalIsoDateTime(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T`
    + `${pad2(date.getHours())}:${pad2(date.getMinutes())}:00`
}

/**
 * 前端生成随机下次运行时间（不调用后端随机接口，提交与手动设置共用同一接口）
 *
 * - 随机工作流且窗口有效：在「now + minMinutesAhead」之后的今日剩余窗口 / 明日完整窗口
 *   按分钟数加权均匀抽取（与后端 pick_random_run_time 口径一致）；
 * - 其他情况（定时工作流 / 随机窗口未配置）：在未来 24 小时内随机抽取。
 * 返回时间严格晚于 now + minMinutesAhead，且分钟粒度。
 */
export function pickRandomNextRunTime(
  config: Record<string, unknown> | null | undefined,
  minMinutesAhead = MIN_NEXT_RUN_MINUTES,
  now = new Date(),
): Date | null {
  const minuteMs = 60_000
  const earliestMs = Math.floor((now.getTime() + minMinutesAhead * minuteMs) / minuteMs) * minuteMs + minuteMs
  const window = randomWindowOf(config)
  if (!window) {
    const spanMinutes = 24 * 60
    return new Date(earliestMs + Math.floor(Math.random() * spanMinutes) * minuteMs)
  }

  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayStart = dayStart.getTime() + window.startHour * 60 * minuteMs
  const todayEnd = dayStart.getTime() + window.endHour * 60 * minuteMs
  const tomorrowStart = todayStart + 24 * 60 * minuteMs
  const tomorrowEnd = todayEnd + 24 * 60 * minuteMs

  const todayFrom = Math.max(todayStart, earliestMs)
  const todayMinutes = todayFrom < todayEnd ? Math.floor((todayEnd - todayFrom) / minuteMs) : 0
  const tomorrowMinutes = Math.floor((tomorrowEnd - tomorrowStart) / minuteMs)
  const total = todayMinutes + tomorrowMinutes
  if (total <= 0) return null

  const pick = Math.floor(Math.random() * total)
  const pickedMs = pick < todayMinutes
    ? todayFrom + pick * minuteMs
    : tomorrowStart + (pick - todayMinutes) * minuteMs
  return new Date(pickedMs)
}
