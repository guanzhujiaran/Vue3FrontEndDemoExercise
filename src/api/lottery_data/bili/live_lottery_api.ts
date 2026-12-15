/**
 * 直播抽奖落库数据（biliopusdb.t_live_lottery）API 封装。
 *
 * 数据由 crawler 的直播抽奖爬虫按直播间采集并写入，按
 * ``lottery_type + lottery_id`` 去重；本文件只做薄封装与类型投影，
 * 接口函数统一来自 hey-api 生成的 `V1BiliService`。
 */
import { V1BiliService } from '@/api/bili_lottery_data/hey-api'
import type { RootObject } from '@/models/api/base_model'

/** 抽奖类型：与后端 ``t_live_lottery.lottery_type`` 一致 */
export type LiveLotteryType =
  | 'gold_box'
  | 'anchor'
  | 'red_pocket'
  | 'popular_red_pocket'

/** 列表条目（时间均为秒级 Unix 时间戳） */
export interface LiveLotteryItem {
  id: number
  lottery_type: LiveLotteryType | string
  lottery_id: number
  lottery_id_str: string
  room_id: number
  room_id_str: string
  title: string | null
  status: number
  start_time: number
  end_time: number
  gift_id: number
  gift_name: string | null
  award_name: string | null
  sender_uid: number
  sender_uid_str: string
  sender_name: string | null
  first_seen_at: number
  last_seen_at: number
  /** 以下字段由后端从 raw_json 透出（奖品图 / 数量 / 金额 / 参与条件） */
  award_num: number
  award_image: string | null
  /** 人均金额（元）：仅天选时刻 / 普通红包有值 */
  award_amount: number | null
  require_type: number
  require_value: number
  require_text: string | null
  join_type: number
  gift_num: number
  danmu: string | null
  ruid: number
  award_users: Array<{ uid: number; uname: string; face: string; level: number }>
}

export interface LiveLotteryListResp {
  items: LiveLotteryItem[]
  total: number
}

export interface LiveLotteryTypeStat {
  lottery_type: string
  total: number
}

export interface LiveLotteryStatsResp {
  rows: LiveLotteryTypeStat[]
  total: number
  generated_at: number
}

export interface LiveLotteryListParams {
  pageNum?: number
  pageSize?: number
  lotteryType?: LiveLotteryType | ''
  roomId?: number | null
  status?: number | null
  keyword?: string
  sortBy?: 'id' | 'start_time' | 'end_time' | 'first_seen_at' | 'last_seen_at'
  sortOrder?: 'asc' | 'desc'
}

class LiveLotteryApi {
  /** 直播抽奖列表（默认按最近采集时间倒序） */
  async list(
    params: LiveLotteryListParams = {}
  ): Promise<RootObject<LiveLotteryListResp>> {
    const res =
      await V1BiliService.getLiveLotteryListApiV1LotteryDatabaseBiliGetLiveLotteryListGet({
        query: {
          page_num: params.pageNum ?? 1,
          page_size: params.pageSize ?? 20,
          lottery_type: params.lotteryType || null,
          room_id: params.roomId ?? null,
          status: params.status ?? null,
          keyword: params.keyword || null,
          sort_by: params.sortBy ?? 'last_seen_at',
          sort_order: params.sortOrder ?? 'desc',
          t: Date.now()
        }
      })
    return res as unknown as RootObject<LiveLotteryListResp>
  }

  /** 按抽奖类型聚合的记录数（前端筛选标签用） */
  async stats(): Promise<RootObject<LiveLotteryStatsResp>> {
    const res =
      await V1BiliService.getLiveLotteryStatsApiV1LotteryDatabaseBiliGetLiveLotteryStatsGet({
        query: { t: Date.now() }
      })
    return res as unknown as RootObject<LiveLotteryStatsResp>
  }
}

export const liveLotteryApi = new LiveLotteryApi()

export default liveLotteryApi
