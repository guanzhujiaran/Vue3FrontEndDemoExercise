/**
 * 动作管理端（root 专属）接口封装。
 *
 * 后端新增的管理端动作接口尚未进入 hey-api 生成的 SDK（需重新生成 openapi 后才会出现），
 * 故沿用项目既有做法——直接使用底层 `client` 以 URL 透传（同 workflowAdminApi.ts）。
 * 所有接口均以 root 身份访问，后端 `require_root` 强制校验。
 */
import { client } from '@/api/browser/hey-api/client.gen'
import type { BusinessResponse } from '@/utils/businessHandler'

const BASE = '/api/admin/rpa/action'
const JSON_HEADERS = { 'Content-Type': 'application/json' }

/** 管理端动作列表项（附带作者 mid 与封禁状态） */
export interface AdminActionItem {
  id: number
  /** 动作业务主键（雪花 int，前端以字符串处理避免精度丢失时请自行 String()） */
  action_id: number
  /** 动作作者 mid（后端已字符串化） */
  mid: string
  name: string
  version: string
  content_hash: string
  action_type: string
  description: string
  icon_series: number
  icon_id: number
  steps_count: number
  tags: string[]
  is_enabled: boolean
  is_public: boolean
  /** 是否已被管理端下架封禁（作者不可自行恢复） */
  is_banned: boolean
  ban_reason: string
  /** 封禁时间（秒级时间戳） */
  banned_at: number | null
  banned_by: string | null
  likes_count: number
  reports_count: number
  is_verified: boolean
  forks_count: number
  forked_from_id: number | null
  /** 创建时间（秒级时间戳） */
  created_at: number | null
  /** 更新时间（秒级时间戳） */
  updated_at: number | null
}

export interface AdminActionListResult {
  page: number
  per_page: number
  total: number
  items: AdminActionItem[]
}

export interface AdminActionListParams {
  page: number
  per_page: number
  name?: string
  mid?: number
  is_public?: boolean
  is_enabled?: boolean
  is_banned?: boolean
  sort_by?: string
  sort_order?: string
}

/** 动作详情（管理端：含 steps 与参数定义，用于巡检内容） */
export interface AdminActionDetail {
  action_id: number
  name: string
  version: string
  content_hash: string
  action_type: string
  description: string
  mid: string
  parameters_schema: unknown[]
  steps: unknown[]
  tags: string[]
  is_enabled: boolean
  is_public: boolean
  is_banned: boolean
  ban_reason: string
  banned_at: number | null
  banned_by: string | null
  likes_count: number
  reports_count: number
  is_verified: boolean
  forks_count: number
  forked_from_id: number | null
  created_at: string | null
  updated_at: string | null
}

/** 封禁 / 解封结果（动作与工作流共用结构） */
export interface ContentBanResult {
  target_type: 'action' | 'workflow'
  target_id: number
  mid: string
  name: string
  is_banned: boolean
  is_enabled: boolean
  is_public: boolean
  ban_reason: string
  banned_at: number | null
  banned_by: string | null
  /** 站内通知是否发送成功（RPC 未连接时为 false） */
  notified: boolean
}

type Resp<T> = Promise<BusinessResponse<T>>

/** 全量动作列表（跨作者，支持名称/作者/可见性/启停/封禁筛选与排序） */
export function listActionsAdmin(body: AdminActionListParams): Resp<AdminActionListResult> {
  return client.post({
    url: `${BASE}/list`,
    body,
    headers: JSON_HEADERS
  }) as unknown as Resp<AdminActionListResult>
}

/** 任意动作详情（含 steps） */
export function getActionAdmin(actionId: number): Resp<AdminActionDetail> {
  return client.post({
    url: `${BASE}/get`,
    body: { action_id: actionId },
    headers: JSON_HEADERS
  }) as unknown as Resp<AdminActionDetail>
}

/** 下架封禁动作（原因必填，默认通知作者） */
export function banActionAdmin(
  actionId: number,
  reason: string,
  notify = true
): Resp<ContentBanResult> {
  return client.post({
    url: `${BASE}/ban`,
    body: { action_id: actionId, reason, notify },
    headers: JSON_HEADERS
  }) as unknown as Resp<ContentBanResult>
}

/** 解除动作封禁（恢复启用，公开需作者重新申请） */
export function unbanActionAdmin(
  actionId: number,
  reason = '',
  notify = true
): Resp<ContentBanResult> {
  return client.post({
    url: `${BASE}/unban`,
    body: { action_id: actionId, reason, notify },
    headers: JSON_HEADERS
  }) as unknown as Resp<ContentBanResult>
}
