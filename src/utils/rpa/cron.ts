/**
 * cron 表达式工具（5 段：分 时 日 月 周）—— 仅用于前端**预览**。
 *
 * 语义必须与后端一致：后端用 apscheduler 3.x 的
 * `CronTrigger(minute, hour, day, month, day_of_week)` 解析
 * （见 `RPA-Browser/app/services/execution/workflow_scheduler.py`）。
 * 由此有两点与标准 crontab 不同，界面上必须提示用户：
 * 1. `day_of_week` 数字 0～6 对应 **周一～周日**（apscheduler 语义），
 *    标准 crontab 的 `0=周日` / `7=周日` 在这里是错的；
 * 2. `day` 与 `day_of_week` 同时受限时是 **AND**（两个条件都要满足），
 *    标准 crontab 是 OR。
 *
 * 支持：通配符 `*`、步长写法（`*` 后接 `/n`）、单值 `a`、区间 `a-b`、
 * 区间步长（`a-b` 后接 `/n`）、起点步长（`a` 后接 `/n`）、逗号列表、
 * 月份 / 星期英文缩写、日字段的 `last`（当月最后一天）。
 * `?` 等 Quartz 语法后端不接受，这里同样报错。
 */

/** 周字段中文名，下标即表达式里的数字（0=周一 … 6=周日） */
export const CRON_WEEKDAY_LABELS = [
  '周一',
  '周二',
  '周三',
  '周四',
  '周五',
  '周六',
  '周日',
] as const

const MONTH_NAMES: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
}

const WEEKDAY_NAMES: Record<string, number> = {
  mon: 0,
  tue: 1,
  wed: 2,
  thu: 3,
  fri: 4,
  sat: 5,
  sun: 6,
}

/** 语法错误：保存前应当拦截 */
export class CronExpressionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CronExpressionError'
  }
}

/**
 * 语法没问题是「前端预览不支持」（例如 `last fri`）：
 * 后端 apscheduler 可能仍然接受，因此**不阻塞保存**，只是无法给出预览。
 */
export class CronPreviewUnsupportedError extends CronExpressionError {
  constructor(message: string) {
    super(message)
    this.name = 'CronPreviewUnsupportedError'
  }
}

export interface CronFields {
  minutes: number[]
  hours: number[]
  days: number[]
  months: number[]
  /** 0=周一 … 6=周日（apscheduler 语义） */
  weekdays: number[]
  /** 日字段写了 `last`（当月最后一天） */
  lastDayOfMonth: boolean
}

/** 图形化面板能表达的 5 种节奏 */
export interface CronEveryMinutes {
  kind: 'minutes'
  interval: number
}

export interface CronEveryHours {
  kind: 'hours'
  interval: number
  minute: number
}

export interface CronDaily {
  kind: 'daily'
  hour: number
  minute: number
}

export interface CronWeekly {
  kind: 'weekly'
  hour: number
  minute: number
  /** 0=周一 … 6=周日 */
  weekdays: number[]
}

export interface CronMonthly {
  kind: 'monthly'
  hour: number
  minute: number
  days: number[]
}

export type CronSchedule =
  | CronEveryMinutes
  | CronEveryHours
  | CronDaily
  | CronWeekly
  | CronMonthly

interface FieldRule {
  label: string
  min: number
  max: number
  names?: Record<string, number>
  /** 仅「日」字段允许 `last` */
  allowLast?: boolean
}

interface ParsedField {
  values: number[]
  last: boolean
}

function rangeOf(min: number, max: number): number[] {
  const out: number[] = []
  for (let v = min; v <= max; v += 1) out.push(v)
  return out
}

function parseValue(raw: string, rule: FieldRule): number {
  const text = raw.trim().toLowerCase()
  if (!text) throw new CronExpressionError(`${rule.label}字段存在空值`)
  if (/^\d+$/.test(text)) {
    const value = Number(text)
    if (value < rule.min || value > rule.max) {
      if (rule.label === '周' && value === 7) {
        throw new CronExpressionError(
          '周字段 0=周一 … 6=周日（与服务端调度一致），周日请写 6 或 sun'
        )
      }
      throw new CronExpressionError(
        `${rule.label}字段取值 ${value} 超出范围 ${rule.min}-${rule.max}`
      )
    }
    return value
  }
  const named = rule.names?.[text]
  if (named !== undefined) return named
  if (/^[a-z]+$/.test(text)) {
    throw new CronPreviewUnsupportedError(
      `${rule.label}字段的 "${raw}" 暂不支持预览，可保存后由服务端解析`
    )
  }
  throw new CronExpressionError(`${rule.label}字段无法识别 "${raw}"`)
}

