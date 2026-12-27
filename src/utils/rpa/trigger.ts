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
    const option = RANDOM_SCOPE_MAP[window.scope]
    const label =
      window.scope === 'custom'
        ? `${pad2(window.startHour)}:00-${pad2(window.endHour)}:00`
        : option?.shortLabel || '自定义'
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
