import { FeedbackService } from '@/api/community/hey-api'
import type {
  FeedbackContext,
  FeedbackItem,
  FeedbackListResp,
  FeedbackSubmitRequest,
  FeedbackSubmitResp
} from '@/api/community/hey-api'
import { authHeaders } from '@/api/http'
import {
  businessHandler,
  type BusinessHandlerResult,
  type BusinessResponse
} from '@/utils/businessHandler'

/**
 * RPA「提交报错 / 反馈」接口封装（be-message `/api/v1/message/feedback/submit|list`）。
 *
 * 2.73.0 起反馈统一由 be-message 管理（RPA-Browser 的 `/browser/feedback/*`
 * 已下线），本文件复用重新生成的 hey-api `FeedbackService`，不再手拼 URL。
 *
 * 鉴权：提交接口**允许未登录**（后端 OptionalUser）。登录态由网关注入的请求头决定，
 * 前端 `authHeaders()` 只占位、不携带真实 mid；游客提交时后端 mid 为 null。
 */

export type FeedbackSubmitPayload = FeedbackSubmitRequest

export type {
  FeedbackContext,
  FeedbackItem,
  FeedbackListResp,
  FeedbackSubmitResp
}

type Resp<T> = Promise<BusinessResponse<T>>

/** 提交一条报错 / 反馈（落库 + 实时推送站长，未登录也可提交） */
export function submitFeedback(
  payload: FeedbackSubmitPayload
): Promise<BusinessHandlerResult<FeedbackSubmitResp>> {
  return businessHandler<FeedbackSubmitResp>(
    FeedbackService.submitFeedbackApiV1MessageFeedbackSubmitPost({
      body: payload,
      headers: authHeaders()
    }) as unknown as Resp<FeedbackSubmitResp>,
    {
      successMessage: '',
      errorMessage: '提交反馈失败',
      showSuccessToast: false,
    }
  )
}

/** 查询当前用户自己的反馈列表（分页；需登录） */
export function listFeedback(params: {
  page: number
  per_page: number
}): Promise<BusinessHandlerResult<FeedbackListResp>> {
  return businessHandler<FeedbackListResp>(
    FeedbackService.listMyFeedbackApiV1MessageFeedbackListPost({
      body: params,
      headers: authHeaders()
    }) as unknown as Resp<FeedbackListResp>,
    {
      successMessage: '',
      errorMessage: '获取反馈列表失败',
      showSuccessToast: false,
    }
  )
}
