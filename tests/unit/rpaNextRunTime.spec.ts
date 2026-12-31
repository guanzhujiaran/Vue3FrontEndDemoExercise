import { describe, expect, it } from 'vitest'
import {
  formatLocalIsoDateTime,
  formatNextRunRelative,
  formatNextRunTime,
  isManualNextRun,
  MANUAL_NEXT_RUN_CONFIG_KEY,
  MIN_NEXT_RUN_MINUTES,
  pickRandomNextRunTime,
} from '@/utils/rpa/trigger'

describe('手动设置下次运行时间：前端随机时间与展示工具', () => {
  it('前端随机时间严格晚于当前时间 5 分钟，且落在随机窗口内', () => {
    const now = new Date(2026, 11, 31, 8, 30, 15)
    const window = { random_scope: 'morning' }
    for (let i = 0; i < 200; i++) {
      const picked = pickRandomNextRunTime(window, MIN_NEXT_RUN_MINUTES, now)
      expect(picked).not.toBeNull()
      expect(picked!.getTime()).toBeGreaterThan(now.getTime() + MIN_NEXT_RUN_MINUTES * 60_000)
      expect(picked!.getSeconds()).toBe(0)
      expect(picked!.getHours()).toBeGreaterThanOrEqual(6)
      expect(picked!.getHours()).toBeLessThan(12)
    }
  })

  it('无随机窗口时在未来 24 小时内生成随机时间', () => {
    const now = new Date(2026, 11, 31, 23, 50, 0)
    const picked = pickRandomNextRunTime(null, MIN_NEXT_RUN_MINUTES, now)
    expect(picked).not.toBeNull()
    expect(picked!.getTime()).toBeGreaterThan(now.getTime() + MIN_NEXT_RUN_MINUTES * 60_000)
    expect(picked!.getTime()).toBeLessThanOrEqual(now.getTime() + 24 * 60 * 60_000)
  })

  it('手动指定标记、本地 ISO 与展示格式正确', () => {
    expect(isManualNextRun({ [MANUAL_NEXT_RUN_CONFIG_KEY]: '2026-12-31T16:30:00' })).toBe(true)
    expect(isManualNextRun({})).toBe(false)
    expect(formatLocalIsoDateTime(new Date(2026, 11, 31, 16, 30, 45))).toBe('2026-12-31T16:30:00')
    expect(formatNextRunTime('2026-12-31T16:30:00')).toBe('2026-12-31 16:30')
    expect(formatNextRunRelative('2026-12-31T16:30:00', new Date(2026, 11, 31, 14, 15, 0).getTime()))
      .toBe('约 2 小时 15 分钟后')
    expect(formatNextRunRelative('2026-12-31T16:30:00', new Date(2026, 11, 31, 17, 0, 0).getTime()))
      .toBe('已到期，待补跑')
  })
})