function parseStep(raw: string, rule: FieldRule): number {
  if (!/^\d+$/.test(raw)) {
    throw new CronExpressionError(`${rule.label}字段的步长 "${raw}" 必须是正整数`)
  }
  const step = Number(raw)
  if (step < 1) throw new CronExpressionError(`${rule.label}字段的步长必须大于 0`)
  return step
}

function parseField(raw: string, rule: FieldRule): ParsedField {
  const text = raw.trim()
  if (!text) throw new CronExpressionError(`${rule.label}字段不能为空`)
  if (text === '*') return { values: rangeOf(rule.min, rule.max), last: false }
  if (text.includes('?')) {
    throw new CronExpressionError('不支持 "?" 语法，请用 "*" 表示「不限」')
  }

  const values = new Set<number>()
  let last = false

  for (const chunk of text.split(',')) {
    const part = chunk.trim()
    if (!part) throw new CronExpressionError(`${rule.label}字段存在空的列表项`)
    if (part === 'last') {
      if (!rule.allowLast) {
        throw new CronExpressionError(`${rule.label}字段不支持 "last"`)
      }
      last = true
      continue
    }

    const segments = part.split('/')
    if (segments.length > 2) {
      throw new CronExpressionError(`${rule.label}字段的 "${part}" 格式不正确`)
    }
    const rangeText = segments[0] ?? ''
    const stepText = segments[1]
    const step = stepText === undefined ? 1 : parseStep(stepText, rule)

    let start: number
    let end: number
    if (rangeText === '*') {
      start = rule.min
      end = rule.max
    } else if (rangeText.includes('-')) {
      const bounds = rangeText.split('-')
      if (bounds.length !== 2 || !bounds[0] || !bounds[1]) {
        throw new CronExpressionError(`${rule.label}字段的 "${part}" 格式不正确`)
      }
      start = parseValue(bounds[0], rule)
      end = parseValue(bounds[1], rule)
    } else {
      start = parseValue(rangeText, rule)
      // `a/n` 表示「从 a 开始，每 n 一个，直到上限」
      end = stepText === undefined ? start : rule.max
    }

    if (start > end) {
      throw new CronExpressionError(
        `${rule.label}字段的区间 "${part}" 起点大于终点`
      )
    }
    for (let v = start; v <= end; v += step) values.add(v)
  }

  if (values.size === 0 && !last) {
    throw new CronExpressionError(`${rule.label}字段没有有效取值`)
  }
  return {
    values: [...values].sort((a, b) => a - b),
    last,
  }
}

/** 解析 5 段表达式；失败抛 {@link CronExpressionError} */
export function parseCronExpression(expression: string): CronFields {
  const text = expression.trim()
  if (!text) throw new CronExpressionError('cron 表达式不能为空')
  const parts = text.split(/\s+/)
  if (parts.length !== 5) {
    throw new CronExpressionError(
      `cron 表达式需为 5 段（分 时 日 月 周），当前 ${parts.length} 段`
    )
  }
  const [minuteRaw, hourRaw, dayRaw, monthRaw, weekdayRaw] = parts as [
    string,
    string,
    string,
    string,
    string,
  ]
  const minutes = parseField(minuteRaw, { label: '分', min: 0, max: 59 })
  const hours = parseField(hourRaw, { label: '时', min: 0, max: 23 })
  const days = parseField(dayRaw, { label: '日', min: 1, max: 31, allowLast: true })
  const months = parseField(monthRaw, {
    label: '月',
    min: 1,
    max: 12,
    names: MONTH_NAMES,
  })
  const weekdays = parseField(weekdayRaw, {
    label: '周',
    min: 0,
    max: 6,
    names: WEEKDAY_NAMES,
  })

  return {
    minutes: minutes.values,
    hours: hours.values,
    days: days.values,
    months: months.values,
    weekdays: weekdays.values,
    lastDayOfMonth: days.last,
  }
}

/** 校验表达式；返回错误文案，合法返回空串 */
export function validateCronExpression(expression: string): string {
  try {
    parseCronExpression(expression)
    return ''
  } catch (error) {
    if (error instanceof CronPreviewUnsupportedError) return ''
    return error instanceof Error ? error.message : 'cron 表达式不合法'
  }
}

