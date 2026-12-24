<template>
  <section class="hot-lottery-list flex h-full min-h-0 flex-col gap-3">
    <!-- 标题行：榜单名 + 口径切换 + 统计口径 + 总条数 -->
    <div class="hot-lottery-list__header flex shrink-0 flex-wrap items-center gap-2">
      <el-text class="hot-lottery-list__title m-0 flex items-center gap-1.5 text-sm font-semibold text-text-primary" tag="h3">
        <el-icon><Trophy /></el-icon>
        热门抽奖
      </el-text>
      <el-radio-group
        v-model="rankBy"
        size="default"
        class="hot-lottery-list__rank-switch"
      >
        <el-radio-button value="site">本站抽奖</el-radio-button>
        <el-radio-button value="site_third">第三方动态</el-radio-button>
        <el-radio-button value="bili">B站热门</el-radio-button>
      </el-radio-group>
      <el-tag size="large" type="warning" effect="plain" round>
        {{ rankBy === 'bili' ? '抓取时参与人数' : `近 ${windowDays} 天浏览人数` }}
      </el-tag>
      <span v-if="!loading && total" class="text-xs text-text-placeholder">
        共 {{ total }} 条
      </span>
    </div>

    <!-- 首屏加载：还没有任何数据时才整块提示（翻页不卸载卡片，避免容器高度跳变） -->
    <el-text
      v-if="loading && !details.length && !total"
      class="hot-lottery-list__loading m-0 text-xs text-text-placeholder"
      tag="p"
    >
      正在加载热门抽奖…
    </el-text>

    <!-- 空态：整个榜单没有数据 -->
    <el-text
      v-else-if="!loading && !total"
      class="hot-lottery-list__empty m-0 text-xs text-text-placeholder"
      tag="p"
    >
      {{ emptyText }}
    </el-text>

    <template v-else>
      <!-- 卡片 + 分页同处一个滚动区：翻页只加 v-loading 遮罩；末页用占位卡补齐，整页高度不随卡片数变化。
           大屏下由外层等高容器限高并在内部滚动；窄屏单栏时仍保留 max-h-80 防止列表过长 -->
      <div
        class="hot-lottery-list__cards-area relative max-h-80 min-h-0 overflow-y-auto pr-1 bili-thin-scroll lg:max-h-none lg:flex-1"
        v-loading="loading"
        element-loading-text="加载中..."
      >
        <!-- 弱依赖降级：当前页卡片全部取不到（已删除 / 查询失败）时给换页提示，不留整块空白 -->
        <el-text
          v-if="!details.length"
          class="hot-lottery-list__page-empty m-0 text-xs text-text-placeholder"
          tag="p"
        >
          本页暂时取不到卡片（可能已删除），可以换个页码或每页条数再看看
        </el-text>

        <!-- 复用抽奖界面的小卡片列表（含点赞 / 收藏 / 转发 / 详情弹窗，不重复实现）；
             窄容器竖排单列，宽容器（xl 及以上）两列排布，避免卡片行数过多把首页左栏撑出大片空白 -->
        <BiliLotterySimpleList
          v-else
          class="hot-lottery-list__cards [&>div]:grid-cols-1 xl:[&>div]:grid-cols-2"
          :data="details"
          :initial-status="statusMap"
          :recent-viewer-map="recentViewerMap"
          :show-participants="rankBy === 'bili'"
          :rank-offset="(currentPage - 1) * pageSize"
          :placeholder-count="placeholderCount"
        />

        <!-- 服务端分页：随卡片一起滚动；页码 / 每页条数变化只查当前页，翻到总数之后自然没有下一页 -->
        <BiliPagination
          v-if="total > PAGE_SIZE_OPTIONS[0]"
          class="hot-lottery-list__pagination mt-3 flex-wrap justify-center gap-y-2"
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="PAGE_SIZE_OPTIONS"
          :total="total"
          :pager-count="5"
          :hide-on-single-page="false"
          layout="sizes, prev, pager, next"
          background
        />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Trophy } from '@element-plus/icons-vue'
import BiliLotterySimpleList from '@/components/lottery_data/bili_data/BiliLotterySimpleList.vue'
import BiliPagination from '@/components/CommonCompo/BiliPagination.vue'
import { fetchHotLotteries } from '@/api/notify/moment-api'
import type {
  HotLotteryCard,
  HotLotteryRankBy,
  InteractionStatusItem,
} from '@/api/notify/moment-api'
import {
  fetchInteractionStatusMap,
  lotteryCardInteractionTargets,
} from '@/utils/lotteryInteractionStatus'

/** 每页条数可选项（后端 `page_size` 上限 50）；默认值取 `props.pageSize` */
const PAGE_SIZE_OPTIONS = [6, 12, 24, 50]

const props = withDefaults(
  defineProps<{
    /** 浏览记录统计窗口（天） */
    windowDays?: number
    /** 默认每页卡片数（用户可在分页器里改） */
    pageSize?: number
  }>(),
  { windowDays: 7, pageSize: 6 }
)

/**
 * 当前页卡片：服务端分页（2.72.0）后一次只持有当前页，`card` 由榜单接口一次带回，
 * 直接喂给小卡片组件；形态由口径决定：
 * - site / bili：抽奖卡片（`raw` + `extra_info`，与 GetLotteryDetail 的 data 同形态）；
 * - site_third：第三方抽奖动态 item（`dynId` / `dynamicUrl` 等，识别为 THIRD_PARTY）。
 */
