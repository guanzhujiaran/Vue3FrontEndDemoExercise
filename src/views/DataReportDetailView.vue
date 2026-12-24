<script setup lang="ts">
import {
  computed,
  nextTick,
  onActivated,
  onDeactivated,
  onMounted,
  onUnmounted,
  ref,
  watch
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { dataReportApi, type DataReportDetail } from '@/api/lottery_data/bili/data_report_api'
import {
  DATA_REPORT_BIZ_TYPE,
  DATA_REPORT_COMMENT_TYPE
} from '@/stores/lottery_detail'
import { RouteName } from '@/models/router'
import ResourceInteractionBar from '@/components/interaction/ResourceInteractionBar.vue'
import LotteryCommentSection from '@/components/lottery_data/LotteryCommentSection.vue'
import DataReportTrends from '@/components/lottery_data/DataReportTrends.vue'
import DataReportTypeChart from '@/components/lottery_data/DataReportTypeChart.vue'
import ReportGuidePanel from '@/components/editorial/ReportGuidePanel.vue'
import { usePageSeo } from '@/composables/usePageSeo'
import { formatDate, formatMonthDayTime } from '@/utils/dateFormat'
import { LINK_REFERRER_POLICY, LINK_REL } from '@/utils/PageOpen/linkPolicy'
import biliMessage from '@/utils/message'

interface ReportTypeStat {
  businessType: number
  label: string
  count: number
  participants: number
  /** 该类型本期参与人数最高的一场 */
  topLottery?: ReportTopLottery | null
}

interface ReportTopLottery {
  lotteryId: number
  businessType: number
  label: string
  prize: string
  participants: number
  /** B 站开奖结果页（lottery_detail_url 优先） */
  url?: string
}

interface GrandPrize extends ReportTopLottery {
  /** 大模型判定为大奖的理由 */
  reason?: string
}

interface ReportThirdPartyTop {
  dynId: number
  prize: string
  likes: number
  /** B 站动态页 */
  url?: string
}

interface ReportThirdPartyAuthor {
  uid: string
  name: string
  count: number
  likes: number
  spaceUrl?: string
}

interface ReportThirdParty {
  total?: number
  likes?: number
  reposts?: number
  comments?: number
  top?: ReportThirdPartyTop | null
  tops?: ReportThirdPartyTop[]
  authors?: ReportThirdPartyAuthor[]
  unavailable?: boolean
}

interface WinnerRankStat {
  rank: number
  label: string
  count: number
}

interface WinnerMatrixUserPrize {
  prize: string
  rank: string
  lotteryId: number
  /** B 站开奖结果页 */
  url?: string
}

interface WinnerMatrixUser {
  uid: string
  name: string
  count: number
  spaceUrl?: string
  /** 该分类内的中奖记录（最多 10 条） */
  prizes?: WinnerMatrixUserPrize[]
}

interface WinnerMatrixCell {
  businessType: number
  count: number
  /** 该分类下中奖次数最多的用户（最多 5 位） */
  users?: WinnerMatrixUser[]
}

interface WinnerMatrixType {
  businessType: number
  label: string
}

interface WinnerMatrixRow {
  rank: number
  label: string
  cells?: WinnerMatrixCell[]
  total: number
  /** 该奖项等级全部类型的中奖用户 Top5 */
  users?: WinnerMatrixUser[]
}

interface WinnerMatrix {
  types?: WinnerMatrixType[]
  rows?: WinnerMatrixRow[]
  totals?: WinnerMatrixCell[]
  grandTotal?: number
  /** 全部奖项 × 类型的中奖用户 Top5（合计列） */
  grandUsers?: WinnerMatrixUser[]
}

interface WinnerMatrixCellData {
  count: number
  users: WinnerMatrixUser[]
}

interface WinnerMatrixTableRow {
  label: string
  cellMap: Record<number, WinnerMatrixCellData>
  totalCount: number
  totalUsers: WinnerMatrixUser[]
  isTotal?: boolean
}

interface CompareMetrics {
  total: number
  participants: number
  finished: number
  winnerRecords: number
  winnerUsers: number
}

interface ReportCompare {
  prev?: CompareMetrics
  yoy?: CompareMetrics
}

interface DailyTrendPoint {
  date: string
  collected: number
  finished: number
  winners: number
}

interface DrawHeatPoint {
  weekday: number
  hour: number
  count: number
}

interface ReportTrends {
  daily?: DailyTrendPoint[]
  drawHeatmap?: DrawHeatPoint[]
}

interface UpcomingLottery extends ReportTopLottery {
  lotteryTime: number
}

interface UpcomingCalendarDay {
  date: string
  count: number
}

interface ReportUpcoming {
  windowDays?: number
  nextDraws?: UpcomingLottery[]
  calendar?: UpcomingCalendarDay[]
}

interface CompareRow {
  label: string
  current: string
  prev: string
  prevDelta: string
  yoy: string
  yoyDelta: string
}

interface ReportStats {
  total?: number
  participants?: number
  maxParticipants?: number
  finished?: number
  winnerRecords?: number
  winnerUsers?: number
  repeatWinners?: number
  winnerByRank?: WinnerRankStat[]
  winnerMatrix?: WinnerMatrix
  byType?: ReportTypeStat[]
  topLottery?: ReportTopLottery | null
  topByParticipants?: ReportTopLottery[]
  grandPrizes?: GrandPrize[]
  grandPrizeTotal?: number
  thirdParty?: ReportThirdParty
  compare?: ReportCompare
  trends?: ReportTrends
  upcoming?: ReportUpcoming
}

const route = useRoute()
const router = useRouter()

function goLotteryDetail(lotteryId?: number) {
  if (!lotteryId) return
  void router.push({
    name: RouteName.LOTTERY_CARD_DETAIL,
    query: { id: String(lotteryId) }
  })
}

function goOthersDynDetail(dynId?: number) {
  if (!dynId) return
  void router.push({
    name: RouteName.OTHERS_LOT_DYN_DETAIL,
    query: { dynId: String(dynId) }
  })
}

/** 用户空间链接：新报告用后端下发的 spaceUrl，旧报告用 UID 兜底拼接 */
function winnerSpaceUrl(user: { uid?: string; spaceUrl?: string }): string {
  if (user.spaceUrl) return user.spaceUrl
  return user.uid ? `https://space.bilibili.com/${user.uid}` : ''
}

function pickQueryId(keys: readonly string[]): string {
  for (const key of keys) {
    const raw = route.query[key]
    const val = Array.isArray(raw) ? raw[0] : raw
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim()
    }
  }
  return ''
}

