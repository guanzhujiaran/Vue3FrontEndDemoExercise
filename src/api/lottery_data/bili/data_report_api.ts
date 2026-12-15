/**
 * 数据报告（周报 / 月报）API 封装。
 *
 * 报告由 crawler 定时任务按抽奖数据自动生成，**没有个人作者**，
 * 与用户动态（动态 / 想法）分开：列表与详情都走 crawler 只读查询服务。
 *
 * 接口函数统一来自 hey-api 生成的 `V1BiliService`，本文件只做薄封装与类型投影，
 * 不直接修改生成文件，也不自行拼请求。
 */
import { V1BiliService } from '@/api/bili_lottery_data/hey-api'
import type { RootObject } from '@/models/api/base_model'

/** 报告粒度：周报 / 月报 / 年报 */
export type DataReportPeriodType = 'week' | 'month' | 'year'

/** 正文段落块 */
export interface DataReportBlock {
  heading: string
  paragraphs: string[]
}

/** 报告列表项 */
export interface DataReportItem {
  reportId: number
  periodType: DataReportPeriodType
  /** 统计窗口开始（Unix 秒，含） */
  periodStart: number
  /** 统计窗口结束（Unix 秒，不含） */
  periodEnd: number
  title: string
  summary: string
  /** 生成时间（Unix 秒） */
  createdAt: number
}

/** 报告详情（正文 + 数据快照） */
export interface DataReportDetail extends DataReportItem {
  body: DataReportBlock[]
  stats: Record<string, unknown>
}

/** 列表响应 */
export interface DataReportListResp {
  items: DataReportItem[]
  total: number
  pageNum: number
  pageSize: number
}

export interface DataReportListParams {
  pageNum?: number
  pageSize?: number
  periodType?: DataReportPeriodType
}

class DataReportApi {
  /** 报告列表（按统计窗口倒序） */
  async list(
    params: DataReportListParams = {}
  ): Promise<RootObject<DataReportListResp>> {
    const res = await V1BiliService.getDataReportListApiV1LotteryDatabaseBiliGetDataReportListGet({
      query: {
        page_num: params.pageNum ?? 1,
        page_size: params.pageSize ?? 20,
        period_type: params.periodType ?? null,
        t: Date.now()
      }
    })
    return res as unknown as RootObject<DataReportListResp>
  }

  /** 报告详情（按 reportId） */
  async detail(
    reportId: number | string
  ): Promise<RootObject<DataReportDetail | null>> {
    const res = await V1BiliService.getDataReportDetailApiV1LotteryDatabaseBiliGetDataReportDetailGet({
      query: {
        report_id: Number(reportId),
        t: Date.now()
      }
    })
    return res as unknown as RootObject<DataReportDetail | null>
  }
}

export const dataReportApi = new DataReportApi()

export default dataReportApi
