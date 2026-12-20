#!/usr/bin/env node
/**
 * 构建期拉取「进行中 + 最近开奖」详情页 URL 清单，供 sitemap / og 使用。
 *
 * 数据源固定为只读查询容器（默认 http://localhost:23336），**禁止**打 23333 生产爬虫；
 * 翻页串行、失败降级为空清单，绝不阻塞构建（SEO 是弱依赖）。
 *
 * 产物：src/config/seo-details.generated.json
 *   { generatedAt: ISO 秒, records: [{ loc, lastmod, group, month }] }
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const API = (process.env.SEO_QUERY_API ?? 'http://localhost:23336').replace(/\/+$/, '')
const LIMIT = Math.max(1, Math.min(3000, Number(process.env.SEO_DETAIL_LIMIT ?? 2000)))
const PAGE_SIZE = 50
const OUT = join(process.cwd(), 'src', 'config', 'seo-details.generated.json')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function getJson(path, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(8000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const body = await res.json()
      if (body?.code !== 0) throw new Error(`业务码 ${body?.code}: ${body?.msg ?? ''}`)
      return body.data
    } catch (error) {
      if (i === retries) {
        console.warn(`[seo-details] 请求失败（降级）${path}: ${error?.message ?? error}`)
        return null
      }
      await sleep(300 * (i + 1))
    }
  }
  return null
}

const toMonth = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'unknown' : date.toISOString().slice(0, 7)
}

const toLastmod = (value) => {
  if (!value) return new Date().toISOString().slice(0, 10)
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? new Date().toISOString().slice(0, 10) : date.toISOString().slice(0, 10)
}

const records = new Map()
const add = (loc, lastmod, group, active) => {
  if (!loc || records.has(loc)) return
  records.set(loc, {
    loc,
    lastmod: toLastmod(lastmod),
    group,
    active: !!active
  })
}

// 1) 进行中（开奖窗口 72h）：key = official / reserve / charge
{
  let page = 1
  let total = 0
  while (records.size < LIMIT && page <= 20) {
    const data = await getJson(
      `/api/v1/lottery_database/bili/GetUpcomingLottery?page_num=${page}&page_size=${PAGE_SIZE}&within_hours=72`
    )
    if (!data || !Array.isArray(data.items)) break
    total = Number(data.total ?? data.items.length)
    for (const item of data.items) {
      const id = item.lottery_id ?? item.lottery_id_str
      if (id == null) continue
      add(`/app/lot-data/card-detail?id=${id}`, item.raw?.updated_at ?? item.raw?.created_at, `card-${item.key ?? 'other'}`, true)
      if (records.size >= LIMIT) break
    }
    if (page * PAGE_SIZE >= total) break
    page++
    await sleep(120)
  }
  console.log(`[seo-details] 进行中抽奖：累计 ${total} 条，已收 ${records.size}`)
}

// 2) 最近收录（30 天）：官方 / 预约抽奖 + 第三方动态
{
  let page = 1
  let done = false
  while (records.size < LIMIT && page <= 40 && !done) {
    const data = await getJson(
      `/api/v1/lottery_database/bili/GetAllLottery?page_num=${page}&page_size=${PAGE_SIZE}&created_at_preset=30d`
    )
    if (!data) break
    for (const item of data.official_lottery ?? []) {
      add(`/app/lot-data/card-detail?id=${item.lottery_id ?? item.lottery_id_str}`, item.created_at, 'card-official', false)
    }
    for (const item of data.reserve_lottery ?? []) {
      add(`/app/lot-data/card-detail?id=${item.lottery_id ?? item.lottery_id_str}`, item.created_at, 'card-reserve', false)
    }
    for (const item of data.common_lottery ?? []) {
      add(`/app/lot-data/others-dyn-detail?dynId=${item.dynId}`, item.created_at, 'others-dyn', false)
    }
    const largest = Math.max(
      (data.official_lottery ?? []).length,
      (data.reserve_lottery ?? []).length,
      (data.common_lottery ?? []).length
    )
    if (largest < PAGE_SIZE) done = true
    page++
    await sleep(120)
  }
  console.log(`[seo-details] 最近收录：已收 ${records.size}`)
}

const list = [...records.values()]
  .sort((a, b) => Number(b.active) - Number(a.active) || b.lastmod.localeCompare(a.lastmod))
  .slice(0, LIMIT)
  .map(({ active, ...rest }) => ({ ...rest, month: toMonth(rest.lastmod) }))

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(
  OUT,
  `${JSON.stringify({ generatedAt: new Date().toISOString(), records: list }, null, 2)}\n`,
  'utf8'
)
console.log(`[seo-details] 已写入 ${OUT}：${list.length} 条（上限 ${LIMIT}）`)