const reportId = computed(() => pickQueryId(['reportId', 'report_id', 'id']))

const detail = ref<DataReportDetail | null>(null)
const loading = ref(false)
const failed = ref(false)
let loadSeq = 0

const stats = computed<ReportStats>(
  () => (detail.value?.stats ?? {}) as ReportStats
)

const byType = computed<ReportTypeStat[]>(() => stats.value.byType ?? [])
const topLottery = computed<ReportTopLottery | null>(() => stats.value.topLottery ?? null)
const thirdParty = computed<ReportThirdParty>(() => stats.value.thirdParty ?? {})
const winnerByRank = computed<WinnerRankStat[]>(() => stats.value.winnerByRank ?? [])

/** 奖项等级 × 抽奖类型矩阵（后端聚合 atari_lot_rank / atari_lot_type） */
const winnerMatrix = computed<WinnerMatrix>(() => stats.value.winnerMatrix ?? {})
const winnerMatrixTypes = computed<WinnerMatrixType[]>(
  () => winnerMatrix.value.types ?? []
)
const winnerMatrixTableRows = computed<WinnerMatrixTableRow[]>(() => {
  const rows = winnerMatrix.value.rows ?? []
  if (!rows.length) return []
  const tableRows: WinnerMatrixTableRow[] = rows.map((row) => {
    const cellMap: Record<number, WinnerMatrixCellData> = {}
    for (const cell of row.cells ?? []) {
      cellMap[cell.businessType] = {
        count: num(cell.count),
        users: cell.users ?? []
      }
    }
    return {
      label: row.label,
      cellMap,
      totalCount: num(row.total),
      totalUsers: row.users ?? []
    }
  })
  const totalMap: Record<number, WinnerMatrixCellData> = {}
  for (const cell of winnerMatrix.value.totals ?? []) {
    totalMap[cell.businessType] = {
      count: num(cell.count),
      users: cell.users ?? []
    }
  }
  tableRows.push({
    label: '合计',
    cellMap: totalMap,
    totalCount: num(winnerMatrix.value.grandTotal),
    totalUsers: winnerMatrix.value.grandUsers ?? [],
    isTotal: true
  })
  return tableRows
})

/** 空分类（如本期没有充电类二等奖）统一用同一个空对象，避免每次渲染新建 */
const EMPTY_WINNER_CELL: WinnerMatrixCellData = { count: 0, users: [] }

/** 矩阵单元格：记录数 + 该分类下中奖次数最多的用户 */
function matrixCell(
  row: { cellMap?: Record<number, WinnerMatrixCellData> },
  businessType: number
): WinnerMatrixCellData {
  return row.cellMap?.[businessType] ?? EMPTY_WINNER_CELL
}

/** 矩阵中单格的中奖规模上限（含合计行列），用于热力着色归一化 */
const matrixMaxCount = computed(() => {
  let max = 1
  for (const row of winnerMatrixTableRows.value) {
    max = Math.max(max, row.totalCount)
    for (const cell of Object.values(row.cellMap)) {
      max = Math.max(max, cell.count)
    }
  }
  return max
})

/** 热力底色：按记录数开方压缩后分 4 档，避免一等奖把其他格子压成纯白 */
function matrixHeatClass(count: number): string {
  if (!count) return ''
  const ratio = Math.sqrt(count / matrixMaxCount.value)
  if (ratio >= 0.6) return 'bg-primary/25'
  if (ratio >= 0.35) return 'bg-primary/15'
  if (ratio >= 0.15) return 'bg-primary/10'
  return 'bg-primary/5'
}

/** 单元格 td 的 class：按列属性判断是类型列 / 合计列，再算热力档位 */
function matrixCellClassName({
  row,
  column
}: {
  row: WinnerMatrixTableRow
  column: { property?: string }
}): string {
  const prop = column.property ?? ''
  if (prop === 'totalCell') return matrixHeatClass(row.totalCount)
  if (prop.startsWith('cell-')) {
    return matrixHeatClass(matrixCell(row, Number(prop.slice(5))).count)
  }
  return ''
}

/** 矩阵抽屉：点击格子查看该分类完整 Top5 用户与全部奖品 */
const matrixDrawerOpen = ref(false)
const matrixDrawerTitle = ref('')
const matrixDrawerSubtitle = ref('')
const matrixDrawerUsers = ref<WinnerMatrixUser[]>([])

function openMatrixCell(row: Record<PropertyKey, any>, businessType?: number) {
  const tableRow = row as WinnerMatrixTableRow
  const isTotalColumn = businessType === undefined
  const cell = isTotalColumn ? null : matrixCell(tableRow, businessType)
  const users = cell ? cell.users : tableRow.totalUsers
  const count = cell ? cell.count : tableRow.totalCount
  if (!count && !users.length) return
  const typeLabel = isTotalColumn
    ? '全部类型'
    : winnerMatrixTypes.value.find((item) => item.businessType === businessType)
        ?.label ?? '其他抽奖'
  matrixDrawerTitle.value = `${tableRow.label} × ${typeLabel}`
  matrixDrawerSubtitle.value = `${formatCount(count)} 条中奖记录 · 展示中奖次数最多的 ${users.length} 位用户`
  matrixDrawerUsers.value = users
  matrixDrawerOpen.value = true
}

function matrixRowClassName({ row }: { row: { isTotal?: boolean } }): string {
  return row.isTotal ? 'font-semibold' : ''
}

/** 抽屉内点击奖品：先关抽屉再跳转，避免返回报告时抽屉还开着 */
function goMatrixPrize(prize: { lotteryId: number }) {
  matrixDrawerOpen.value = false
  goLotteryDetail(prize.lotteryId)
}

/** 参与人数 Top10；旧报告只有 topLottery 字段时退化为单条 */
const topLotteries = computed<ReportTopLottery[]>(() => {
  const list = stats.value.topByParticipants ?? []
  if (list.length) return list
  return topLottery.value ? [topLottery.value] : []
})

/** 各类型本期最热抽奖：图表只画数量，链接单独列出来保留跳转入口 */
const typeHotList = computed<
  (ReportTypeStat & { topLottery: ReportTopLottery })[]
