/**
 * 管理端 crawler 构建配置 API（be-message `/api/v1/crawler/admin/build`）。
 *
 * 目前管理一项：前端 `nuxt generate` 阶段的 SSR 取数目标 `api_target`。
 * crawler 侧 `/prerender/config` 无鉴权且网关不转发，统一经 be-message 的
 * AdminUser 代理读写；值持久化在 crawler 的 `runtime/prerender_config.json`，
 * 与 LLM 配置同目录，构建脚本直接读该文件。
 *
 * 新接口尚未进入 hey-api 生成产物，按项目惯例先手写 client 调用
 * （同 `crawler_push_api.ts`），SDK 更新后可平滑替换。
 */
import { client } from '@/api/community/hey-api/client.gen'
import { request, requestOk } from '@/api/http'

const BASE = '/api/v1/crawler/admin/build/prerender'

export interface CrawlerPrerenderConfig {
  api_target: string
}

/** 读取当前配置（失败返回 null，错误提示由统一请求层弹出）。 */
export async function fetchCrawlerPrerenderConfig(): Promise<CrawlerPrerenderConfig | null> {
  return request<CrawlerPrerenderConfig | null>(
    () => client.get({ url: BASE }),
    null,
    { errorMessage: '读取预渲染配置失败' }
  )
}

/** 保存配置；空串表示回退到构建默认值。下次构建生效。 */
export async function saveCrawlerPrerenderConfig(
  apiTarget: string
): Promise<boolean> {
  return requestOk(
    () =>
      client.put({
        url: BASE,
        body: { api_target: apiTarget },
        headers: { 'Content-Type': 'application/json' }
      }),
    {
      errorMessage: '保存预渲染配置失败',
      showSuccessToast: true,
      successMessage: '已保存，下次构建生效'
    }
  )
}