function isFullRange(values: number[], min: number, max: number): boolean {
  if (values.length !== max - min + 1) return false
  return values.every((value, index) => value === min + index)
}

/**
 * 识别「从 min 开始、每隔 step 一个、直到上限」的等差数列。
 * 只认得完整铺满的写法（尾部不足一个 step 也算），避免把 `0,2` 误判成「每 2 小时」。
 */
function detectStep(values: number[], min: number, max: number): number | null {
  if (values.length < 2) return null
  const step = values[1]! - values[0]!
  if (step < 1) return null
  if (values.some((value, index) => value !== min + index * step)) return null
  if (values[values.length - 1]! + step <= max) return null
  return step
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatNumberRanges(values: number[]): string {
  const sorted = [...values].sort((a, b) => a - b)
  const parts: string[] = []
  let cursor = 0
  while (cursor < sorted.length) {
    let end = cursor
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end]! + 1) end += 1
    const length = end - cursor + 1
    if (length >= 3) {
      parts.push(`${sorted[cursor]}-${sorted[end]}`)
    } else {
      for (let i = cursor; i <= end; i += 1) parts.push(String(sorted[i]))
    }
    cursor = end + 1
  }
  const text = parts.join(',')
  return text.length > 40 ? `${text.slice(0, 40)}…` : text
}

function normalizeNumbers(values: number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b)
}

/** 图形化面板 → 5 段表达式 */
export function buildCronExpression(schedule: CronSchedule): string {
  switch (schedule.kind) {
    case 'minutes':
      return schedule.interval <= 1 ? '* * * * *' : `*/${schedule.interval} * * * *`
    case 'hours':
      return `${schedule.minute} ${schedule.interval <= 1 ? '*' : `*/${schedule.interval}`} * * *`
    case 'daily':
      return `${schedule.minute} ${schedule.hour} * * *`
    case 'weekly': {
      const weekdays = normalizeNumbers(schedule.weekdays)
      return `${schedule.minute} ${schedule.hour} * * ${weekdays.length ? weekdays.join(',') : '0'}`
    }
    case 'monthly': {
      const days = normalizeNumbers(schedule.days)
      return `${schedule.minute} ${schedule.hour} ${days.length ? days.join(',') : '1'} * *`
    }
  }
}

/** 表达式 → 图形化面板模型；无法完整映射（含自定义写法）返回 null */
export function matchCronSchedule(fields: CronFields): CronSchedule | null {
  if (fields.lastDayOfMonth) return null
  const daysFull = isFullRange(fields.days, 1, 31)
  const weekdaysFull = isFullRange(fields.weekdays, 0, 6)
  const monthsFull = isFullRange(fields.months, 1, 12)
  if (!monthsFull) return null

  const singleMinute = fields.minutes.length === 1 ? fields.minutes[0]! : null
  const singleHour = fields.hours.length === 1 ? fields.hours[0]! : null

  if (daysFull && weekdaysFull) {
    if (singleMinute !== null) {
      const hourStep = detectStep(fields.hours, 0, 23)
      if (hourStep !== null) {
        return { kind: 'hours', interval: hourStep, minute: singleMinute }
      }
      if (singleHour !== null) {
        return { kind: 'daily', hour: singleHour, minute: singleMinute }
      }
    }
    const minuteStep = detectStep(fields.minutes, 0, 59)
    if (minuteStep !== null) {
      return { kind: 'minutes', interval: minuteStep }
    }
    return null
  }

  if (daysFull && !weekdaysFull && singleMinute !== null && singleHour !== null) {
    return {
      kind: 'weekly',
      hour: singleHour,
      minute: singleMinute,
      weekdays: [...fields.weekdays],
    }
  }

  if (weekdaysFull && !daysFull && singleMinute !== null && singleHour !== null) {
    return {
      kind: 'monthly',
      hour: singleHour,
      minute: singleMinute,
      days: [...fields.days],
    }
  }

  return null
}

/** 表达式 → 图形化面板模型（解析失败返回 null，不抛错） */
export function tryMatchCronSchedule(expression: string): CronSchedule | null {
  try {
    return matchCronSchedule(parseCronExpression(expression))
  } catch {
    return null
  }
}

