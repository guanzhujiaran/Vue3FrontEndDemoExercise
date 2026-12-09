/**
 * 报错 / 反馈管理端接口封装（be-message `/api/v1/message/feedback/admin/*`）。
 *
 * 2.73.0 起反馈统一由 be-message 管理，原 RPA `/api/admin/rpa/feedback/*` 已下线；
 * 本文件复用重新生成的 hey-api `FeedbackService`，不再手拼 URL。
 * 鉴权由后端 `MsgAdminUser` 强制校验（root 或 msg_admin 管理员）。
 *
 * 约定：mid 一律用**数字字符串**传递 / 接收，避免前端大整数精度问题。
 */
import { FeedbackService } from '@/api/community/hey-api'
import type {
  FeedbackAdminCreateRequest,
  FeedbackAdminDeleteResp,
  FeedbackAdminItem,
  FeedbackAdminListRequest,
  FeedbackAdminListResp,
  FeedbackAdminUpdateRequest,
  FeedbackCategory,
  FeedbackContext,
  FeedbackStatus
} from '@/api/community/hey-api'
import type { BusinessResponse } from '@/utils/businessHandler'

/** 反馈处理状态 */
export type AdminFeedbackStatus = FeedbackStatus

/** 反馈分类 */
export type AdminFeedbackCategory = FeedbackCategory

/** 报错上下文（与后端 FeedbackContext 结构一致） */
export type AdminFeedbackContext = FeedbackContext

/** 管理端反馈项（全字段） */
export type AdminFeedbackItem = FeedbackAdminItem

/** 管理端反馈列表筛选参数 */
export type AdminFeedbackListParams = FeedbackAdminListRequest

/** 管理端反馈列表结果 */
export type AdminFeedbackListResult = FeedbackAdminListResp

/** 管理端补录请求 */
export type AdminFeedbackCreatePayload = FeedbackAdminCreateRequest

/** 管理端更新请求（未传字段保持不变；mid 传 null 表示游客） */
export type AdminFeedbackUpdatePayload = FeedbackAdminUpdateRequest

/** 批量删除结果 */
export type AdminFeedbackDeleteResult = FeedbackAdminDeleteResp

type Resp<T> = Promise<BusinessResponse<T>>

/** 全量反馈列表（跨提交者，含游客），支持状态 / 分类 / 提交者 / 关键词筛选 */
export function listFeedbacksAdmin(
  body: AdminFeedbackListParams
): Resp<AdminFeedbackListResult> {
  return FeedbackService.listFeedbacksAdminApiV1MessageFeedbackAdminListPost({
    body
  }) as unknown as Resp<AdminFeedbackListResult>
}

/** 管理端手工补录一条反馈 */
export function createFeedbackAdmin(
  body: AdminFeedbackCreatePayload
): Resp<AdminFeedbackItem> {
  return FeedbackService.createFeedbackAdminApiV1MessageFeedbackAdminCreatePost({
    body
  }) as unknown as Resp<AdminFeedbackItem>
}

/** 更新一条反馈（状态置 resolved / ignored 时后端自动记录处理人与时间） */
export function updateFeedbackAdmin(
  body: AdminFeedbackUpdatePayload
): Resp<AdminFeedbackItem> {
  return FeedbackService.updateFeedbackAdminApiV1MessageFeedbackAdminUpdatePost({
    body
  }) as unknown as Resp<AdminFeedbackItem>
}

/** 删除反馈（单条 / 勾选批量共用） */
export function deleteFeedbacksAdmin(
  reportIds: string[]
): Resp<AdminFeedbackDeleteResult> {
  return FeedbackService.deleteFeedbackAdminApiV1MessageFeedbackAdminDeletePost({
    body: { report_ids: reportIds }
  }) as unknown as Resp<AdminFeedbackDeleteResult>
}
