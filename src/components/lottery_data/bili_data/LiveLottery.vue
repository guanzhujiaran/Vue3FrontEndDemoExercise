<template>
  <FlexContainer class="live-lottery-data-panel gap-6 pb-8">
    <section class="live-lottery-summary overflow-hidden rounded-lg border border-border-light p-px bg-gradient-bili-data">
      <div class="live-lottery-summary__inner flex flex-col gap-6 rounded-lg bg-bg p-5 sm:p-6">
        <div class="live-lottery-stats grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <el-statistic
            v-for="item in statCards"
            :key="item.key"
            class="live-lottery-stats__card cursor-pointer rounded-lg border p-3"
            :class="activeType === item.key ? 'border-primary bg-primary-light-9' : 'border-border-light bg-bg-page hover:border-primary-light-5'"
            :title="item.label"
            :value="item.total"
            @click="onStatCardClick(item.key)"
          />
        </div>

        <BiliScrapyStatusMini crawler-key="live" class="w-full" />

        <div class="live-lottery-filter-head space-y-1">
          <el-text class="live-lottery-filter-head__title text-sm font-semibold text-text-primary">筛选直播抽奖</el-text>
          <el-text class="live-lottery-filter-head__desc text-xs text-text-secondary">
            数据来自爬虫按直播间采集的金宝箱、天选时刻、红包与人气红包，按抽奖类型 + 抽奖 id 去重。
            默认仅显示进行中，点「全部」或清空筛选栏状态可查看全部历史数据。
          </el-text>
        </div>

        <div class="live-lottery-filter-row flex flex-wrap items-center gap-3">
          <el-input
            v-model="keyword"
            class="live-lottery-filter-row__keyword w-full sm:w-80"
            placeholder="搜索标题 / 奖品 / 礼物 / 发送者"
            clearable
            @keyup.enter="resetAndLoad"
            @clear="resetAndLoad"
          >
            <template #append>
              <el-button @click="resetAndLoad">搜索</el-button>
            </template>
          </el-input>
          <el-radio-group v-model="statusMode" class="live-lottery-filter-row__status" @change="onStatusModeChange">
            <el-radio-button value="ongoing">仅进行中</el-radio-button>
            <el-radio-button value="all">全部</el-radio-button>
          </el-radio-group>
          <el-radio-group v-model="activeType" class="live-lottery-filter-row__quick-type" @change="applyFilters">
            <el-radio-button v-for="meta in TYPE_META" :key="meta.key" :value="meta.key">
              {{ meta.label }}
            </el-radio-button>
          </el-radio-group>
          <el-button type="primary" plain @click="resetAndLoad">刷新</el-button>
        </div>

        <LotteryFilterBar
          :filter-params="filterParams"
          :filter-values="filterValues"
          @update:filter-values="onFilterValuesUpdate"
          @apply="applyFilters"
        />

        <el-text v-if="statsGeneratedAtText" class="live-lottery-summary__stats-time text-xs text-text-placeholder">
          统计时间：{{ statsGeneratedAtText }}
        </el-text>
      </div>
    </section>

    <section class="live-lottery-content">
      <BiliPaginationDataView
        :data="displayItems"
        :total="total"
        :page_size="pageSize"
        :show-pagination="!isOngoingView"
        :show-mount-toast="false"
        :EmptyMsg="'暂无直播抽奖数据'"
        v-model:CurrentPage="page"
        v-model:Loading="loading"
        v-model:Error="error"
        :ErrorMsg="errorMsg || '网络异常，请检查网络连接'"
        @retry-on-error="load"
      >
        <template #toolbar>
          <div class="live-lottery-toolbar flex flex-wrap items-center justify-end gap-3 rounded-lg border border-border-light bg-fill-light p-4">
            <div class="live-lottery-toolbar__auto-refresh relative flex items-center gap-2 pr-3">
              <el-switch v-model="autoRefresh" size="default" />
              <el-text class="text-xs text-text-secondary">自动刷新</el-text>
              <el-tooltip placement="top" effect="dark" :trigger="['hover', 'click']">
                <template #content>
                  <div class="max-w-72 leading-relaxed">
                    进行中视图不分页、按批次实时追加：新抽奖插到顶部，批次之间有分隔线，上上轮的过期抽奖自动清除；倒计时每秒更新，每 15 秒自动刷新。
                  </div>
                </template>
                <span
                  class="live-lottery-toolbar__hint absolute -right-1 -top-2 flex h-4 w-4 cursor-pointer items-center justify-center text-text-placeholder hover:text-primary"
                  role="button"
                  tabindex="0"
                  aria-label="查看列表刷新说明"
                >
                  <component :is="InfoCircleIcon" class="h-4 w-4" />
                </span>
              </el-tooltip>
            </div>
            <div class="live-lottery-toolbar__actions flex flex-wrap items-center gap-3">
              <LotteryDataTableToolbar
                :refresh_data="refreshData"
                v-model:view-mode="viewMode"
                :feedback-source="FEEDBACK_SOURCE.LIVE_LOTTERY"
              />
              <el-tag type="info" effect="plain" round>共 {{ total }} 条</el-tag>
            </div>
          </div>
        </template>

        <template #contents>
          <div v-if="viewMode === 'card'" ref="gridContainerRef" class="live-lottery-cards flex flex-col gap-3">
            <template v-for="batch in cardBatches" :key="batch.key">
            <div v-if="batch.label" class="live-lottery-round-divider flex items-center gap-3 py-1">
              <span class="h-px flex-1 bg-border-light"></span>
              <span class="rounded-full bg-primary-light-9 px-3 py-1 text-xs font-medium text-primary">{{ batch.label }}</span>
              <span class="h-px flex-1 bg-border-light"></span>
            </div>
            <div
              v-for="rowGroup in batch.rows"
              :key="rowGroup.key"
              class="live-lottery-row grid gap-3"
              :class="gridColsClass"
            >
            <el-card
              v-for="row in rowGroup.items"
              :key="row.id"
              class="live-lottery-card border-bili-lottery-purple-light bg-bili-lottery-panel"
              :class="{ 'live-lottery-card--removed invisible': isCardRemoved(row.id), 'animate-live-lottery-expire': isCardExpiring(row) }"
              body-class="p-2! bg-bili-lottery-panel"
              shadow="hover"
            >
              <div class="live-lottery-card__panel rounded border-2 border-bili-lottery-purple-light px-3 py-2">
                <div class="live-lottery-card__head flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <span class="text-base font-bold text-bili-lottery-purple">{{ typeMeta(row.lottery_type).label }}</span>
                    <el-tag class="live-lottery-card__status ml-1" :type="statusTagType(row)" effect="plain" round>{{ statusText(row) }}</el-tag>
                  </div>
                  <span class="live-lottery-card__id shrink-0 text-xs text-text-placeholder">ID {{ row.lottery_id_str || row.lottery_id }}</span>
                </div>

                <div v-if="!isEnded(row)" class="live-lottery-card__countdown mt-1 flex items-center text-sm text-bili-lottery-countdown">
                  <span>开奖倒计时</span>
                  <span v-if="hasCountdown(row) && !countdownEnded(row)" class="ml-2 text-lg font-bold tabular-nums">{{ countdownCompact(row) }}</span>
                  <el-tag v-else class="live-lottery-card__countdown-state ml-2" :type="hasCountdown(row) ? 'info' : statusTagType(row)" effect="plain" round>
                    {{ hasCountdown(row) ? '已结束' : '进行中' }}
                  </el-tag>
                  <span class="ml-2 text-xs text-text-placeholder">{{ formatTs(row.end_time) }}</span>
                </div>

                <div class="live-lottery-card__prize mt-2 flex items-center gap-2">
                  <div class="live-lottery-card__prize-badge relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded border border-bili-lottery-purple-light bg-bg text-xl font-bold text-bili-lottery-purple">
                    <img
                      v-if="prizeImage(row)"
                      class="h-full w-full object-cover"
                      :src="prizeImage(row)"
                      :alt="row.award_name || row.title || '奖品'"
                      :referrerpolicy="IMG_REFERRER_POLICY"
                    />
                    <span v-else>奖</span>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="live-lottery-card__title truncate text-base font-bold text-bili-lottery-purple" :title="row.award_name || row.title || ''">
                      {{ row.award_name || row.title || '—' }}
                    </div>
                    <div class="mt-1 flex flex-wrap items-center gap-1">
                      <span v-if="row.award_num > 0" class="rounded border border-bili-lottery-purple px-1 text-xs text-bili-lottery-purple">{{ row.award_num }} 份奖品</span>
                      <span v-if="row.award_amount && row.award_amount > 0" class="live-lottery-card__amount rounded border border-bili-lottery-purple px-1 text-xs text-bili-lottery-purple">{{ formatAwardAmount(row.award_amount) }}</span>
                      <span v-if="row.gift_name" class="rounded bg-bg px-1 text-xs text-text-secondary">{{ row.gift_name }}</span>
                    </div>
                  </div>
                </div>

                <div v-if="!hasResult(row)" class="live-lottery-card__info mt-2 text-xs text-text-regular">
                  <div v-for="(line, lineIndex) in conditionEntries(row)" :key="`cond-${lineIndex}`" class="flex items-start gap-1">
                    <span class="w-15 shrink-0 text-right text-bili-lottery-purple">{{ line.label }}</span>
                    <span class="min-w-0 flex-1">{{ line.value }}</span>
                  </div>
                  <div class="flex items-center gap-1"><span class="w-15 shrink-0 text-right text-bili-lottery-purple">发送者</span><span class="min-w-0 flex-1 truncate">{{ row.sender_name || '—' }}</span></div>
                  <div class="flex items-center gap-1"><span class="w-15 shrink-0 text-right text-bili-lottery-purple">直播间</span><span class="min-w-0 flex-1 truncate">{{ row.room_id_str || row.room_id || '—' }}</span></div>
                  <div v-if="row.start_time > 0" class="flex items-center gap-1"><span class="w-15 shrink-0 text-right text-bili-lottery-purple">开始</span><span class="min-w-0 flex-1 truncate">{{ formatTs(row.start_time) }}</span></div>
                  <div class="flex items-center gap-1"><span class="w-15 shrink-0 text-right text-bili-lottery-purple">结束</span><span class="min-w-0 flex-1 truncate">{{ formatTs(row.end_time) }}</span></div>
                </div>

                <div v-else class="live-lottery-card__result mt-2 rounded-xl border border-bili-lottery-purple-light bg-bg px-2 py-2">
                  <div class="mb-1 flex items-center justify-between">
                    <span class="text-sm font-bold text-bili-lottery-purple">抽奖结果</span>
                    <span class="text-xs text-text-placeholder">{{ (row.award_users || []).length }} 位中奖</span>
                  </div>
                  <div v-if="(row.award_users || []).length" class="max-h-36 space-y-1 overflow-y-auto">
                    <div v-for="user in row.award_users" :key="user.uid" class="live-lottery-card__winner flex items-center gap-2 rounded px-1 py-1 hover:bg-fill-lighter">
                      <el-link class="flex min-w-0 flex-1 items-center gap-2" type="primary" @click="gotoUser(user.uid)">
                        <img
                          class="h-6 w-6 shrink-0 rounded-full object-cover"
                          :src="user.face"
                          :alt="user.uname"
                          :referrerpolicy="IMG_REFERRER_POLICY"
                        />
                        <span class="min-w-0 flex-1 truncate text-xs text-text-primary">{{ user.uname }}</span>
                        <span v-if="user.level > 0" class="shrink-0 rounded border border-bili-lottery-purple px-1 text-xs text-bili-lottery-purple">LV{{ user.level }}</span>
                      </el-link>
                    </div>
                  </div>
                  <div v-else class="py-1 text-xs text-text-placeholder">暂无中奖用户</div>
                  <el-button class="mt-2 w-full! rounded-full!" type="primary" plain @click="confirmResult(row)">确认</el-button>
                </div>

                <div class="live-lottery-card__actions mt-2 grid grid-cols-2 gap-2">
                  <el-button class="rounded-full! border-bili-lottery-action! bg-bili-lottery-action! text-white!" @click="openRoom(row)">跳转直播间</el-button>
                  <el-button class="rounded-full!" plain :disabled="!row.ruid" @click="gotoUser(row.ruid)">UP空间</el-button>
                </div>

                <div class="live-lottery-card__footer mt-2 text-center text-xs text-text-placeholder">
                  <el-link
                    v-if="row.room_id"
                    class="live-lottery-card__room-link text-xs"
                    type="primary"
                    :href="liveRoomUrl(row)"
                    target="_blank"
                    :rel="LINK_REL"
                    :referrerpolicy="LINK_REFERRER_POLICY"
                    @click.prevent="openRoom(row)"
                  >
                    直播间 {{ row.room_id_str || row.room_id }}
                  </el-link>
                  <span v-else>暂无直播间</span>
                  <span> · 奖品由主播提供</span>
                </div>
              </div>
            </el-card>
            </div>
            </template>
          </div>

          <div v-else-if="viewMode === 'simple'" class="live-lottery-simple flex flex-col gap-2">
            <template v-for="batch in batches" :key="batch.key">
            <div v-if="batch.label" class="live-lottery-round-divider flex items-center gap-3 py-1">
              <span class="h-px flex-1 bg-border-light"></span>
              <span class="rounded-full bg-primary-light-9 px-3 py-1 text-xs font-medium text-primary">{{ batch.label }}</span>
              <span class="h-px flex-1 bg-border-light"></span>
            </div>
            <div
              v-for="row in batch.items"
              :key="row.id"
              class="live-lottery-simple__row flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border-light bg-bg-page px-3 py-2"
            >
              <el-tag :type="typeMeta(row.lottery_type).tag" effect="light" round>
                {{ typeMeta(row.lottery_type).label }}
              </el-tag>
              <span class="live-lottery-simple__title min-w-0 flex-1 truncate text-sm text-text-primary">
                {{ row.award_name || row.title || '—' }}
              </span>
              <span v-if="row.award_amount && row.award_amount > 0" class="live-lottery-simple__amount text-sm font-semibold text-bili-lottery-purple">{{ formatAwardAmount(row.award_amount) }}</span>
              <span v-if="!isEnded(row)" class="live-lottery-simple__countdown text-sm font-semibold" :class="countdownClass(row)">
                {{ countdownText(row) }}
              </span>
              <el-tag :type="statusTagType(row)" effect="plain" round>{{ statusText(row) }}</el-tag>
              <span class="live-lottery-simple__end-time text-xs text-text-placeholder">{{ formatTs(row.end_time) }}</span>
            </div>
            </template>
          </div>

          <el-table
            v-else
            class="live-lottery-table"
            :data="displayItems"
            border
            stripe
            row-key="id"
            :row-class-name="tableRowClass"
            empty-text="暂无数据"
          >
            <el-table-column v-if="isOngoingView" label="批次" width="140">
              <template #default="{ row }">{{ batchLabelOf(row.id) }}</template>
            </el-table-column>
            <el-table-column label="类型" width="110" fixed>
              <template #default="{ row }">
                <el-tag :type="typeMeta(row.lottery_type).tag" effect="light" round>
                  {{ typeMeta(row.lottery_type).label }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="抽奖 ID" width="170" show-overflow-tooltip>
              <template #default="{ row }">{{ row.lottery_id_str || row.lottery_id }}</template>
            </el-table-column>
            <el-table-column label="直播间" width="120">
              <template #default="{ row }">
                <el-link
                  v-if="row.room_id"
                  class="live-lottery-table__room-link"
                  type="primary"
                  :href="liveRoomUrl(row)"
                  target="_blank"
                  :rel="LINK_REL"
                  :referrerpolicy="LINK_REFERRER_POLICY"
                  @click.prevent="openRoom(row)"
                >
                  {{ row.room_id_str || row.room_id }}
                </el-link>
                <span v-else>—</span>
              </template>
            </el-table-column>
            <el-table-column label="标题 / 奖品" min-width="200" show-overflow-tooltip>
              <template #default="{ row }">{{ row.award_name || row.title || '—' }}</template>
            </el-table-column>
            <el-table-column label="金额" width="100" align="right">
              <template #default="{ row }">
                <span class="live-lottery-table__amount">{{ formatAwardAmount(row.award_amount) || '—' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="礼物" width="130" show-overflow-tooltip>
              <template #default="{ row }">{{ row.gift_name || '—' }}</template>
            </el-table-column>
            <el-table-column label="发送者" width="140" show-overflow-tooltip>
              <template #default="{ row }">{{ row.sender_name || '—' }}</template>
            </el-table-column>
            <el-table-column label="开始时间" width="170">
              <template #default="{ row }">{{ formatTs(row.start_time) }}</template>
            </el-table-column>
            <el-table-column label="结束时间" width="170">
              <template #default="{ row }">{{ formatTs(row.end_time) }}</template>
            </el-table-column>
            <el-table-column label="倒计时" width="150">
              <template #default="{ row }">
                <span v-if="!isEnded(row)" class="live-lottery-table__countdown font-semibold" :class="countdownClass(row)">
                  {{ countdownText(row) }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-tag :type="statusTagType(row)" effect="plain" round>
                  {{ statusText(row) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="最近采集" width="170">
              <template #default="{ row }">{{ formatTs(row.last_seen_at) }}</template>
            </el-table-column>
          </el-table>
        </template>
      </BiliPaginationDataView>
    </section>

    <LotteryGuidePanel category="live" />
  </FlexContainer>
</template>

<script setup lang="ts">
import { computed, nextTick, onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { formatDateTime } from '@/utils/dateFormat'
import { openExternalLink, IMG_REFERRER_POLICY, LINK_REFERRER_POLICY, LINK_REL } from '@/utils/PageOpen/linkPolicy'
import { getBiliLiveRoomUrl, gotoBiliUserSpace } from '@/utils/PageOpen/BiliJump'
import liveLotteryApi, {
  type LiveLotteryItem,
  type LiveLotteryListParams,
  type LiveLotteryType,
  type LiveLotteryTypeStat
} from '@/api/lottery_data/bili/live_lottery_api'
import lotteryDataBaseApi, { type FilterParamMeta } from '@/api/lottery_data/bili/lottery_database_bili_api'
import { collectSsrData, getSsrData } from '@/app/ssrData'
import { ssrFilterKeyOf } from '@/utils/useLotteryData.ts'
import { useBiliLotteryRecord } from '@/stores/bili_lottery_record.ts'
import { FEEDBACK_SOURCE } from '@/api/notify/message_feedback'
import InfoCircleIcon from '@/assets/svgs/audit/ic_info-circle.svg?component'
import LotteryGuidePanel from '@/components/editorial/LotteryGuidePanel.vue'
import BiliScrapyStatusMini from './BiliScrapyStatusMini.vue'
import LotteryFilterBar from './LotteryFilterBar.vue'
import LotteryDataTableToolbar from './LotteryDataTableToolbar.vue'

defineOptions({ name: 'LiveLottery' })

/** 类型展示元数据：顺序与后端统计接口一致 */
interface LiveLotteryTypeMeta {
  key: LiveLotteryType | ''
  label: string
  tag: 'primary' | 'success' | 'info' | 'warning' | 'danger'
}

const TYPE_META: LiveLotteryTypeMeta[] = [
  { key: '', label: '全部收录', tag: 'info' },
  { key: 'gold_box', label: '金宝箱', tag: 'warning' },
  { key: 'anchor', label: '天选时刻', tag: 'danger' },
  { key: 'red_pocket', label: '红包', tag: 'success' },
  { key: 'popular_red_pocket', label: '人气红包', tag: 'primary' }
]
const TYPE_META_MAP = new Map(TYPE_META.map((item) => [item.key, item]))

/**
 * 状态文案按类型区分（各字段在 B 站协议里的语义不同）：
 * - 金宝箱：轮次 status（1=已参与）
 * - 天选时刻：lot_status（0 进行中 / 1 已结束 / 2 已开奖）
 * - 红包：仓库写入 1=仍可领取 / 0=已结束
 * - 人气红包：lot_status（0 进行中 / 1 已结束 / 2 已开奖）
 * 结束时间已过的记录会动态覆盖为「已结束」，不依赖爬虫回写 status。
 */
const STATUS_TEXT: Record<string, Record<number, string>> = {
  gold_box: { 0: '可参与', 1: '已参与' },
  anchor: { 0: '进行中', 1: '已结束', 2: '已开奖' },
  red_pocket: { 0: '已结束', 1: '可参与' },
  popular_red_pocket: { 0: '进行中', 1: '已结束', 2: '已开奖' }
}

const POLL_INTERVAL_MS = 15_000

const page = ref(1)
const pageSize = ref(20)
const loading = ref(true)
const error = ref(false)
const errorMsg = ref('')
const items = ref<LiveLotteryItem[]>([])
const total = ref(0)

/** 进行中视图的实时流：每条记录带所属批次；刷新只追加新批次，不重排旧项 */
interface LiveLotteryFeedEntry {
  item: LiveLotteryItem
  addedRound: number
  addedAt: number
  lastSeenRound: number
}
const feed = ref<LiveLotteryFeedEntry[]>([])
let roundSeq = 0

const typeStats = ref<LiveLotteryTypeStat[]>([])
const statsTotal = ref(0)
const statsGeneratedAt = ref<number | null>(null)

/** 筛选元数据与取值：与其他抽奖页共用 LotteryFilterBar，默认只取进行中 */
const filterParams = ref<FilterParamMeta[]>(
  getSsrData<FilterParamMeta[]>(ssrFilterKeyOf('GetLiveLotteryList')) ?? []
)
const filterValues = ref<Record<string, any>>({})
const statusMode = ref<'ongoing' | 'all'>('ongoing')
const autoRefresh = ref(true)

/** 三视图与其他抽奖页共用持久化状态 */
const ClickedBiliLotteryId = useBiliLotteryRecord()
const viewMode = ref<'card' | 'table' | 'simple'>(ClickedBiliLotteryId.lottery_view_mode)

/** 倒计时只按秒级 end_time 计算，客户端 tick 驱动；SSR 首帧不渲染避免水合抖动 */
const nowSec = ref(0)
const countdownReady = ref(false)
let countdownTimer: number | undefined
let pollTimer: number | undefined
let activatedOnce = false

/** 卡片容器与列数：按容器实际可用宽度计算，保证「行内张数 = 网格列数」 */
const gridContainerRef = ref<HTMLElement | null>(null)
const gridColumns = ref(4)
const CARD_MIN_WIDTH = 240
const CARD_GAP = 12
const GRID_COLS_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6'
}
let resizeObserver: ResizeObserver | undefined
/** 已播放完过期动画、仅保留占位的卡片 id */
const removedIds = ref<Set<number>>(new Set())
/** 卡片首次判定过期的时间（秒），用于控制动画时长 */
const expiredAt = new Map<number, number>()
/** 抽奖结果首次出现的时间（秒），用于 30 秒后自动移除 */
const resultSeenAt = new Map<number, number>()
const RESULT_DISPLAY_SECONDS = 30

const keyword = computed<string>({
  get: () => (filterValues.value.keyword as string) ?? '',
  set: (val: string) => {
    filterValues.value = { ...filterValues.value, keyword: val }
  }
})

const activeType = computed<LiveLotteryType | ''>({
  get: () => (filterValues.value.lottery_type as LiveLotteryType) || '',
  set: (val: LiveLotteryType | '') => {
    filterValues.value = { ...filterValues.value, lottery_type: val || null }
  }
})

/** 仅 status=-1（默认进行中）走全量实时流，其余状态走普通分页 */
const isOngoingView = computed(() => {
  const raw = filterValues.value.status
  if (raw === undefined) return true
  if (raw === null || raw === '') return false
  return Number(raw) === -1
})

const displayItems = computed<LiveLotteryItem[]>(() =>
  isOngoingView.value ? feed.value.map((entry) => entry.item) : items.value
)

interface FeedBatch {
  key: string
  addedRound: number
  label: string
  items: LiveLotteryItem[]
}

/** 只分「本轮新增」和「原有」两组：中间一条分隔线，不按每轮分别切分 */
const batches = computed<FeedBatch[]>(() => {
  if (!isOngoingView.value) {
    return [{ key: 'all', addedRound: 0, label: '', items: displayItems.value }]
  }
  const newEntries = feed.value.filter((entry) => entry.addedRound === roundSeq)
  const oldEntries = feed.value.filter((entry) => entry.addedRound !== roundSeq)
  const result: FeedBatch[] = []
  if (newEntries.length) {
    result.push({
      key: 'new',
      addedRound: roundSeq,
      label: `本轮新增 ${newEntries.length} 条 · ${formatDateTime(newEntries[0].addedAt)}`,
      items: newEntries.map((entry) => entry.item)
    })
  }
  if (oldEntries.length) {
    result.push({
      key: 'old',
      addedRound: 0,
      label: '',
      items: oldEntries.map((entry) => entry.item)
    })
  }
  return result
})

interface CardRow {
  key: string
  items: LiveLotteryItem[]
}

interface CardBatch {
  key: string
  label: string
  rows: CardRow[]
}

/** 卡片视图按当前列数切成行：整行卡片都清理后才移除该行 */
const cardBatches = computed<CardBatch[]>(() => {
  return batches.value
    .map((batch) => {
      const rows: CardRow[] = []
      for (let index = 0; index < batch.items.length; index += gridColumns.value) {
        const chunk = batch.items.slice(index, index + gridColumns.value)
        if (chunk.some((item) => !isCardRemoved(item.id))) {
          rows.push({ key: `${batch.key}-${index}`, items: chunk })
        }
      }
      return { key: batch.key, label: batch.label, rows }
    })
    .filter((batch) => batch.rows.length > 0)
})

/** 参与条件：按 B 站源码 require_type / join_type 的文案映射 */
function conditionEntries(row: Record<string, any>): { label: string; value: string }[] {
  const lines: { label: string; value: string }[] = []
  if (row.gift_name && Number(row.gift_num) > 0) {
    lines.push({ label: '投喂', value: `${row.gift_name} x ${row.gift_num}` })
  }
  if (row.danmu) {
    lines.push({ label: '弹幕口令', value: String(row.danmu) })
  }
  const requireType = Number(row.require_type || 0)
  const requireValue = Number(row.require_value || 0)
  let condition = ''
  if (requireType === 1) condition = '关注主播'
  else if (requireType === 2) condition = `粉丝勋章等级至少为 ${requireValue}`
  else if (requireType === 3) {
    const guard = requireValue === 1 ? '总督' : requireValue === 2 ? '提督' : requireValue === 3 ? '舰长' : ''
    condition = `大航海等级达到 ${guard}`
  } else if (requireType === 4) condition = `直播等级至少为 ${requireValue}`
  else if (requireType === 5) condition = `主站等级至少为 ${requireValue}`
  else if (row.require_text) condition = String(row.require_text)
  lines.push({ label: '参与条件', value: condition || '无' })
  return lines
}

function prizeImage(row: Record<string, any>): string {
  const src = String(row.award_image || '')
  return /^https?:\/\//i.test(src) ? src : ''
}

function isCardRemoved(id: number): boolean {
  // 自动清理只属于「仅进行中」实时流；「全部」是历史视图，过期记录必须保留展示
  return isOngoingView.value && removedIds.value.has(id)
}

function isCardExpiring(row: Record<string, any>): boolean {
  return isOngoingView.value && !isCardRemoved(row.id) && countdownEnded(row) && Number(row.end_time) > 0
}

/** 是否已出抽奖结果（已开奖或有中奖用户） */
function hasResult(row: Record<string, any>): boolean {
  return Number(row.status) === 2 || (Array.isArray(row.award_users) && row.award_users.length > 0)
}

/** 用户主动确认：立即移除卡片（保留占位，整行清空后再删行） */
function confirmResult(row: Record<string, any>): void {
  if (isCardRemoved(row.id)) return
  removedIds.value = new Set([...removedIds.value, row.id])
  resultSeenAt.delete(row.id)
}

function gotoUser(uid: number): void {
  if (uid > 0) gotoBiliUserSpace(uid)
}

/** 每秒检查：抽奖结果展示 30 秒后自动移除；普通抽奖按 end_time 过期动画 */
function tickExpiry(): void {
  if (!countdownReady.value || !isOngoingView.value) return
  const now = nowSec.value
  let changed = false
  const next = new Set(removedIds.value)
  for (const item of displayItems.value) {
    if (isCardRemoved(item.id)) continue
    if (hasResult(item)) {
      const first = resultSeenAt.get(item.id) ?? now
      if (!resultSeenAt.has(item.id)) resultSeenAt.set(item.id, first)
      if (now - first >= RESULT_DISPLAY_SECONDS) {
        next.add(item.id)
        changed = true
      }
      continue
    }
    const end = Number(item.end_time)
    if (!end || now < end) continue
    const first = expiredAt.get(item.id) ?? now
    if (!expiredAt.has(item.id)) expiredAt.set(item.id, first)
    if (now - first >= 1 && !next.has(item.id)) {
      next.add(item.id)
      changed = true
    }
  }
  if (changed) removedIds.value = next
}

/** 按容器实际宽度计算能放下几张卡片，避免「多出一张换行」 */
function recalcColumns(): void {
  const element = gridContainerRef.value
  const width = element?.clientWidth ?? 0
  if (width <= 0) return
  const columns = Math.floor((width + CARD_GAP) / (CARD_MIN_WIDTH + CARD_GAP))
  gridColumns.value = Math.min(6, Math.max(1, columns))
}

const gridColsClass = computed(() => GRID_COLS_CLASS[gridColumns.value] ?? 'grid-cols-1')

function batchLabelOf(id: number): string {
  const entry = feed.value.find((e) => e.item.id === id)
  if (!entry) return '—'
  return entry.addedRound === roundSeq ? '本轮新增' : '原有'
}

function tableRowClass({ row }: { row: LiveLotteryItem }): string {
  if (!isOngoingView.value) return ''
  const firstNewIndex = feed.value.findIndex((e) => e.addedRound === roundSeq)
  const index = feed.value.findIndex((e) => e.item.id === row.id)
  return firstNewIndex >= 0 && index === firstNewIndex
    ? 'live-lottery-batch-start border-t-2 border-primary'
    : ''
}

const statsGeneratedAtText = computed(() =>
  statsGeneratedAt.value ? formatDateTime(statsGeneratedAt.value) : ''
)

const statCards = computed(() =>
  TYPE_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    total:
      meta.key === ''
        ? statsTotal.value
        : typeStats.value.find((item) => item.lottery_type === meta.key)?.total ?? 0
  }))
)

function typeMeta(type: string): LiveLotteryTypeMeta {
  return TYPE_META_MAP.get(type as LiveLotteryType) ?? { key: '', label: type || '未知', tag: 'info' }
}

/** end_time 过期即视为结束（仅在客户端 tick 启动后生效，SSR 首帧不参与） */
function isEnded(row: Record<string, any>): boolean {
  return countdownReady.value && Number(row.end_time) > 0 && Number(row.end_time) <= nowSec.value
}

function statusText(row: Record<string, any>): string {
  if (isEnded(row)) return '已结束'
  return STATUS_TEXT[row.lottery_type]?.[row.status] ?? `状态 ${row.status}`
}

function statusTagType(row: Record<string, any>): 'success' | 'info' | 'warning' {
  if (isEnded(row)) return 'info'
  const map: Record<string, Record<number, 'success' | 'info' | 'warning'>> = {
    gold_box: { 0: 'warning', 1: 'success' },
    anchor: { 0: 'success', 1: 'info', 2: 'warning' },
    red_pocket: { 0: 'info', 1: 'success' },
    popular_red_pocket: { 0: 'success', 1: 'info', 2: 'warning' }
  }
  return map[row.lottery_type]?.[row.status] ?? 'info'
}

function countdownText(row: Record<string, any>): string {
  if (!countdownReady.value || !row.end_time) return '—'
  const diff = Number(row.end_time) - nowSec.value
  if (diff <= 0) return '已结束'
  const days = Math.floor(diff / 86400)
  const hours = Math.floor((diff % 86400) / 3600)
  const minutes = Math.floor((diff % 3600) / 60)
  const seconds = diff % 60
  if (days > 0) return `${days}天${hours}小时`
  if (hours > 0) return `${hours}小时${minutes}分`
  if (minutes > 0) return `${minutes}分${seconds}秒`
  return `${seconds}秒`
}

function countdownClass(row: Record<string, any>): string {
  if (!countdownReady.value || !row.end_time) return 'text-text-placeholder'
  const diff = Number(row.end_time) - nowSec.value
  if (diff <= 0) return 'text-text-placeholder'
  if (diff < 3600) return 'text-danger'
  if (diff < 86400) return 'text-warning'
  return 'text-text-secondary'
}

interface CountdownParts {
  days: number
  hours: number
  minutes: number
  seconds: number
  ended: boolean
}

function countdownParts(row: Record<string, any>): CountdownParts | null {
  if (!countdownReady.value || !row.end_time) return null
  const diff = Number(row.end_time) - nowSec.value
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true }
  return {
    days: Math.floor(diff / 86400),
    hours: Math.floor((diff % 86400) / 3600),
    minutes: Math.floor((diff % 3600) / 60),
    seconds: diff % 60,
    ended: false
  }
}

function hasCountdown(row: Record<string, any>): boolean {
  return countdownParts(row) !== null
}

function countdownEnded(row: Record<string, any>): boolean {
  return countdownParts(row)?.ended === true
}

/** B 站福袋式紧凑倒计时：按时长自动降位，过期 / 无结束时间由模板兜底 */
function countdownCompact(row: Record<string, any>): string {
  const parts = countdownParts(row)
  if (!parts || parts.ended) return '00:00'
  const pad = (value: number) => String(value).padStart(2, '0')
  if (parts.days > 0) return `${pad(parts.days)}:${pad(parts.hours)}:${pad(parts.minutes)}:${pad(parts.seconds)}`
  if (parts.hours > 0) return `${pad(parts.hours)}:${pad(parts.minutes)}:${pad(parts.seconds)}`
  return `${pad(parts.minutes)}:${pad(parts.seconds)}`
}

/** href 保持服务端安全的 H5 地址；移动端 App schema 在点击时现场决定 */
function liveRoomUrl(row: Record<string, any>): string {
  const roomId = row.room_id_str || row.room_id
  return roomId ? `https://live.bilibili.com/${roomId}` : ''
}

/** 点击跳转：移动端走 bilibili://live/{roomId} 唤起 App，桌面端走 H5；统一 no-referrer */
function openRoom(row: Record<string, any>): void {
  const roomId = row.room_id_str || row.room_id
  if (!roomId) return
  openExternalLink(getBiliLiveRoomUrl(roomId))
}

function formatTs(ts: number): string {
  return ts ? formatDateTime(ts) : '—'
}

/** 人均金额（元）：后端已按 award_per_capita ÷ 100 换算，0 / 空值不展示 */
function formatAwardAmount(amount: number | null | undefined): string {
  const value = Number(amount)
  return Number.isFinite(value) && value > 0 ? `¥${value.toFixed(2)}` : ''
}

function buildDefaultFilterValues(params: FilterParamMeta[]): Record<string, any> {
  const defaults: Record<string, any> = {}
  for (const param of params) {
    defaults[param.param_name] = param.default_value ?? null
  }
  return defaults
}

async function loadFilterParams() {
  try {
    const resp = await lotteryDataBaseApi.getLotteryFilterParams()
    if (resp.code === 0 && resp.data) {
      const endpoint = resp.data.endpoints.find((e) => e.endpoint_path === 'GetLiveLotteryList')
      if (endpoint) {
        filterParams.value = endpoint.params
        filterValues.value = buildDefaultFilterValues(endpoint.params)
        collectSsrData(ssrFilterKeyOf('GetLiveLotteryList'), filterParams.value)
      }
    }
  } catch (e) {
    console.error('加载直播抽奖筛选参数失败:', e)
  }
}

/** 进行中视图按 100/页循环拉全量，UI 上不分页 */
async function fetchAllOngoing(base: Omit<LiveLotteryListParams, 'pageNum' | 'pageSize'>): Promise<LiveLotteryItem[]> {
  const collected: LiveLotteryItem[] = []
  const size = 100
  let pageNum = 1
  let totalPages = 1
  while (pageNum <= totalPages) {
    const res = await liveLotteryApi.list({ ...base, pageNum, pageSize: size })
    if (res.code !== 0 || !res.data) break
    collected.push(...(res.data.items ?? []))
    totalPages = Math.max(1, Math.ceil((res.data.total ?? 0) / size))
    pageNum += 1
  }
  return collected
}

/** 刷新增量：新记录插到顶部并标记当前批次；旧记录相对顺序不变；过期两轮以上的记录清除 */
function applyFeed(fresh: LiveLotteryItem[], at: number) {
  roundSeq += 1
  const round = roundSeq
  const freshIds = new Set(fresh.map((item) => item.id))
  const existingIds = new Set(feed.value.map((entry) => entry.item.id))
  const added: LiveLotteryFeedEntry[] = fresh
    .filter((item) => !existingIds.has(item.id))
    .map((item) => ({ item, addedRound: round, addedAt: at, lastSeenRound: round }))
  const kept: LiveLotteryFeedEntry[] = []
  for (const entry of feed.value) {
    if (freshIds.has(entry.item.id)) {
      kept.push({ ...entry, lastSeenRound: round })
    } else if (entry.lastSeenRound >= round - 1) {
      kept.push(entry)
    }
  }
  feed.value = [...added, ...kept]
}

let lastFilterKey = ''
function currentFilterKey(): string {
  return JSON.stringify([
    activeType.value,
    filterValues.value.room_id,
    filterValues.value.status,
    keyword.value,
    filterValues.value.sort_by,
    filterValues.value.sort_order
  ])
}

async function load(silent = false) {
  if (!silent) loading.value = true
  error.value = false
  errorMsg.value = ''
  try {
    const statusRaw = filterValues.value.status
    const base = {
      lotteryType: activeType.value,
      roomId: filterValues.value.room_id ?? null,
      status: statusRaw == null || statusRaw === '' ? null : Number(statusRaw),
      keyword: keyword.value.trim(),
      sortBy: (filterValues.value.sort_by as LiveLotteryListParams['sortBy']) ?? 'last_seen_at',
      sortOrder: (filterValues.value.sort_order as LiveLotteryListParams['sortOrder']) ?? 'desc'
    }
    // 筛选条件变化意味着换了结果集，批次从头计数；纯刷新保留旧批次与位置
    const filterKey = currentFilterKey()
    if (filterKey !== lastFilterKey) {
      feed.value = []
      roundSeq = 0
      lastFilterKey = filterKey
      removedIds.value = new Set()
      expiredAt.clear()
      resultSeenAt.clear()
    }

    if (isOngoingView.value) {
      const fresh = await fetchAllOngoing({ ...base, status: -1 })
      applyFeed(fresh, Date.now())
      total.value = fresh.length
      items.value = []
    } else {
      const res = await liveLotteryApi.list({
        ...base,
        pageNum: page.value,
        pageSize: pageSize.value
      })
      if (res.code === 0 && res.data) {
        items.value = res.data.items ?? []
        total.value = res.data.total ?? 0
      } else {
        error.value = true
        errorMsg.value = res.msg || '加载直播抽奖数据失败'
      }
    }
  } catch {
    error.value = true
    errorMsg.value = '加载直播抽奖数据失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

async function loadStats() {
  try {
    const res = await liveLotteryApi.stats()
    if (res.code === 0 && res.data) {
      typeStats.value = res.data.rows ?? []
      statsTotal.value = res.data.total ?? 0
      statsGeneratedAt.value = res.data.generated_at || null
    }
  } catch {
    // 分类统计只是页头旁路信息，失败不打断列表展示
  }
}

/** 筛选 / 搜索 / 刷新：回到第一页并重新取数 */
function resetAndLoad() {
  if (page.value !== 1) {
    // 页码变化由 watch 触发 load，避免同一操作请求两次
    page.value = 1
    return
  }
  void load()
}

function onFilterValuesUpdate(values: Record<string, any>) {
  filterValues.value = values
}

function applyFilters() {
  resetAndLoad()
}

function onStatusModeChange() {
  filterValues.value = {
    ...filterValues.value,
    status: statusMode.value === 'ongoing' ? '-1' : null
  }
  applyFilters()
}

function selectType(key: LiveLotteryType | '') {
  if (activeType.value === key) return
  activeType.value = key
  resetAndLoad()
}

function onStatCardClick(key: LiveLotteryType | '') {
  selectType(key)
}

function refreshData() {
  void load()
}

function startCountdown() {
  nowSec.value = Math.floor(Date.now() / 1000)
  countdownReady.value = true
  if (countdownTimer !== undefined) return
  countdownTimer = window.setInterval(() => {
    nowSec.value = Math.floor(Date.now() / 1000)
    tickExpiry()
  }, 1000)
}

function stopCountdown() {
  if (countdownTimer !== undefined) {
    window.clearInterval(countdownTimer)
    countdownTimer = undefined
  }
  countdownReady.value = false
}

function startPolling() {
  if (pollTimer !== undefined) return
  pollTimer = window.setInterval(() => {
    // 后台标签页不发无意义请求，回到前台后由下一次 tick 继续
    if (document.hidden) return
    void load(true)
  }, POLL_INTERVAL_MS)
}

function stopPolling() {
  if (pollTimer !== undefined) {
    window.clearInterval(pollTimer)
    pollTimer = undefined
  }
}

watch(() => filterValues.value.status, (value) => {
  // 元数据尚未就绪时保持默认「仅进行中」，不被 undefined 重置为全部
  if (value === undefined) return
  statusMode.value = value == null || value === '' ? 'all' : 'ongoing'
})

watch(autoRefresh, (enabled) => {
  if (enabled) startPolling()
  else stopPolling()
})

watch(page, () => {
  void load()
})

// 用 useAsyncData 加载筛选元数据，使其进入 SSR payload：
// 客户端 hydration 时复用 payload（而非重新请求），filterParams 立即可用。
const { data: filterMeta } = await useAsyncData(
  'lot:live_lottery:filterMeta',
  async () => {
    await loadFilterParams()
    return filterParams.value
  }
)
if (filterMeta.value) {
  filterParams.value = filterMeta.value
}
if (Object.keys(filterValues.value).length === 0) {
  filterValues.value = buildDefaultFilterValues(filterParams.value)
}

// ============ 首屏数据：setup 阶段取数，SSR / 预渲染的 HTML 才带列表内容 ============
const { data: firstPageData } = await useAsyncData(
  'lot:live_lottery:firstPage',
  async () => {
    await load()
    return {
      items: items.value,
      total: total.value,
      error: error.value,
      errorMsg: errorMsg.value,
      feed: feed.value,
      roundSeq,
      filterKey: lastFilterKey
    }
  }
)
if (firstPageData.value) {
  items.value = firstPageData.value.items
  total.value = firstPageData.value.total
  error.value = firstPageData.value.error
  errorMsg.value = firstPageData.value.errorMsg
  feed.value = firstPageData.value.feed
  roundSeq = firstPageData.value.roundSeq
  lastFilterKey = firstPageData.value.filterKey
  loading.value = false
}

onMounted(async () => {
  // 预渲染页首屏是构建期快照，挂载后再拉一次最新数据
  await nextTick()
  recalcColumns()
  if (gridContainerRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(recalcColumns)
    resizeObserver.observe(gridContainerRef.value)
  }
  void load()
  void loadStats()
  startCountdown()
  if (autoRefresh.value) startPolling()
})

onActivated(() => {
  if (activatedOnce) void load(true)
  activatedOnce = true
  void nextTick(recalcColumns)
  startCountdown()
  if (autoRefresh.value) startPolling()
})

onDeactivated(() => {
  stopCountdown()
  stopPolling()
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  resizeObserver = undefined
  stopCountdown()
  stopPolling()
})
</script>
