import { describe, expect, it } from 'vitest'
import {
  buildCronExpression,
  describeCronExpression,
  nextCronRuns,
  parseCronExpression,
  tryMatchCronSchedule,
  validateCronExpression,
  type CronSchedule,
} from '@/utils/rpa/cron'

/** 本地时间 → `YYYY-MM-DD HH:mm`，避免断言依赖时区格式化 */
function formatLocal(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 2026-01-01 00:00（周四） */
const BASE = new Date(2026, 0, 1, 0, 0, 0)

describe('cron 解析与图形化模板互转', () => {
  it('识别每天固定时间', () => {
    expect(tryMatchCronSchedule('0 9 * * *')).toEqual({
      kind: 'daily',
      hour: 9,
      minute: 0,
    })
    expect(describeCronExpression('0 9 * * *')).toBe('每天 09:00 执行')
  })

  it('识别每 N 分钟 / 每 N 小时', () => {
    expect(tryMatchCronSchedule('*/5 * * * *')).toEqual({ kind: 'minutes', interval: 5 })
    expect(describeCronExpression('*/5 * * * *')).toBe('每 5 分钟执行一次')
    expect(tryMatchCronSchedule('0 */2 * * *')).toEqual({
      kind: 'hours',
      interval: 2,
      minute: 0,
    })
    expect(describeCronExpression('*/1 * * * *')).toBe('每分钟执行一次')
  })

  it('识别每周（周字段按 apscheduler 语义 0=周一）', () => {
    expect(tryMatchCronSchedule('0 9 * * 0,2')).toEqual({
      kind: 'weekly',
      hour: 9,
      minute: 0,
      weekdays: [0, 2],
    })
    expect(describeCronExpression('0 9 * * 0,2')).toBe('每周一、周三 09:00 执行')
  })

  it('识别每月指定日期', () => {
    expect(tryMatchCronSchedule('30 8 1,15 * *')).toEqual({
      kind: 'monthly',
      hour: 8,
      minute: 30,
      days: [1, 15],
    })
    expect(describeCronExpression('30 8 1,15 * *')).toBe('每月 1、15 日 08:30 执行')
  })

  it('图形化模板生成的表达式能被反向识别', () => {
    const cases: CronSchedule[] = [
      { kind: 'minutes', interval: 15 },
      { kind: 'hours', interval: 3, minute: 5 },
      { kind: 'daily', hour: 21, minute: 30 },
      { kind: 'weekly', hour: 7, minute: 0, weekdays: [2, 4] },
      { kind: 'monthly', hour: 12, minute: 0, days: [28] },
    ]
    for (const schedule of cases) {
      expect(tryMatchCronSchedule(buildCronExpression(schedule))).toEqual(schedule)
    }
  })

  it('支持英文缩写与区间步长', () => {
    expect(parseCronExpression('0 9 * jan-mar mon-fri').months).toEqual([1, 2, 3])
    expect(parseCronExpression('0 9 * jan-mar mon-fri').weekdays).toEqual([0, 1, 2, 3, 4])
    expect(parseCronExpression('0-30/10 * * * *').minutes).toEqual([0, 10, 20, 30])
  })

  it('日期字段的 last 表示当月最后一天', () => {
    const fields = parseCronExpression('0 9 last * *')
    expect(fields.lastDayOfMonth).toBe(true)
    // last 不在图形化模板内，回落到自定义描述
    expect(tryMatchCronSchedule('0 9 last * *')).toBeNull()
    expect(describeCronExpression('0 9 last * *')).toBe('每月最后一天 09:00 执行')
  })
})

describe('cron 校验', () => {
  it('段数不足报错', () => {
    expect(validateCronExpression('0 9 * *')).toContain('5 段')
  })

  it('周字段 7 给出周日写法提示', () => {
    expect(validateCronExpression('0 9 * * 7')).toContain('周日请写 6')
  })

  it('不支持 ? 语法', () => {
    expect(validateCronExpression('0 9 ? * *')).toContain('?')
  })

  it('无法预览但可能有语法可交给服务端', () => {
    // 周字段的未知名称：前端不认，但表达式形状合法，交给服务端判定
    expect(validateCronExpression('0 9 * * lst')).toBe('')
  })
})

describe('接下来 N 次运行时间', () => {
  it('每天 09:00', () => {
    const runs = nextCronRuns('0 9 * * *', 3, BASE)
    expect(runs.map(formatLocal)).toEqual([
      '2026-01-01 09:00',
      '2026-01-02 09:00',
      '2026-01-03 09:00',
    ])
  })

  it('每 5 分钟（从下一分钟开始）', () => {
    const runs = nextCronRuns('*/5 * * * *', 3, BASE)
    expect(runs.map(formatLocal)).toEqual(['2026-01-01 00:05', '2026-01-01 00:10', '2026-01-01 00:15'])
  })

  it('每周一 09:00（0=周一）', () => {
    const runs = nextCronRuns('0 9 * * 0', 2, BASE)
    expect(runs.map(formatLocal)).toEqual(['2026-01-05 09:00', '2026-01-12 09:00'])
  })

  it('每月 1、15 日 08:30', () => {
    const runs = nextCronRuns('30 8 1,15 * *', 3, BASE)
    expect(runs.map(formatLocal)).toEqual([
      '2026-01-01 08:30',
      '2026-01-15 08:30',
      '2026-02-01 08:30',
    ])
  })

  it('月末最后一天', () => {
    const runs = nextCronRuns('0 9 last * *', 2, BASE)
    expect(runs.map(formatLocal)).toEqual(['2026-01-31 09:00', '2026-02-28 09:00'])
  })

  it('永不触发的表达式返回空数组而不是死循环', () => {
    expect(nextCronRuns('0 9 30 2 *', 3, BASE)).toEqual([])
  })
})