>(() =>
  byType.value.filter(
    (item): item is ReportTypeStat & { topLottery: ReportTopLottery } =>
      !!item.topLottery
  )
)
const grandPrizes = computed<GrandPrize[]>(() => stats.value.grandPrizes ?? [])
const grandPrizeTotal = computed(
  () => num(stats.value.grandPrizeTotal) || grandPrizes.value.length
)
const thirdTops = computed<ReportThirdPartyTop[]>(() => {
  const list = thirdParty.value.tops ?? []
  if (list.length) return list
  return thirdParty.value.top ? [thirdParty.value.top] : []
})
const thirdAuthors = computed<ReportThirdPartyAuthor[]>(
  () => thirdParty.value.authors ?? []
)
const dailyTrend = computed<DailyTrendPoint[]>(
  () => stats.value.trends?.daily ?? []
)
const drawHeatmap = computed<DrawHeatPoint[]>(
  () => stats.value.trends?.drawHeatmap ?? []
)
const upcomingNext = computed<UpcomingLottery[]>(
  () => stats.value.upcoming?.nextDraws ?? []
)
const upcomingCalendar = computed<UpcomingCalendarDay[]>(
  () => stats.value.upcoming?.calendar ?? []
)
const hasUpcoming = computed(
  () =>
    upcomingNext.value.length > 0 ||
    upcomingCalendar.value.some((day) => num(day.count) > 0)
)
const upcomingWindowDays = computed(
  () => num(stats.value.upcoming?.windowDays) || 7
)

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function formatCount(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString('zh-CN')
    : '—'
}

function deltaText(current: number, base: number): string {
  if (base <= 0) return '无同期数据'
  const rate = ((current - base) / base) * 100
  if (Math.abs(rate) < 0.5) return '基本持平'
  return `${rate > 0 ? '增长' : '下降'} ${Math.abs(rate).toFixed(1)}%`
}

/** 核心指标对比行：本期 / 上期 / 环比 / 去年同期 / 同比（旧报告无 compare 时不渲染） */
const compareRows = computed<CompareRow[]>(() => {
  const compare = stats.value.compare
  if (!compare || (!compare.prev && !compare.yoy)) return []
  const definitions: { key: keyof CompareMetrics; label: string }[] = [
    { key: 'total', label: '收录抽奖（条）' },
    { key: 'participants', label: '累计参与（人次）' },
    { key: 'finished', label: '开奖场次（场）' },
    { key: 'winnerRecords', label: '中奖记录（条）' },
    { key: 'winnerUsers', label: '中奖用户（人）' }
  ]
  return definitions.map((definition) => {
    const current = num(stats.value[definition.key])
    const prev = compare.prev ? num(compare.prev[definition.key]) : null
    const yoy = compare.yoy ? num(compare.yoy[definition.key]) : null
    return {
      label: definition.label,
      current: formatCount(current),
      prev: prev === null ? '—' : formatCount(prev),
      prevDelta: prev === null ? '—' : deltaText(current, prev),
      yoy: yoy === null ? '—' : formatCount(yoy),
      yoyDelta: yoy === null ? '—' : deltaText(current, yoy)
    }
  })
})

/** 开奖日历的「M/D」标签（避免 new Date 带来时区偏移） */
function calendarLabel(date: string): string {
  const parts = date.split('-')
  if (parts.length < 3) return date
  return `${Number(parts[1])}/${Number(parts[2])}`
}

// ============ 目录与板块锚点（一屏一板块） ============
interface ReportSectionItem {
  /** 板块 DOM id */
  id: string
  /** 目录文案 */
  label: string
  /** 吸附对齐方式：页脚用 end，保证能贴到页面最底部 */
  align?: 'start' | 'end'
}

/** 目录只列出本期实际有数据的板块，避免点了跳到空白 */
const tocItems = computed<ReportSectionItem[]>(() => {
  if (!detail.value) return []
  const items: ReportSectionItem[] = [{ id: 'report-cover', label: '本期概览' }]
  if (compareRows.value.length) items.push({ id: 'report-compare', label: '指标对比' })
  if (dailyTrend.value.length) items.push({ id: 'report-trends', label: '走势时段' })
  if ((detail.value.body?.length ?? 0) > 0) items.push({ id: 'report-story', label: '报告解读' })
  if (byType.value.length || topLotteries.value.length) {
    items.push({ id: 'report-type', label: '类型与热门' })
  }
  if (grandPrizes.value.length) items.push({ id: 'report-grand', label: '本期大奖' })
  if (
    stats.value.winnerRecords ||
    winnerMatrixTableRows.value.length ||
    winnerByRank.value.length
  ) {
    items.push({ id: 'report-winners', label: '中奖用户' })
  }
  if (thirdParty.value.total || thirdParty.value.unavailable) {
    items.push({ id: 'report-third', label: '第三方动态' })
  }
  if (hasUpcoming.value) items.push({ id: 'report-upcoming', label: '下期值得蹲' })
  items.push({ id: 'report-methodology', label: '统计口径' })
  items.push({ id: 'report-interactions', label: '互动评论', align: 'end' })
  return items
})

const tocDrawerOpen = ref(false)
const reportRoot = ref<HTMLElement | null>(null)
const activeSection = ref('report-cover')
/** 全局滚动容器（el-scrollbar 的 wrap）；报告页的滚动发生在这里而不是 window */
let scrollWrap: HTMLElement | null = null
let scrollRaf = 0

/** 从页面根节点向上找全局滚动容器 */
function resolveScrollWrap(el: HTMLElement | null): HTMLElement | null {
  let node: HTMLElement | null = el
  while (node) {
    if (node.classList.contains('el-scrollbar__wrap')) return node
    node = node.parentElement
  }
  return null
}

/** 侧栏布局内滚动容器是布局自己的 BiliScrollbar，吸附类要挂在它身上（全局 wrap 不再滚动） */
function isEmbeddedScrollWrap(wrap: HTMLElement | null): boolean {
  return !!wrap?.closest('.bili-side-nav-layout__content')
}

const EMBEDDED_SCROLL_CLASSES = [
  'app-section-scroll',
  'app-section-scroll--proximity',
  'app-section-scroll--embedded'
] as const

function syncSectionScrollClass(wrap: HTMLElement | null) {
  if (!wrap) return
  if (isEmbeddedScrollWrap(wrap)) {
    wrap.classList.add(...EMBEDDED_SCROLL_CLASSES)
  } else {
    wrap.classList.remove(...EMBEDDED_SCROLL_CLASSES)
  }
}