const details = ref<HotLotteryCard[]>([])
/** 符合口径的全部条数（接口 total，驱动分页器；不是当前页条数） */
const total = ref(0)
/** 当前页码（从 1 开始，变化即重新请求该页） */
const currentPage = ref(1)
/** 每页条数（用户可在分页器里切换，切换后回到第 1 页） */
const pageSize = ref(props.pageSize)
/** 当前卡片数据对应的每页条数：占位卡按它计算，切条数时不会先把容器撑高 */
const loadedPageSize = ref(props.pageSize)
/** 榜单口径：site=本站抽奖浏览人数；site_third=本站第三方动态浏览人数；bili=B站抓取时参与人数 */
const rankBy = ref<HotLotteryRankBy>('site')
/** 当前页的去重浏览人数（key=bizId）：榜单排序指标，透传给卡片展示 */
const recentViewerMap = ref<Record<string, number>>({})
/** 当前页互动态：一次批量拉取后注入卡片列表，不按卡片逐个请求 */
const statusMap = ref<Record<string, InteractionStatusItem> | null>(null)
const loading = ref(false)

/**
 * 末页占位卡数量：把卡片区补满一整页，翻到末页 / 卡片被剔除时容器高度不变。
 * 只有多页时（total > 每页条数）才补，单页榜单保持自然高度。
 */
const placeholderCount = computed(() => {
  if (total.value <= loadedPageSize.value) return 0
  return Math.max(0, loadedPageSize.value - details.value.length)
})

/** 空态文案：三个口径的数据来源不同，避免用一句话糊过去 */
const emptyText = computed(() =>
  rankBy.value === 'bili'
    ? '暂无热门抽奖数据'
    : rankBy.value === 'site_third'
      ? `近 ${props.windowDays} 天暂无第三方抽奖动态浏览记录`
      : `近 ${props.windowDays} 天暂无抽奖浏览记录`
)

/**
 * 在途请求签名：页码 / 每页条数 / 口径 / 窗口任一变才重发。
 * el-pagination 切换每页条数时会同时触发 `size-change` 与（必要时）`current-change`，
 * 用签名去重保证一次操作只发一次请求。
 */
let inflightSignature = ''

type HotLotteryResponse = Awaited<ReturnType<typeof fetchHotLotteries>>

function applyHotResponse(resp: HotLotteryResponse | null) {
  total.value = Number(resp?.total ?? 0)
  const items = resp?.items ?? []
  // 卡片缺失的项后端已剔除，这里再兜一层（弱依赖降级时不会渲染空壳卡片）
  details.value = items
    .map((item) => item.card)
    .filter((card): card is HotLotteryCard => Boolean(card))
  loadedPageSize.value = pageSize.value
  recentViewerMap.value = Object.fromEntries(
    items.map((item) => [String(item.bizId), Number(item.recentViewCount ?? 0)])
  )
}

async function loadStatusMap() {
  statusMap.value = details.value.length
    ? await fetchInteractionStatusMap(lotteryCardInteractionTargets(details.value))
    : {}
}

/**
 * 首屏在 SSR / 预渲染阶段取数：热门榜卡片随静态 HTML 一起下发，
 * 搜索引擎不会只抓到「正在加载热门抽奖…」空壳。
 */
const { data: ssrData } = await useAsyncData('home-hot-lotteries', async () => {
  try {
    return await fetchHotLotteries({
      windowDays: props.windowDays,
      page: 1,
      pageSize: props.pageSize,
      rankBy: 'site'
    })
  } catch {
    return null
  }
})
if (ssrData.value) {
  applyHotResponse(ssrData.value)
  loading.value = false
  inflightSignature = `site|${props.windowDays}|1|${pageSize.value}`
} else {
  loading.value = true
}

async function load() {
  const signature = `${rankBy.value}|${props.windowDays}|${currentPage.value}|${pageSize.value}`
  if (signature === inflightSignature) return
  inflightSignature = signature
  loading.value = true
  try {
    const resp = await fetchHotLotteries({
      windowDays: props.windowDays,
      page: currentPage.value,
      pageSize: pageSize.value,
      rankBy: rankBy.value,
    })
    applyHotResponse(resp)
    // 一次批量拉当前页互动态（按 bizType 分组 + 后端 50 上限分片）
    await loadStatusMap()
    // 数据变少导致当前页越界（如卡片被删 / 切到更大的每页条数）→ 回落最后一页重查
    const maxPage = Math.max(1, Math.ceil(total.value / pageSize.value))
    if (currentPage.value > maxPage) {
      currentPage.value = maxPage
    }
  } catch {
    // 静默：热门榜是旁路信息，失败不影响主页其他模块
    total.value = 0
    details.value = []
    recentViewerMap.value = {}
    statusMap.value = {}
  } finally {
    inflightSignature = ''
    loading.value = false
  }
}

onMounted(() => {
  if (ssrData.value) void loadStatusMap()
  void load()
})

// 页码 / 每页条数变化：只查当前页（签名去重保证一次操作只发一次请求）
watch([currentPage, pageSize], () => {
  void load()
})

// 切换本站 / 第三方 / B站口径后回到第 1 页再查（页码已在第 1 页时直接查）
watch(rankBy, () => {
  if (currentPage.value !== 1) currentPage.value = 1
  else void load()
})

// 外部调整默认每页条数（如响应式布局）时同步到分页器，由上面的 watcher 负责重查
watch(
  () => props.pageSize,
  (value) => {
    pageSize.value = value
  }
)
</script>
