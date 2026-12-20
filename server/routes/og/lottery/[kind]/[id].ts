/**
 * 活动专属分享图（SVG）。
 *
 * 为什么不用 nuxt-og-image 的运行时渲染：`ogImage.zeroRuntime: true` 是本站静态约束；
 * 这里由独立 Nitro 路由按活动取数并输出 SVG，配合长缓存（s-maxage 1 天 + SWR 7 天），
 * 同一活动只渲染一次，满足「可缓存、不能每请求实时渲染」。
 *
 * 数据源固定为只读查询容器（runtimeConfig.ssrApiTarget），不打 23333 生产爬虫。
 */
// 显式导入：Nitro 产物里 server route 的 `$fetch` 不会自动注入，缺了会在 try/catch 里静默降级
import { $fetch } from 'ofetch'

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

const clip = (value: string, max: number): string =>
  value.length > max ? `${value.slice(0, max)}…` : value

interface DetailItem {
  title?: string
  authorName?: string
  dynContent?: string
  lottery_time?: number | string | null
  extra_info?: { prize_names?: string[] | null; lottery_time?: string | null } | null
  first_prize_cmt?: string
  raw?: { first_prize_cmt?: string; updated_at?: string }
  [key: string]: unknown
}

export default defineEventHandler(async (event) => {
  const kind = getRouterParam(event, 'kind') === 'dyn' ? 'dyn' : 'card'
  const id = String(getRouterParam(event, 'id') ?? '')
  const base = String(useRuntimeConfig(event).ssrApiTarget ?? '').replace(/\/+$/, '')

  let item: DetailItem | null = null
  if (id && base) {
    const path =
      kind === 'card'
        ? `/api/v1/lottery_database/bili/GetLotteryDetail?lottery_id=${encodeURIComponent(id)}`
        : `/api/v1/lottery_database/bili/GetOthersLotDynDetail?dyn_id=${encodeURIComponent(id)}`
    try {
      const resp = await $fetch<{ code?: number; data?: DetailItem }>(`${base}${path}`, {
        timeout: 5000
      })
      if (resp?.code === 0 && resp.data) item = resp.data
    } catch {
      // 取数失败仍出图（只显示 id），避免分享链接返回非图片状态码
    }
  }

  const raw = (item?.raw ?? {}) as Record<string, unknown>
  const title = clip(
    String(item?.title ?? raw.first_prize_cmt ?? item?.first_prize_cmt ?? '').replace(/\s+/g, ' ').trim() ||
      'B站抽奖活动',
    46
  )
  const author = clip(
    String(
      item?.authorName ??
        (raw.sender_uid != null ? `UID ${raw.sender_uid}` : 'B站用户')
    )
      .replace(/\s+/g, ' ')
      .trim(),
    24
  )
  const prizes = item?.extra_info?.prize_names ?? []
  const firstPrize = String(raw.first_prize_cmt ?? '').trim()
  const prize = clip(
    prizes.length
      ? prizes.slice(0, 3).join('、')
      : firstPrize || String(item?.dynContent ?? '').replace(/\s+/g, ' ').trim() || '奖品见原动态',
    48
  )
  const ts = item?.lottery_time ?? raw.lottery_time
  const timeText =
    typeof ts === 'number' && Number.isFinite(ts)
      ? new Date(ts * 1000).toISOString().slice(0, 16).replace('T', ' ')
      : item?.extra_info?.lottery_time || '开奖时间见原动态'

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f172a"/>
      <stop offset="1" stop-color="#1e3a5f"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="48" y="48" width="1104" height="534" rx="28" fill="#ffffff" fill-opacity="0.06"/>
  <text x="92" y="140" fill="#7dd3fc" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="30">B站抽奖活动详情</text>
  <text x="92" y="232" fill="#ffffff" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="56" font-weight="bold">${esc(title)}</text>
  <text x="92" y="316" fill="#fbbf24" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="34">奖品：${esc(prize)}</text>
  <text x="92" y="384" fill="#e2e8f0" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="30">开奖时间：${esc(timeText)}</text>
  <text x="92" y="440" fill="#cbd5e1" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="28">UP 主：${esc(author)}</text>
  <text x="92" y="536" fill="#94a3b8" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="26">BiliExplosion · 独立的非官方第三方 B 站公开抽奖数据工具</text>
</svg>`

  setHeader(event, 'Content-Type', 'image/svg+xml; charset=utf-8')
  // 缓存优先：同一活动只渲染一次；CDN 可按 s-maxage 命中，浏览器按 max-age 命中
  setHeader(event, 'Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800')
  return svg
})