/** 取「当前占据视口面积最大」的板块作为高亮；滚到最底部时固定高亮互动评论 */
function syncActiveSection() {
  const items = tocItems.value
  if (!scrollWrap || !items.length) return
  const wrapRect = scrollWrap.getBoundingClientRect()
  const atBottom =
    scrollWrap.scrollHeight > scrollWrap.clientHeight + 4 &&
    scrollWrap.scrollTop + scrollWrap.clientHeight >= scrollWrap.scrollHeight - 4
  if (atBottom) {
    activeSection.value = items[items.length - 1]?.id ?? activeSection.value
    return
  }
  let current = items[0]?.id ?? 'report-cover'
  let maxVisible = -1
  // 顶部 72px 被吸顶头部遮住，不计入可见面积
  const visibleTop = wrapRect.top + 72
  for (const item of items) {
    const el = document.getElementById(item.id)
    if (!el) continue
    const rect = el.getBoundingClientRect()
    const visible = Math.max(
      0,
      Math.min(rect.bottom, wrapRect.bottom) - Math.max(rect.top, visibleTop)
    )
    if (visible > maxVisible) {
      maxVisible = visible
      current = item.id
    }
  }
  activeSection.value = current
}

function onReportScroll() {
  if (scrollRaf) return
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0
    syncActiveSection()
  })
}

/** 锚点跳转：instant 强制跳过 CSS 的 smooth 动画，避免长距离滚动期间吞掉用户输入 */
function goSection(item: ReportSectionItem) {
  document.getElementById(item.id)?.scrollIntoView({
    behavior: 'instant',
    block: item.align ?? 'start'
  })
  tocDrawerOpen.value = false
}

onMounted(() => {
  scrollWrap = resolveScrollWrap(reportRoot.value)
  syncSectionScrollClass(scrollWrap)
  scrollWrap?.addEventListener('scroll', onReportScroll, { passive: true })
  window.addEventListener('resize', onReportScroll)
  syncActiveSection()
})

// keep-alive 缓存页重新激活时重新绑定滚动容器并同步高亮
onActivated(() => {
  const nextWrap = resolveScrollWrap(reportRoot.value)
  if (nextWrap !== scrollWrap) {
    scrollWrap?.removeEventListener('scroll', onReportScroll)
    scrollWrap = nextWrap
    scrollWrap?.addEventListener('scroll', onReportScroll, { passive: true })
  }
  // 失活时移除了吸附类（避免列表页共用同一滚动容器时残留），激活后必须补回
  syncSectionScrollClass(scrollWrap)
  nextTick(syncActiveSection)
})

// 切到同布局下的列表页时组件被缓存而非卸载：移走吸附类，正常滚动
onDeactivated(() => {
  if (isEmbeddedScrollWrap(scrollWrap)) {
    scrollWrap?.classList.remove(...EMBEDDED_SCROLL_CLASSES)
  }
})

onUnmounted(() => {
  scrollWrap?.removeEventListener('scroll', onReportScroll)
  if (isEmbeddedScrollWrap(scrollWrap)) {
    scrollWrap?.classList.remove(...EMBEDDED_SCROLL_CLASSES)
  }
  window.removeEventListener('resize', onReportScroll)
  if (scrollRaf) cancelAnimationFrame(scrollRaf)
})

/** 目录序号：01 / 02 … */
function tocIndex(index: number): string {
  return String(index + 1).padStart(2, '0')
}

function periodText(item: DataReportDetail): string {
  if (item.periodType === 'year') {
    return `${new Date(item.periodStart * 1000).getFullYear()} 年`
  }
  if (item.periodType === 'month') {
    const start = new Date(item.periodStart * 1000)
    return `${start.getFullYear()} 年 ${start.getMonth() + 1} 月`
  }
  return `${formatDate(item.periodStart)} ~ ${formatDate(item.periodEnd - 86400)}`
}

function reportTagLabel(periodType: string): string {
  if (periodType === 'year') return '年报'
  return periodType === 'month' ? '月报' : '周报'
}

function reportTagType(periodType: string): 'primary' | 'success' | 'warning' {
  if (periodType === 'year') return 'warning'
  return periodType === 'month' ? 'success' : 'primary'
}

