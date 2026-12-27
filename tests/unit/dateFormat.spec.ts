import { describe, expect, it } from 'vitest'
import { formatDuration } from '@/utils/dateFormat'

describe('formatDuration：时长统一按时间进制显示', () => {
  it('毫秒输入按秒 / 分钟 / 小时 / 天进位', () => {
    expect(formatDuration(0)).toBe('0秒')
    expect(formatDuration(320)).toBe('320毫秒')
    expect(formatDuration(999.4)).toBe('999毫秒')
    expect(formatDuration(999.6)).toBe('1秒')
    expect(formatDuration(30_000)).toBe('30秒')
    expect(formatDuration(100_000)).toBe('1分钟40秒')
    expect(formatDuration(120_000)).toBe('2分钟')
    expect(formatDuration(3_661_000)).toBe('1小时1分钟1秒')
    expect(formatDuration(90_061_000)).toBe('1天1小时1分钟1秒')
  })

  it('秒输入与毫秒输入结果一致', () => {
    expect(formatDuration(30, 's')).toBe('30秒')
    expect(formatDuration(100, 's')).toBe('1分钟40秒')
    expect(formatDuration(0.32, 's')).toBe('320毫秒')
    expect(formatDuration(3661, 's')).toBe('1小时1分钟1秒')
  })

  it('负数保留负号，非法值返回占位符', () => {
    expect(formatDuration(-30_000)).toBe('-30秒')
    expect(formatDuration(-100, 's')).toBe('-1分钟40秒')
    expect(formatDuration(-0.001, 's')).toBe('-1毫秒')
    expect(formatDuration(-0.0001, 's')).toBe('0秒')
    expect(formatDuration(null)).toBe('-')
    expect(formatDuration(undefined)).toBe('-')
    expect(formatDuration(Number.NaN)).toBe('-')
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe('-')
  })
})
