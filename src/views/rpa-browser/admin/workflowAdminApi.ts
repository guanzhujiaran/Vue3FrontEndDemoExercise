/**
 * 工作流管理端（root 专属）接口封装。
 *
 * 后端新增的管理端工作流接口尚未进入 hey-api 生成的 SDK（需重新生成 openapi 后才会出现），
 * 故这里沿用项目既有做法——直接使用底层 `client` 以 URL 透传（同 WorkflowManagement 的 JSON 导入）。
 * 所有接口均以 root 身份访问，后端 `require_root` 强制校验。
 */
import { client } from '@/api/browser/hey-api/client.gen'
import type { BusinessResponse } from '@/utils/businessHandler'

const BASE = '/api/admin/rpa/workflow'
const JSON_HEADERS = { 'Content-Type': 'application/json' }

/** 管理端工作流列表项（附带作者 mid） */
export interface AdminWorkflowItem {
  id: number
  workflow_id: number
  /** 工作流作者 mid（后端已字符串化） */
  mid: string
  name: string
  custom_action_id: string | null
  description: string
  browser_id: number | null
  trigger_type: string
  trigger_config: Record<string, unknown> | null
  is_enabled: boolean
  is_public: boolean
  is_verified: boolean
  likes_count: number
  forks_count: number
  last_run_at: string | null
  last_run_status: string | null
  /** 上次运行成功步骤数（无资源记录时展示「成功 N 步」） */
  last_run_success_count?: number
  /** 上次运行步骤总数（用于区分「历史无快照」与「0 步」） */
  last_run_total?: number
  /** 上次运行处理的资源总数（>0 = 批量循环口径） */
  last_run_resource_total?: number
  /** 上次运行资源成功数（= 成功循环轮次） */
  last_run_resource_success?: number
  next_run_at: string | null
  /** 是否已被管理端下架封禁（作者不可自行恢复） */
  is_banned?: boolean
  ban_reason?: string
  /** 封禁时间（秒级时间戳） */
  banned_at?: number | null
  banned_by?: string | null
  created_at: string | null
  updated_at: string | null
}

export interface AdminWorkflowListResult {
  page: number
  per_page: number
  total: number
  items: AdminWorkflowItem[]
}

export interface AdminWorkflowListParams {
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

/** 封禁 / 解封结果（与动作管理端共用结构） */
export interface WorkflowContentBanResult {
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

export interface AdminWorkflowRunItem {
  id: number
  run_id: string
  workflow_id: number
  browser_id: number
  trigger_source: string
  status: string
  total: number
  success_count: number
  failed_count: number
  execution_id: string
  error_message: string | null
  duration_ms: number
  started_at: string | null
  finished_at: string | null
  /** 资源口径（>0 = 批量循环，展示「成功循环 N 轮」） */
  resource_total?: number
  resource_success?: number
}

type Resp<T> = Promise<BusinessResponse<T>>

/** 全量工作流列表（跨作者，支持名称/作者/可见性/启停筛选与排序） */
export function listWorkflowsAdmin(body: AdminWorkflowListParams): Resp<AdminWorkflowListResult> {
  return client.post({
    url: `${BASE}/list`,
    body,
    headers: JSON_HEADERS
  }) as unknown as Resp<AdminWorkflowListResult>
}

/** 启用 / 停用任意工作流 */
export function setWorkflowEnabledAdmin(id: number, is_enabled: boolean): Resp<unknown> {
  return client.post({
    url: `${BASE}/set-enabled`,
    body: { id, is_enabled },
    headers: JSON_HEADERS
  }) as unknown as Resp<unknown>
}

/** 删除任意工作流 */
export function deleteWorkflowAdmin(id: number): Resp<{ message?: string }> {
  return client.post({
    url: `${BASE}/delete`,
    body: { id },
    headers: JSON_HEADERS
  }) as unknown as Resp<{ message?: string }>
}

/** 查询任意工作流的运行记录（最新在前） */
export function listWorkflowRunsAdmin(
  workflowId: number,
  page: number,
  perPage: number
): Resp<{ items: AdminWorkflowRunItem[]; total: number }> {
  return client.post({
    url: `${BASE}/runs`,
    body: { workflow_id: workflowId, page, per_page: perPage },
    headers: JSON_HEADERS
  }) as unknown as Resp<{ items: AdminWorkflowRunItem[]; total: number }>
}

/** 下架封禁工作流（原因必填，默认通知作者；会同时摘除定时任务） */
export function banWorkflowAdmin(
  workflowId: number,
  reason: string,
  notify = true
): Resp<WorkflowContentBanResult> {
  return client.post({
    url: `${BASE}/ban`,
    body: { workflow_id: workflowId, reason, notify },
    headers: JSON_HEADERS
  }) as unknown as Resp<WorkflowContentBanResult>
}

/** 解除工作流封禁（恢复启用，公开需作者重新申请） */
export function unbanWorkflowAdmin(
  workflowId: number,
  reason = '',
  notify = true
): Resp<WorkflowContentBanResult> {
  return client.post({
    url: `${BASE}/unban`,
    body: { workflow_id: workflowId, reason, notify },
    headers: JSON_HEADERS
  }) as unknown as Resp<WorkflowContentBanResult>
}
