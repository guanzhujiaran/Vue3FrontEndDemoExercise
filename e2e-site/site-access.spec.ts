import { test, expect, chromium, type Browser, type Page } from '@playwright/test'
import { SITE_HOST, SITE_ORIGIN, readSiteState, type SiteAccessState } from './helpers/site-dns-pin'

/** 站点可索引页面（与 src/config/seo_routes.ts 的 SEO_INDEXABLE_ROUTES 对齐） */
const SITE_PAGES: ReadonlyArray<{ path: string; title: string }> = [
  { path: '/app/lot-data/home', title: '抽奖首页' },
  { path: '/app/lot-data/scrapy-stat', title: '爬虫状态' },
  { path: '/app/lot-data/bili-atari-ranking', title: 'B站中奖名人堂' },
  { path: '/app/lot-data/bili-data/official', title: '官方抽奖' },
  { path: '/app/lot-data/bili-data/reserve', title: '预约抽奖' },
  { path: '/app/lot-data/bili-data/charge', title: '充电抽奖' },
  { path: '/app/lot-data/bili-data/topic', title: '话题抽奖' },
  { path: '/app/lot-data/bili-data/live', title: '直播抽奖' },
  { path: '/app/samsclub/info', title: '山姆会员店' },
  { path: '/app/rpa-intro', title: 'RPA 功能介绍' },
  { path: '/app/lot-data/bili-data/report', title: '数据报告' },
  { path: '/app/changelog', title: '更新日志' },
  { path: '/app/privacy-policy', title: '隐私政策' },
  { path: '/app/disclaimer', title: '免责声明' },
]

let state: SiteAccessState
let browser: Browser

test.beforeAll(async () => {
  state = readSiteState()
  console.log(
    `[site-access] 使用模式=${state.mode} 解析IP=${state.resolvedIps.join(', ') || '未知'} 说明=${state.note}`
  )
  browser = await chromium.launch({ headless: true, args: state.launchArgs })
})

test.afterAll(async () => {
  await browser?.close()
})

async function withPage(fn: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  try {
    await fn(page)
  } finally {
    await context.close()
  }
}

test('首页可以正常访问并渲染', async () => {
  await withPage(async (page) => {
    const response = await page.goto(`${SITE_ORIGIN}/`, { waitUntil: 'domcontentloaded' })
    expect(response?.status(), '首页 HTTP 状态码').toBe(200)
    expect(response?.url()).toBe(`${SITE_ORIGIN}/`)
    await expect(page).toHaveTitle(/BiliExplosion/)
    await expect(page.locator('h1').first()).toContainText('BiliExplosion')
    await expect(page.locator('a.header-nav__link--leaf[href="/"]:visible').first()).toBeVisible()
  })
})

test('首页关键资源加载正常且无未捕获 JS 错误', async () => {
  await withPage(async (page) => {
    const pageErrors: string[] = []
    const failedResources: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('requestfailed', (request) => {
      const url = new URL(request.url())
      const isSameSite = url.hostname === SITE_HOST
      const isCritical = ['document', 'script', 'stylesheet', 'image', 'font'].includes(request.resourceType())
      if (isSameSite && isCritical) {
        failedResources.push(`${request.resourceType()} ${url.pathname} ${request.failure()?.errorText ?? ''}`)
      }
    })

    const response = await page.goto(`${SITE_ORIGIN}/`, { waitUntil: 'load' })
    expect(response?.status(), '首页 HTTP 状态码').toBe(200)
    expect(pageErrors, '首页未捕获 JS 错误').toEqual([])
    expect(failedResources, '首页同源关键资源加载失败').toEqual([])
  })
})

test('首页通过导航跳转到官方抽奖页', async () => {
  await withPage(async (page) => {
    await page.goto(`${SITE_ORIGIN}/`, { waitUntil: 'domcontentloaded' })
    await page.locator('a.header-nav__link--submenu:visible').first().hover()
    await page.locator('a[href="/app/lot-data/bili-data/official"]:visible').first().click()
    await expect(page).toHaveURL(`${SITE_ORIGIN}/app/lot-data/bili-data/official`)
    await expect(page).toHaveTitle(/官方抽奖/)
    await expect(page.locator('h1').first()).toContainText('官方抽奖')
  })
})

test.describe('站点页面可访问性', () => {
  for (const item of SITE_PAGES) {
    test(`${item.path} 返回 200 且标题正确`, async () => {
      await withPage(async (page) => {
        const response = await page.goto(`${SITE_ORIGIN}${item.path}`, { waitUntil: 'domcontentloaded' })
        expect(response?.status(), `${item.path} HTTP 状态码`).toBe(200)
        await expect(page).toHaveTitle(new RegExp(item.title))
      })
    })
  }
})

test('robots.txt / llms.txt / sitemap_index.xml / favicon.ico 可访问', async () => {
  await withPage(async (page) => {
    const cases: ReadonlyArray<{ path: string; contentType: RegExp; bodyPattern?: RegExp }> = [
      { path: '/robots.txt', contentType: /text\/plain/, bodyPattern: /Sitemap:\s*https:\/\/serena\.dynv6\.net\/sitemap_index\.xml/ },
      { path: '/llms.txt', contentType: /text\/plain/, bodyPattern: /BiliExplosion/ },
      { path: '/sitemap_index.xml', contentType: /xml/, bodyPattern: /<sitemapindex/i },
      { path: '/favicon.ico', contentType: /image\// },
    ]

    for (const item of cases) {
      const response = await page.goto(`${SITE_ORIGIN}${item.path}`, { waitUntil: 'domcontentloaded' })
      expect(response?.status(), `${item.path} HTTP 状态码`).toBe(200)
      expect(response?.headers()['content-type'] ?? '', `${item.path} Content-Type`).toMatch(item.contentType)
      if (item.bodyPattern) {
        expect(await response?.text(), `${item.path} 内容`).toMatch(item.bodyPattern)
      }
    }
  })
})

test('站点访问方式（DNS 固定状态）为可用模式', async () => {
  expect(['direct', 'hosts', 'browser-resolver']).toContain(state.mode)
  if (state.mode !== 'direct') {
    expect(state.fallbackIp).toBe('192.168.81.172')
  }
})
