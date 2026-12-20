/**
 * 中奖结果解析（名人堂弹窗 / 中奖查询页共用）。
 *
 * 只做纯函数：输入后端 `prize_result`，输出带奖项等级、奖品名、开奖时间与详情页链接的条目。
 * 不触发 IO、不写路由，方便两处复用与单测。
 */
import type { PrizeResult } from '@/models/api/lottery/lottery_prize_result.ts'
import { BiliImg } from '@/assets/img/BiliImg.ts'
import { formatDateTime } from '@/utils/dateFormat.ts'
import { getBiliLotteryResultUrl } from '@/utils/PageOpen/BiliJump.ts'

export type PrizeLevel = 'first' | 'second' | 'third'

export interface ParsedWinnerPrize {
  /** 原始记录（保留供调用方取更多字段） */
  raw: PrizeResult
  /** 奖项等级；'' 表示该 UID 未在这条记录里中奖 */
  level: PrizeLevel | ''
  levelLabel: string
  prizeName: string
  prizeImage: string
  /** 中奖者昵称（同一 UID 在该等级名单里的名字） */
  winnerName: string
  lotteryType: string
  /** 站内抽奖详情页地址；无 lottery_id 时为 null */
  detailUrl: string | null
  /** B 站原抽奖结果页（保留站外入口） */
  biliUrl: string
  lotteryTime: number
  lotteryTimeText: string
}

const LEVEL_LABEL: Record<PrizeLevel, string> = {
  first: '一等奖',
  second: '二等奖',
  third: '三等奖'
}

/** UID 统一按字符串比较：后端名单里可能是 number，前端输入框恒为字符串 */
export const isUidMatch = (uid: number | string | undefined | null, target: string): boolean =>
  uid != null && target !== '' && String(uid) === target

/** 取该 UID 在这条记录中的最高奖项 */
export function getPrizeLevel(prize: PrizeResult, uid: string): PrizeLevel | '' {
  if (prize.lottery_result?.first_prize_result?.some((item) => isUidMatch(item.uid, uid))) {
    return 'first'
  }
  if (prize.lottery_result?.second_prize_result?.some((item) => isUidMatch(item.uid, uid))) {
    return 'second'
  }
  if (prize.lottery_result?.third_prize_result?.some((item) => isUidMatch(item.uid, uid))) {
    return 'third'
  }
  return ''
}

/** 只保留该 UID 中奖的记录（名人堂弹窗原行为） */
export function filterPrizeResults(
  prizeResults: readonly PrizeResult[] | undefined | null,
  uid: string
): PrizeResult[] {
  if (!prizeResults?.length || !uid) return []
  return prizeResults.filter((prize) => getPrizeLevel(prize, uid) !== '')
}

const picksByLevel = (prize: PrizeResult, level: PrizeLevel) => {
  switch (level) {
    case 'first':
      return prize.lottery_result?.first_prize_result ?? []
    case 'second':
      return prize.lottery_result?.second_prize_result ?? []
    case 'third':
      return prize.lottery_result?.third_prize_result ?? []
  }
}

/** 奖项文案：优先取该等级对应的奖品描述，逐级兜底 */
export function getPrizeDescription(prize: PrizeResult, level: PrizeLevel | ''): string {
  if (level === 'second') return prize.second_prize_cmt || prize.first_prize_cmt || '无描述'
  if (level === 'third') return prize.third_prize_cmt || prize.second_prize_cmt || prize.first_prize_cmt || '无描述'
  return prize.first_prize_cmt || prize.second_prize_cmt || prize.third_prize_cmt || '无描述'
}

/** 奖品图：按等级优先取对应图片，兜底默认图 */
export function getPrizeImage(prize: PrizeResult, level: PrizeLevel | ''): string {
  if (level === 'second') return prize.second_prize_pic || prize.first_prize_pic || BiliImg.ranking.prize_default
  if (level === 'third') return prize.third_prize_pic || prize.second_prize_pic || prize.first_prize_pic || BiliImg.ranking.prize_default
  return prize.first_prize_pic || prize.second_prize_pic || prize.third_prize_pic || BiliImg.ranking.prize_default
}

/** 抽奖类型：1 官方 / 10 预约 / 其余充电 */
export function getLotteryType(prize: PrizeResult): string {
  return prize.business_type === 1
    ? '官方抽奖'
    : prize.business_type === 10
      ? '预约抽奖'
      : '充电抽奖'
}

/** 站内详情链接：lotdata 主键 lottery_id 即 card-detail 的 id */
export function getCardDetailUrl(prize: PrizeResult): string | null {
  if (prize.lottery_id == null || prize.lottery_id === '') return null
  return `/app/lot-data/card-detail?id=${encodeURIComponent(String(prize.lottery_id))}`
}

/** 把一条后端记录解析成展示条目；level 为空表示未中奖（调用方应先过滤） */
export function parseWinnerPrize(prize: PrizeResult, uid: string): ParsedWinnerPrize {
  const level = getPrizeLevel(prize, uid)
  const winner = level ? picksByLevel(prize, level).find((item) => isUidMatch(item.uid, uid)) : undefined
  const biliUrl = getBiliLotteryResultUrl(prize.business_id, prize.business_type)
  return {
    raw: prize,
    level,
    levelLabel: level ? LEVEL_LABEL[level] : '',
    prizeName: getPrizeDescription(prize, level),
    prizeImage: getPrizeImage(prize, level),
    winnerName: String(winner?.name ?? ''),
    lotteryType: getLotteryType(prize),
    detailUrl: getCardDetailUrl(prize),
    biliUrl,
    lotteryTime: Number(prize.lottery_time ?? 0),
    lotteryTimeText: formatDateTime(prize.lottery_time)
  }
}
