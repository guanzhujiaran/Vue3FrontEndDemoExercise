/**
 * 抽奖详情页 SEO 装配（card-detail / others-dyn-detail 共用）。
 *
 * 只做「字段映射」：把规范化后的抽奖数据转成 @nuxtjs/seo 的 PageSeo 输入，
 * 不触发 IO、不写 <head> / JSON-LD script（统一由 useSeoMeta / useSchemaOrg 输出）。
 */
import type { PageSeo } from '@/config/seo.ts'
import { SITE_URL } from '@/config/seo_routes.ts'
import type { NormalizedLottery } from '@/models/api/lottery/lottery_card.ts'

type DetailKind = 'card' | 'dyn'

/** 秒级时间戳 → ISO 8601（schema.org Event.startDate 约定）；非法值返回 null */
const toIso = (seconds: number | null | undefined): string | null => {
  if (seconds == null || !Number.isFinite(Number(seconds))) return null
  const date = new Date(Number(seconds) * 1000)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** 奖品摘要：最多 3 项，避免 description 被长奖品文案稀释 */
const prizeSummary = (data: NormalizedLottery): string => {
  const prizes = (data.prizes ?? [])
    .map((item) => item.description?.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 3)
  return prizes.length ? prizes.join('、') : '奖品以原动态为准'
}

/** 活动专属 OG 图地址（由 Nitro 路由生成，带长缓存，不做每请求实时渲染） */
export const detailOgImage = (kind: DetailKind, id: string): string =>
  `${SITE_URL}/og/lottery/${kind}/${encodeURIComponent(id)}.svg`

/**
 * 构造详情页 SEO 覆盖。数据未就绪时返回 null，由调用方回落到路由级文案。
 */
export function buildLotteryDetailSeo(
  data: NormalizedLottery | null,
  id: string,
  kind: DetailKind
): PageSeo | null {
  if (!data || !id) return null

  const title = data.title?.trim() || 'B站抽奖'
  const displayType = data.displayType || 'B站抽奖'
  const author = data.senderInfo?.name?.trim() || data.authorName?.trim() || 'B站用户'
  const prize = prizeSummary(data)
  const endTime = toIso(data.endTime)
  const timeText = endTime ? endTime.slice(0, 16).replace('T', ' ') : '待公布'
  const url =
    kind === 'card'
      ? `${SITE_URL}/app/lot-data/card-detail?id=${encodeURIComponent(id)}`
      : `${SITE_URL}/app/lot-data/others-dyn-detail?dynId=${encodeURIComponent(id)}`
  const image = detailOgImage(kind, id)
  const headline = `${displayType}：${title}`
  const description = `${displayType}「${title}」由 ${author} 发布，奖品：${prize}；开奖时间：${timeText}。查看参与条件并一键跳转原动态。`

  return {
    title: headline,
    description,
    ogType: 'article',
    ogImage: image,
    schemaOrg: [
      {
        '@type': 'SocialMediaPosting',
        headline,
        articleSection: displayType,
        inLanguage: 'zh-CN',
        url,
        author: { '@type': 'Person', name: author }
      },
      ...(endTime
        ? [
            {
              '@type': 'Event' as const,
              name: headline,
              startDate: endTime,
              description: `${author} 发布的${displayType}，奖品：${prize}`,
              url,
              image,
              performer: { '@type': 'Person' as const, name: author },
              organizer: { '@type': 'Person' as const, name: author }
            }
          ]
        : [])
    ]
  }
}