async function loadDetail() {
  if (!reportId.value) {
    detail.value = null
    failed.value = false
    return
  }
  const seq = ++loadSeq
  loading.value = true
  failed.value = false
  try {
    const resp = await dataReportApi.detail(reportId.value)
    if (seq !== loadSeq) return
    if (resp.code === 0 && resp.data) {
      detail.value = resp.data
      // 进入新报告时回到封面，避免沿用列表页 / 上一篇报告的滚动位置
      scrollWrap = scrollWrap ?? resolveScrollWrap(reportRoot.value)
      scrollWrap?.scrollTo({ top: 0 })
      // 板块按数据有无动态渲染，数据到位后重新计算当前板块高亮
      await nextTick()
      syncActiveSection()
    } else {
      detail.value = null
      failed.value = true
    }
  } catch {
    if (seq !== loadSeq) return
    detail.value = null
    failed.value = true
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

watch(reportId, () => {
  detail.value = null
  matrixDrawerOpen.value = false
  void loadDetail()
})
void loadDetail()

usePageSeo(() => {
  const data = detail.value
  if (!data) return null
  return {
    title: `${data.title} - 数据报告`,
    description: data.summary,
    keywords: ['B站抽奖周报', 'B站抽奖月报', '抽奖数据报告', '中奖统计']
  }
})

async function copyShareLink() {
  if (!import.meta.client) return
  try {
    await navigator.clipboard.writeText(window.location.href)
    biliMessage.success('链接已复制，可以分享给好友了')
  } catch {
    biliMessage.warning('复制失败，请手动复制浏览器地址栏链接')
  }
}
</script>

<template>
  <div ref="reportRoot" class="data-report-detail-view relative w-full overflow-x-clip">
    <!-- 通用页面底色：固定铺满视口，避免透出站点背景图（滚动时也保持稳定） -->
    <div class="data-report-detail-view__bg pointer-events-none fixed inset-0 -z-10 bg-bg-page"></div>

    <!-- 目录（年度总结式阅读）：桌面端固定右侧，移动端用按钮打开抽屉 -->
    <nav
      v-if="tocItems.length"
      class="data-report-toc fixed right-6 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-1 xl:flex"
      aria-label="报告目录"
    >
      <el-text class="data-report-toc__title mb-1 block text-sm font-semibold text-text-primary">
        目录
      </el-text>
      <el-button
        v-for="(item, index) in tocItems"
        :key="item.id"
        class="data-report-toc__item w-full justify-start! px-2! py-1!"
        text
        :aria-current="activeSection === item.id ? 'true' : undefined"
        @click="goSection(item)"
      >
        <el-text
          class="data-report-toc__index mr-2 text-xs"
          :class="activeSection === item.id ? 'text-primary' : 'text-text-placeholder'"
        >
          {{ tocIndex(index) }}
        </el-text>
        <el-text
          class="data-report-toc__label text-sm"
          :class="activeSection === item.id ? 'font-semibold text-primary' : 'text-text-secondary'"
        >
          {{ item.label }}
        </el-text>
      </el-button>
    </nav>

    <el-button
      v-if="tocItems.length"
      class="data-report-toc__mobile-trigger fixed bottom-6 right-4 z-40 xl:hidden"
      type="primary"
      round
      @click="tocDrawerOpen = true"
    >
      目录
    </el-button>

    <!-- Drawer 的 teleport 目标在 SSR 与客户端不一致，用 ClientOnly 避免 hydration mismatch -->
    <ClientOnly>
      <el-drawer
        v-model="tocDrawerOpen"
        class="data-report-toc__drawer"
        title="报告目录"
        direction="rtl"
        size="70%"
        append-to="#app-modal-root"
      >
        <div class="flex flex-col gap-1">
          <el-button
            v-for="(item, index) in tocItems"
            :key="item.id"
            class="data-report-toc__drawer-item w-full justify-start! px-3! py-2!"
            text
            :aria-current="activeSection === item.id ? 'true' : undefined"
            @click="goSection(item)"
          >
            <el-text class="mr-3 text-xs text-text-placeholder">
              {{ tocIndex(index) }}
            </el-text>
            <el-text
              class="text-base"
              :class="activeSection === item.id ? 'font-semibold text-primary' : 'text-text-regular'"
            >
              {{ item.label }}
            </el-text>
          </el-button>
        </div>
      </el-drawer>
    </ClientOnly>

    <!-- 中奖矩阵格子详情：完整 Top5 用户与全部奖品 -->
    <ClientOnly>
      <el-drawer
        v-model="matrixDrawerOpen"
        class="data-report-winner-drawer"
        direction="rtl"
        size="min(420px, 90vw)"
        append-to="#app-modal-root"
      >
        <template #header>
          <div class="data-report-winner-drawer__head flex flex-col gap-1">
            <el-text class="data-report-winner-drawer__title text-base font-semibold text-text-primary">
              {{ matrixDrawerTitle }}
            </el-text>
            <el-text class="data-report-winner-drawer__subtitle text-xs text-text-placeholder">
              {{ matrixDrawerSubtitle }}
            </el-text>
          </div>
        </template>
        <div class="data-report-winner-drawer__list flex flex-col gap-4">
          <div
            v-for="(user, userIndex) in matrixDrawerUsers"
            :key="user.uid"
            class="data-report-winner-drawer__user flex flex-col gap-1 border-b border-border-lighter pb-3 last:border-b-0 last:pb-0"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2">
                <el-text class="data-report-winner-drawer__index shrink-0 text-xs text-text-placeholder">
                  {{ Number(userIndex) + 1 }}
                </el-text>
                <el-link
                  type="primary"
                  size="default"
                  underline="never"
                  class="data-report-winner-drawer__user-link truncate"
                  :href="winnerSpaceUrl(user)"
                  target="_blank"
                  :rel="LINK_REL"
                  :referrerpolicy="LINK_REFERRER_POLICY"
                >
                  {{ user.name }}
                </el-link>
              </div>
              <el-text class="data-report-winner-drawer__count shrink-0 text-sm font-semibold text-primary">
                {{ user.count }} 次
              </el-text>
            </div>
            <div class="data-report-winner-drawer__prizes flex flex-col gap-1 pl-5">
              <el-link
                v-for="(prize, prizeIndex) in user.prizes"
                :key="`${prize.lotteryId}-${prizeIndex}`"
                type="info"
                size="default"
                underline="never"
                class="data-report-winner-drawer__prize justify-start! text-xs"
                :title="`${prize.rank} · ${prize.prize}`"
                @click="goMatrixPrize(prize)"
              >
                {{ prize.rank }} · {{ prize.prize }}
              </el-link>
              <el-text
                v-if="(user.prizes?.length ?? 0) < user.count"
                class="data-report-winner-drawer__more text-xs text-text-placeholder"
              >
                仅展示最近 {{ user.prizes?.length ?? 0 }} 条中奖记录
              </el-text>
            </div>
          </div>
        </div>
      </el-drawer>
    </ClientOnly>

    <div v-if="loading" class="mx-auto w-full max-w-4xl px-5 pb-16 pt-8 lg:px-8">
      <el-skeleton class="data-report-detail-view__skeleton" :rows="10" animated />
    </div>

    <div v-else-if="failed" class="mx-auto w-full max-w-4xl px-5 pb-16 pt-8 lg:px-8">
      <el-result
        class="data-report-detail-view__error"
        icon="error"
        title="报告加载失败"
        sub-title="报告可能已被清理，或网络暂时不可用。"
      >
        <template #extra>
          <el-button type="primary" @click="loadDetail">重新加载</el-button>
        </template>
      </el-result>
    </div>

    <div v-else-if="!reportId" class="mx-auto w-full max-w-4xl px-5 pb-16 pt-8 lg:px-8">
      <el-empty
        class="data-report-detail-view__empty"
        description="缺少报告 ID，请在链接中携带 reportId"
      />
    </div>

    <article v-else-if="detail" class="data-report-detail-view__body">
      <!-- 板块 01：封面与概览 -->
      <section
        id="report-cover"
        class="app-section data-report-section data-report-cover mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <header class="data-report-detail-view__header mb-8">
        <div class="data-report-detail-view__tags mb-3 flex flex-wrap items-center gap-3">
          <el-tag
            class="data-report-detail-view__tag"
            :type="reportTagType(detail.periodType)"
            effect="light"
          >
            {{ reportTagLabel(detail.periodType) }}
          </el-tag>
          <el-text class="data-report-detail-view__period text-sm text-text-secondary">
            统计窗口：{{ periodText(detail) }}
          </el-text>
          <el-text class="data-report-detail-view__created text-sm text-text-placeholder">
            生成于 {{ formatDate(detail.createdAt) }}
          </el-text>
        </div>

        <el-text
          tag="h1"
          size="large"
          class="data-report-detail-view__title m-0 block text-4xl font-bold leading-tight text-text-primary lg:text-5xl"
        >
          {{ detail.title }}
        </el-text>

        <el-text
          tag="p"
          class="data-report-detail-view__summary mt-4 block text-base leading-relaxed text-text-regular lg:text-lg"
        >
          {{ detail.summary }}
        </el-text>
      </header>

      <section class="data-report-detail-view__stats">
        <el-row :gutter="16">
          <el-col :xs="12" :sm="6">
            <el-card class="report-stat-card" shadow="never">
              <el-statistic title="收录抽奖" :value="num(stats.total)" suffix="条" />
            </el-card>
          </el-col>
          <el-col :xs="12" :sm="6">
            <el-card class="report-stat-card" shadow="never">
              <el-statistic title="累计参与" :value="num(stats.participants)" suffix="人次" />
            </el-card>
          </el-col>
          <el-col :xs="12" :sm="6">
            <el-card class="report-stat-card" shadow="never">
              <el-statistic title="开奖场次" :value="num(stats.finished)" suffix="场" />
            </el-card>
          </el-col>
          <el-col :xs="12" :sm="6">
            <el-card class="report-stat-card" shadow="never">
              <el-statistic title="中奖记录" :value="num(stats.winnerRecords)" suffix="条" />
            </el-card>
          </el-col>
        </el-row>
      </section>

        <div class="data-report-cover__hint mt-10 text-center">
          <el-text class="text-sm text-text-placeholder">
            向下翻页，或使用目录快速跳转
          </el-text>
        </div>
      </section>

      <!-- 板块 02：核心指标对比 -->
      <section
        v-if="compareRows.length"
        id="report-compare"
        class="app-section data-report-section data-report-compare mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <el-text tag="h2" class="mb-3 block text-xl font-bold text-text-primary">
          核心指标对比
        </el-text>
        <el-table :data="compareRows" class="data-report-detail-view__compare-table" stripe>
          <el-table-column prop="label" label="指标" min-width="140" />
          <el-table-column prop="current" label="本期" width="110" align="right" />
          <el-table-column prop="prev" label="上期" width="110" align="right" />
          <el-table-column prop="prevDelta" label="环比" min-width="140" />
          <el-table-column prop="yoy" label="去年同期" width="110" align="right" />
          <el-table-column prop="yoyDelta" label="同比" min-width="140" />
        </el-table>
      </section>

      <!-- 板块 03：走势与开奖时段 -->
      <section
        v-if="dailyTrend.length"
        id="report-trends"
        class="app-section data-report-section data-report-trends mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <el-text tag="h2" class="mb-3 block text-xl font-bold text-text-primary">
          走势与开奖时段
        </el-text>
        <DataReportTrends :daily="dailyTrend" :heatmap="drawHeatmap" />
      </section>

      <!-- 板块 04：报告解读（正文按块渲染，整块作为一屏） -->
      <section
        v-if="(detail.body || []).length"
        id="report-story"
        class="app-section data-report-section data-report-story mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <div
          v-for="(block, index) in detail.body || []"
          :key="`${block.heading}-${index}`"
          class="data-report-story__block mb-6 last:mb-0"
        >
          <el-text
            tag="h2"
            class="data-report-detail-view__section-title mb-3 block text-xl font-bold text-text-primary"
          >
            {{ block.heading }}
          </el-text>
          <el-text
            v-for="(paragraph, pIndex) in block.paragraphs"
            :key="pIndex"
            tag="p"
            class="data-report-detail-view__paragraph mb-2 block text-base leading-relaxed text-text-regular"
          >
            {{ paragraph }}
          </el-text>
        </div>
      </section>

      <!-- 板块 05：分类型与热门抽奖 -->
      <section
        v-if="byType.length || topLotteries.length"
        id="report-type"
        class="app-section data-report-section data-report-type mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <div v-if="byType.length" class="data-report-detail-view__type">
        <el-text tag="h2" class="mb-3 block text-xl font-bold text-text-primary">
          分类型数据
        </el-text>
        <el-card class="data-report-type__chart-card" shadow="never">
          <DataReportTypeChart :by-type="byType" />
        </el-card>
        <div v-if="typeHotList.length" class="data-report-type__hot mt-4 flex flex-col gap-2">
          <div
            v-for="item in typeHotList"
            :key="item.businessType"
            class="data-report-type__hot-item flex flex-wrap items-center gap-3"
          >
            <el-tag class="data-report-type__hot-tag" type="info" effect="plain">
              {{ item.label }}
            </el-tag>
            <el-text class="text-sm text-text-secondary">本期最热</el-text>
            <el-link
              type="primary"
              size="default"
              underline="never"
              class="data-report-detail-view__type-top-link"
              @click="goLotteryDetail(item.topLottery.lotteryId)"
            >
              {{ item.topLottery.prize }}（{{ formatCount(item.topLottery.participants) }} 人）
            </el-link>
          </div>
        </div>
        </div>

        <div v-if="topLotteries.length" class="data-report-detail-view__highlight mt-8">
        <el-text tag="h2" class="mb-3 block text-xl font-bold text-text-primary">
          参与人数 Top{{ topLotteries.length }}
        </el-text>
        <el-table :data="topLotteries" class="data-report-detail-view__top-table" stripe>
          <el-table-column label="奖品" min-width="240">
            <template #default="{ row }">
              <el-link
                type="primary"
                size="default"
                underline="never"
                class="data-report-detail-view__top-prize-link"
                @click="goLotteryDetail(row.lotteryId)"
              >
                {{ row.prize }}
              </el-link>
            </template>
          </el-table-column>
          <el-table-column prop="label" label="类型" width="120" />
          <el-table-column prop="participants" label="参与人数" width="100" align="right" />
          <el-table-column label="B站开奖页" width="110">
            <template #default="{ row }">
              <el-link
                v-if="row.url"
                type="primary"
                size="default"
                underline="never"
                class="data-report-detail-view__top-source-link"
                :href="row.url"
                target="_blank"
                :rel="LINK_REL"
                :referrerpolicy="LINK_REFERRER_POLICY"
              >
                查看
              </el-link>
              <el-text v-else class="text-sm text-text-placeholder">—</el-text>
            </template>
          </el-table-column>
        </el-table>
        </div>
      </section>

      <!-- 板块 06：本期大奖 -->
      <section
        v-if="grandPrizes.length"
        id="report-grand"
        class="app-section data-report-section data-report-grand mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <el-text tag="h2" class="mb-3 block text-xl font-bold text-text-primary">
          本期大奖（共 {{ grandPrizeTotal }} 个）
        </el-text>
        <el-table :data="grandPrizes" class="data-report-detail-view__grand-table" stripe>
          <el-table-column label="奖品" min-width="220">
            <template #default="{ row }">
              <el-link
                type="primary"
                size="default"
                underline="never"
                class="data-report-detail-view__grand-prize-link"
                @click="goLotteryDetail(row.lotteryId)"
              >
                {{ row.prize }}
              </el-link>
            </template>
          </el-table-column>
          <el-table-column prop="label" label="类型" width="120" />
          <el-table-column prop="participants" label="参与人数" width="100" align="right" />
          <el-table-column label="判定理由" min-width="240">
            <template #default="{ row }">
              <el-text v-if="row.reason" class="text-sm text-text-secondary">
                {{ row.reason }}
              </el-text>
              <el-text v-else class="text-sm text-text-placeholder">—</el-text>
            </template>
          </el-table-column>
          <el-table-column label="B站开奖页" width="110">
            <template #default="{ row }">
              <el-link
                v-if="row.url"
                type="primary"
                size="default"
                underline="never"
                class="data-report-detail-view__grand-source-link"
                :href="row.url"
                target="_blank"
                :rel="LINK_REL"
                :referrerpolicy="LINK_REFERRER_POLICY"
              >
                查看
              </el-link>
              <el-text v-else class="text-sm text-text-placeholder">—</el-text>
            </template>
          </el-table-column>
        </el-table>
      </section>

      <!-- 板块 07：中奖用户分析 -->
      <section
        v-if="stats.winnerRecords || winnerMatrixTableRows.length || winnerByRank.length"
        id="report-winners"
        class="app-section data-report-section data-report-winners mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <el-text tag="h2" class="mb-3 block text-xl font-bold text-text-primary">
          中奖用户分析
        </el-text>
        <el-text class="mb-4 block text-sm leading-relaxed text-text-regular">
          本期记录中奖 {{ num(stats.winnerRecords) }} 条，涉及 {{ num(stats.winnerUsers) }} 位用户；
          其中重复中奖（2 条及以上）{{ num(stats.repeatWinners) }} 位。
          名单来自 B 站公开开奖结果，昵称为入库时快照；点击用户名进入其 B 站空间，
          点击格子可查看该分类的完整中奖用户与奖品明细。
        </el-text>

        <el-table
          v-if="winnerMatrixTableRows.length"
          :data="winnerMatrixTableRows"
          class="data-report-detail-view__winner-matrix mb-2"
          :row-class-name="matrixRowClassName"
          :cell-class-name="matrixCellClassName"
          header-cell-class-name="font-semibold"
        >
          <el-table-column prop="label" label="奖项等级" width="88" />
          <el-table-column
            v-for="type in winnerMatrixTypes"
            :key="type.businessType"
            :prop="`cell-${type.businessType}`"
            :label="type.label"
            min-width="170"
          >
            <template #default="{ row }">
              <div
                class="data-report-winner-matrix__cell flex cursor-pointer flex-col gap-1 py-1"
                @click="openMatrixCell(row, type.businessType)"
              >
                <div class="flex items-center justify-between gap-2">
                  <el-text class="data-report-winner-matrix__count text-xs text-text-placeholder">
                    {{ formatCount(matrixCell(row, type.businessType).count) }} 条
                  </el-text>
                  <el-text
                    v-if="matrixCell(row, type.businessType).count"
                    class="data-report-winner-matrix__hint text-xs text-primary"
                  >
                    查看 ›
                  </el-text>
                </div>
                <div
                  v-if="matrixCell(row, type.businessType).users.length"
                  class="data-report-winner-matrix__users flex flex-col gap-0.5"
                >
                  <div
                    v-for="(user, userIndex) in matrixCell(row, type.businessType).users.slice(0, 5)"
                    :key="user.uid"
                    class="data-report-winner-matrix__user flex items-center justify-between gap-2"
                  >
                    <div class="flex min-w-0 items-center gap-1.5">
                      <el-text class="data-report-winner-matrix__user-index shrink-0 text-xs text-text-placeholder">
                        {{ Number(userIndex) + 1 }}
                      </el-text>
                      <el-text class="data-report-winner-matrix__user-name truncate text-xs text-text-primary">
                        {{ user.name }}
                      </el-text>
                    </div>
                    <el-text class="data-report-winner-matrix__user-count shrink-0 text-xs font-semibold text-primary">
                      {{ user.count }} 次
                    </el-text>
                  </div>
                </div>
                <el-text v-else class="self-start text-xs text-text-placeholder">本期无中奖</el-text>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="totalCell" label="合计" min-width="170">
            <template #default="{ row }">
              <div
                class="data-report-winner-matrix__cell flex cursor-pointer flex-col gap-1 py-1"
                @click="openMatrixCell(row)"
              >
                <div class="flex items-center justify-between gap-2">
                  <el-text class="data-report-winner-matrix__count text-xs text-text-placeholder">
                    {{ formatCount(row.totalCount) }} 条
                  </el-text>
                  <el-text
                    v-if="row.totalCount"
                    class="data-report-winner-matrix__hint text-xs text-primary"
                  >
                    查看 ›
                  </el-text>
                </div>
                <div
                  v-if="row.totalUsers.length"
                  class="data-report-winner-matrix__users flex flex-col gap-0.5"
                >
                  <div
                    v-for="(user, userIndex) in row.totalUsers.slice(0, 5)"
                    :key="user.uid"
                    class="data-report-winner-matrix__user flex items-center justify-between gap-2"
                  >
                    <div class="flex min-w-0 items-center gap-1.5">
                      <el-text class="data-report-winner-matrix__user-index shrink-0 text-xs text-text-placeholder">
                        {{ Number(userIndex) + 1 }}
                      </el-text>
                      <el-text class="data-report-winner-matrix__user-name truncate text-xs text-text-primary">
                        {{ user.name }}
                      </el-text>
                    </div>
                    <el-text class="data-report-winner-matrix__user-count shrink-0 text-xs font-semibold text-primary">
                      {{ user.count }} 次
                    </el-text>
                  </div>
                </div>
                <el-text v-else class="self-start text-xs text-text-placeholder">本期无中奖</el-text>
              </div>
            </template>
          </el-table-column>
        </el-table>
        <el-text
          v-if="winnerMatrixTableRows.length"
          class="data-report-winner-matrix__caption mb-4 block text-xs text-text-placeholder"
        >
          按奖项等级 × 抽奖类型热力网格化：底色越深表示该分类中奖规模越大，格内按中奖次数从高到低展示前 5 位用户；
          点击格子可查看中奖次数最多的 20 位用户及其全部中奖记录。「合计」列 / 行为对应维度的合并榜单，
          右下角为全量榜单。话题抽奖与第三方动态的中奖记录暂不计入。
        </el-text>

        <el-table
          v-else-if="winnerByRank.length"
          :data="winnerByRank"
          class="data-report-detail-view__winner-rank-table mb-4"
          stripe
        >
          <el-table-column prop="label" label="奖项等级" min-width="140" />
          <el-table-column prop="count" label="中奖记录" width="140" align="right" />
        </el-table>

      </section>

      <!-- 板块 08：第三方抽奖动态 -->
      <section
        v-if="thirdParty.total || thirdParty.unavailable"
        id="report-third"
        class="app-section data-report-section data-report-third mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <el-text tag="h2" class="mb-3 block text-xl font-bold text-text-primary">
          第三方抽奖动态
        </el-text>
        <el-text v-if="thirdParty.unavailable" class="block text-sm text-text-secondary">
          本期第三方动态库未能取数，相关数据不计入本期。
        </el-text>
        <template v-else>
          <el-text class="block text-sm leading-relaxed text-text-regular">
            本期收录 {{ num(thirdParty.total) }} 条，合计点赞 {{ num(thirdParty.likes) }}、转发
            {{ num(thirdParty.reposts) }}、评论 {{ num(thirdParty.comments) }}。
          </el-text>
          <div v-if="thirdTops.length" class="data-report-detail-view__third-tops mt-4 flex flex-col gap-2">
            <div
              v-for="(item, index) in thirdTops"
              :key="item.dynId"
              class="data-report-detail-view__third-top-item flex flex-wrap items-center gap-3"
            >
              <el-text class="text-sm text-text-placeholder">#{{ index + 1 }}</el-text>
              <el-link
                type="primary"
                size="default"
                underline="never"
                class="data-report-detail-view__third-top-link"
                @click="goOthersDynDetail(item.dynId)"
              >
                {{ item.prize }}
              </el-link>
              <el-text class="text-sm text-text-secondary">
                点赞 {{ formatCount(item.likes) }}
              </el-text>
              <el-link
                v-if="item.url"
                type="primary"
                size="default"
                underline="never"
                class="data-report-detail-view__third-top-source text-sm"
                :href="item.url"
                target="_blank"
                :rel="LINK_REL"
                :referrerpolicy="LINK_REFERRER_POLICY"
              >
                B站动态
              </el-link>
            </div>
          </div>

          <template v-if="thirdAuthors.length">
            <el-text class="mt-6 mb-2 block text-sm font-semibold text-text-primary">
              第三方高产作者 Top{{ thirdAuthors.length }}
            </el-text>
            <el-table :data="thirdAuthors" class="data-report-detail-view__third-author-table" stripe>
              <el-table-column label="作者" min-width="200">
                <template #default="{ row }">
                  <el-link
                    v-if="winnerSpaceUrl(row)"
                    type="primary"
                    size="default"
                    underline="never"
                    class="data-report-detail-view__third-author-link"
                    :href="winnerSpaceUrl(row)"
                    target="_blank"
                    :rel="LINK_REL"
                    :referrerpolicy="LINK_REFERRER_POLICY"
                  >
                    {{ row.name }}
                  </el-link>
                  <span v-else>{{ row.name }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="count" label="收录条数" width="120" align="right" />
              <el-table-column prop="likes" label="累计点赞" width="120" align="right" />
            </el-table>
          </template>
        </template>
      </section>

      <!-- 板块 09：下期值得蹲 -->
      <section
        v-if="hasUpcoming"
        id="report-upcoming"
        class="app-section data-report-section data-report-upcoming mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <el-text tag="h2" class="mb-3 block text-xl font-bold text-text-primary">
          下期值得蹲
        </el-text>
        <el-text class="mb-3 block text-sm leading-relaxed text-text-regular">
          未来 {{ upcomingWindowDays }} 天内已收录的未开奖抽奖；参与人数为报告生成时的快照，开奖前可能继续变化。
        </el-text>

        <el-table
          v-if="upcomingNext.length"
          :data="upcomingNext"
          class="data-report-detail-view__upcoming-table mb-4"
          stripe
        >
          <el-table-column label="奖品" min-width="220">
            <template #default="{ row }">
              <el-link
                type="primary"
                size="default"
                underline="never"
                class="data-report-detail-view__upcoming-prize-link"
                @click="goLotteryDetail(row.lotteryId)"
              >
                {{ row.prize }}
              </el-link>
            </template>
          </el-table-column>
          <el-table-column prop="label" label="类型" width="120" />
          <el-table-column prop="participants" label="参与人数" width="100" align="right" />
          <el-table-column label="开奖时间" width="170">
            <template #default="{ row }">
              {{ formatMonthDayTime(row.lotteryTime) }}
            </template>
          </el-table-column>
          <el-table-column label="B站开奖页" width="110">
            <template #default="{ row }">
              <el-link
                v-if="row.url"
                type="primary"
                size="default"
                underline="never"
                class="data-report-detail-view__upcoming-source-link"
                :href="row.url"
                target="_blank"
                :rel="LINK_REL"
                :referrerpolicy="LINK_REFERRER_POLICY"
              >
                查看
              </el-link>
              <el-text v-else class="text-sm text-text-placeholder">—</el-text>
            </template>
          </el-table-column>
        </el-table>
        <el-text v-else class="block text-sm text-text-placeholder">
          暂时没有热度靠前的待开奖抽奖。
        </el-text>

        <div v-if="upcomingCalendar.length" class="data-report-detail-view__calendar flex flex-wrap gap-2">
          <el-tag
            v-for="day in upcomingCalendar"
            :key="day.date"
            class="data-report-detail-view__calendar-day"
            type="info"
            effect="plain"
          >
            {{ calendarLabel(day.date) }} · {{ day.count }} 场
          </el-tag>
        </div>
      </section>

      <!-- 板块 10：统计口径与原创说明 -->
      <section
        id="report-methodology"
        class="app-section data-report-section data-report-methodology mx-auto grid w-full max-w-4xl content-center px-5 py-10 lg:px-8"
      >
        <ReportGuidePanel />
      </section>

      <!-- 板块 11：互动与评论 -->
      <footer
        id="report-interactions"
        class="app-section app-section--end data-report-section data-report-interactions mx-auto w-full max-w-4xl border-t border-border-lighter px-5 py-8 lg:px-8"
      >
        <div class="data-report-detail-view__actions mb-6 flex flex-wrap items-center justify-between gap-4">
          <ResourceInteractionBar
            :biz-type="DATA_REPORT_BIZ_TYPE"
            :biz-id="String(detail.reportId)"
            count-view
          />
          <el-button class="data-report-detail-view__share" type="primary" plain @click="copyShareLink">
            分享本期报告
          </el-button>
        </div>

        <LotteryCommentSection :oid="String(detail.reportId)" :type="DATA_REPORT_COMMENT_TYPE" />
      </footer>
    </article>
  </div>
</template>