/** 图形化面板模型 → 中文描述 */
export function describeCronSchedule(schedule: CronSchedule): string {
  switch (schedule.kind) {
    case 'minutes':
      return schedule.interval <= 1
        ? '每分钟执行一次'
        : `每 ${schedule.interval} 分钟执行一次`
    case 'hours':
      return schedule.interval <= 1
        ? `每小时第 ${pad2(schedule.minute)} 分执行`
        : `每 ${schedule.interval} 小时的第 ${pad2(schedule.minute)} 分执行`
    case 'daily':
      return `每天 ${pad2(schedule.hour)}:${pad2(schedule.minute)} 执行`
    case 'weekly': {
      const labels = normalizeNumbers(schedule.weekdays)
        .map((value) => CRON_WEEKDAY_LABELS[value] ?? `周(${value})`)
        .join('、')
      return `每${labels} ${pad2(schedule.hour)}:${pad2(schedule.minute)} 执行`
    }
    case 'monthly': {
      const days = normalizeNumbers(schedule.days).join('、')
      return `每月 ${days} 日 ${pad2(schedule.hour)}:${pad2(schedule.minute)} 执行`
    }
  }
}

/** 表达式 → 中文描述（解析失败会抛错，调用方自行兜底） */
export function describeCronExpression(expression: string): string {
  const schedule = tryMatchCronSchedule(expression)
  if (schedule) return describeCronSchedule(schedule)

  const fields = parseCronExpression(expression)
  if (
    fields.lastDayOfMonth &&
    fields.minutes.length === 1 &&
    fields.hours.length === 1
  ) {
    return `每月最后一天 ${pad2(fields.hours[0]!)}:${pad2(fields.minutes[0]!)} 执行`
  }
  const weekdays = fields.weekdays.map(
    (value) => CRON_WEEKDAY_LABELS[value] ?? String(value)
  )
  return [
    `分 ${formatNumberRanges(fields.minutes)}`,
    `时 ${formatNumberRanges(fields.hours)}`,
    `日 ${fields.lastDayOfMonth ? `last,${formatNumberRanges(fields.days)}` : formatNumberRanges(fields.days)}`,
    `月 ${formatNumberRanges(fields.months)}`,
    `周 ${weekdays.join('、')}`,
  ].join(' · ')
}

const MINUTE_MS = 60_000
/** 预览最多向后找 8 年，覆盖「每年执行一次」这类低频表达式 */
const PREVIEW_LOOKAHEAD_MS = 8 * 366 * 24 * 60 * MINUTE_MS

function isLastDayOfMonth(date: Date): boolean {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate() === date.getDate()
}

function dayMatches(fields: CronFields, date: Date): boolean {
  // JS 的 getDay() 0=周日，apscheduler 的 day_of_week 0=周一
  const weekday = (date.getDay() + 6) % 7
  if (!fields.weekdays.includes(weekday)) return false
  if (fields.lastDayOfMonth && isLastDayOfMonth(date)) return true
  return fields.days.includes(date.getDate())
}

/**
 * 推算接下来 `count` 次运行时刻（按浏览器本地时区，与页面其它时间展示口径一致）。
 *
 * 用「月 → 日 → 时 → 分」逐级跳跃而不是逐分钟死磕，即便表达式很稀疏也能很快给出结果；
 * 8 年内不触发则提前结束（返回条数可能少于 `count`）。
 */
export function nextCronRuns(
  expression: string,
  count = 5,
  from: Date = new Date()
): Date[] {
  const fields = parseCronExpression(expression)
  const runs: Date[] = []
  if (count <= 0 || Number.isNaN(from.getTime())) return runs

  let cursor = Math.floor(from.getTime() / MINUTE_MS) * MINUTE_MS + MINUTE_MS
  const deadline = cursor + PREVIEW_LOOKAHEAD_MS
  while (runs.length < count && cursor <= deadline) {
    const date = new Date(cursor)
    const month = date.getMonth() + 1
    if (!fields.months.includes(month)) {
      cursor = new Date(date.getFullYear(), month, 1).getTime()
      continue
    }
    if (!dayMatches(fields, date)) {
      cursor = new Date(date.getFullYear(), month - 1, date.getDate() + 1).getTime()
      continue
    }
    const hour = date.getHours()
    if (!fields.hours.includes(hour)) {
      cursor = new Date(
        date.getFullYear(),
        month - 1,
        date.getDate(),
        hour + 1
      ).getTime()
      continue
    }
    if (!fields.minutes.includes(date.getMinutes())) {
      cursor += MINUTE_MS
      continue
    }
    runs.push(date)
    cursor += MINUTE_MS
  }
  return runs
}
