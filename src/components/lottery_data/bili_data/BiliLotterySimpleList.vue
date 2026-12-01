<template>
  <div class="bili-lottery-simple-list">
    <!-- 占位卡存在时行高统一为 1fr：占位卡会被拉伸到与真实卡片同高，整页高度不随卡片数变化 -->
    <div
      class="grid gap-3 grid-cols-[repeat(auto-fill,minmax(220px,1fr))]"
      :class="{ 'auto-rows-[1fr]': placeholderCount > 0 }"
    >
      <div
        v-for="(item, idx) in parsedData"
        :key="getKey(item, idx)"
        class="simple-card group cursor-pointer rounded-lg border border-border-light bg-bg-page p-3 min-h-[110px] transition-colors hover:border-primary hover:bg-fill-lighter"
        :class="{ 'simple-card-grand-prize': item.normalized.extraInfo?.is_grand_prize }"
        @click="openDetail(item)"
      >
        <!-- 类型 + 状态 小标识 -->
        <div class="mb-2 flex flex-wrap items-center gap-2">
          <!-- 榜单排名：仅热门榜传 rankOffset（= (页码-1)*每页条数），序号 = rankOffset + 本页下标 + 1 -->
          <span
            v-if="rankOffset !== null"
            class="lottery-simple-card__rank inline-flex h-5 min-w-5 items-center justify-center rounded-full border px-1 font-semibold text-xs"
            :class="rankClass(rankOf(idx))"
            :title="`第 ${rankOf(idx)} 名`"
          >{{ rankOf(idx) }}</span>
          <span class="inline-flex items-center gap-1 bg-fill-lighter px-2 py-0.5 border border-border-light rounded-full font-medium text-text-secondary text-xs">
            <BiliStatusIcon :icon="item.normalized.statusType ?? 'info'" :popover_text="item.normalized.statusText" />
            {{ item.normalized.displayType }}
          </span>
          <span
            class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium text-xs border"
            :class="item.participated
              ? 'bg-success-light-9 border-success text-success'
              : 'bg-fill-lighter border-border-light text-text-secondary'"
          >
            <span
              class="inline-block h-1.5 w-1.5 rounded-full"
              :class="item.participated ? 'bg-success' : 'bg-text-placeholder'"
            ></span>
            {{ item.participated ? '已参加' : '未参加' }}
          </span>
          <span
            v-if="recentViewersOf(item) > 0"
            class="inline-flex items-center bg-primary-light-9 px-2 py-0.5 border border-primary-light-7 rounded-full font-medium text-primary text-xs"
          >
            {{ recentViewersOf(item) }} 人浏览
          </span>
          <span
            v-if="showParticipants && participantsOf(item) !== null"
            class="inline-flex items-center bg-warning-light-9 px-2 py-0.5 border border-warning-light-7 rounded-full font-medium text-warning text-xs"
          >
            {{ participantsOf(item) }} 人参与
          </span>
          <span
            v-if="item.normalized.extraInfo?.is_grand_prize"
            class="ml-auto inline-flex items-center bg-amber-50 px-2 py-0.5 border border-amber-400 rounded-full font-medium text-amber-700 text-xs"
          >
            大奖
          </span>
        </div>

        <!-- ID + 开奖倒计时同一行（倒计时靠右；挂载后才渲染具体值，避免 SSR 首帧与客户端差几秒导致水合不一致） -->
        <div
          v-if="item.normalized.id || (countdownReady && item.normalized.endTime)"
          class="lottery-simple-list__id-row mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-placeholder"
        >
          <span v-if="item.normalized.id" class="lottery-simple-list__id">ID: {{ item.normalized.id }}</span>
          <span
            v-if="countdownReady && item.normalized.endTime"
            class="lottery-simple-list__countdown ml-auto flex items-center gap-1 font-medium"
            :class="countdownClass(item.normalized.endTime)"
          >
            <el-icon><Timer /></el-icon>
            {{ countdownText(item.normalized.endTime) }}
          </span>
        </div>

        <!-- 抽奖名称 -->
        <p
          class="line-clamp-2 font-medium text-text-primary text-sm leading-relaxed wrap-break-word"
          :title="item.normalized.title"
        >
          {{ item.normalized.title }}
        </p>

        <!-- 跳转连接（点击链接不触发卡片弹窗） -->
        <div class="mt-3 flex flex-wrap items-center gap-3" @click.stop>
          <!-- 预约抽奖没有「源动态」语义，入口改为发起者空间；其余类型保持源动态 -->
          <el-link
            v-if="item.normalized.type === 'RESERVATION' && initiatorSpaceUrl(item.normalized)"
            type="primary"
            :href="initiatorSpaceUrl(item.normalized)"
            target="_blank"
            :rel="LINK_REL"
            :referrerpolicy="LINK_REFERRER_POLICY"
            underline="never"
            icon="user"
            class="lottery-simple-card__initiator-link text-xs!"
            @click="handleLinkClick(item.normalized)"
          >
            查看发起者
          </el-link>
          <el-link
            v-else-if="item.normalized.sourceLink"
            type="primary"
            :href="item.normalized.sourceLink"
            target="_blank"
            :rel="LINK_REL"
            :referrerpolicy="LINK_REFERRER_POLICY"
            underline="never"
            icon="link"
            class="text-xs!"
            @click="handleLinkClick(item.normalized, true)"
          >
            查看源动态
          </el-link>
          <el-link
            v-if="item.normalized.resultLink"
            type="primary"
            :href="item.normalized.resultLink"
            target="_blank"
            :rel="LINK_REL"
            :referrerpolicy="LINK_REFERRER_POLICY"
            underline="never"
            icon="link"
            class="text-xs!"
            @click="handleLinkClick(item.normalized, true)"
          >
            抽奖详情
          </el-link>
          <!-- 点赞 / 收藏 / 转发到动态 → 三个点下拉框（hover/click/右键） -->
          <el-dropdown
            class="lottery-simple-card__more-actions ml-auto"
            :trigger="['click', 'hover', 'contextmenu']"
            placement="bottom-end"
          >
            <span class="lottery-simple-card__more-trigger inline-flex items-center justify-center w-7 h-7 rounded-full cursor-pointer text-text-primary hover:opacity-80 transition-opacity">
              <component :is="MoreIcon" class="w-4 h-4" />
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="handleLike(item)">
                  <span class="inline-flex items-center gap-1">
                    点赞
                    <span :class="statusOf(item).isLike ? 'text-danger font-semibold' : ''">{{ statusOf(item).likeCount ?? 0 }}</span>
                  </span>
                </el-dropdown-item>
                <el-dropdown-item @click="handleFavorite(item)">
                  <span class="inline-flex items-center gap-1">
                    收藏
                    <span :class="statusOf(item).isFavorite ? 'text-warning font-semibold' : ''">{{ statusOf(item).favoriteCount ?? 0 }}</span>
                  </span>
                </el-dropdown-item>
                <el-dropdown-item :disabled="interactLoading" @click="handleForward(item)">
                  转发到动态
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </div>

      <!-- 占位卡：不足一页时补空槽（不可见、不可点），保持整页高度，翻到末页容器不会变矮 -->
      <div
        v-for="i in placeholderCount"
        :key="`placeholder-${i}`"
        class="lottery-simple-card__placeholder min-h-[110px] rounded-lg border border-border-light bg-bg-page p-3 invisible"
        aria-hidden="true"
      ></div>
    </div>

    <el-dialog
      v-model="detailVisible"
      align-center
      width="680px"
      class="lottery-detail-dialog"
      :title="selectedNormalized?.title"
      append-to="#app-modal-root"
      :lock-scroll="false"
    >
      <BiliLotteryCard v-if="selectedRaw" :lottery-data="selectedRaw" />
    </el-dialog>

    <!-- 转发抽奖到动态：复用统一动态编辑器（attach 资源模式） -->
    <MomentPublishForm
      v-model:visible="forwardVisible"
      :attach-resource="{
        bizType: forwardingItem ? itemBizType(forwardingItem) : InteractionBizTypeEnum.LOTTERY,
        bizId: forwardingItem ? itemBizId(forwardingItem) : '',
        name: forwardingItem?.normalized.title || undefined,
      }"
    />

    <!-- 收藏到收藏夹：选择/新建收藏夹 -->
    <MomentFavoriteDialog
      v-model="favDialogVisible"
      :dyn-id="favItem ? itemBizId(favItem) : ''"
      :biz-type="favItem ? itemBizType(favItem) : InteractionBizTypeEnum.LOTTERY"
      :biz-id="favItem ? itemBizId(favItem) : ''"
      @changed="handleFavChanged"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, reactive, watch } from 'vue'
import { Timer } from '@element-plus/icons-vue'
import BiliLotteryCard from '@/components/lottery_data/bili_data/BiliLotteryCard.vue'
import { LINK_REL, LINK_REFERRER_POLICY } from '@/utils/PageOpen/linkPolicy'
import BiliStatusIcon from '@/components/CommonCompo/Bili-Status-Compo/BiliStatusIcon.vue'
import { normalizeLotteryData } from '@/utils/lotteryNormalization.ts'
import { getBiliUserSpaceUrl } from '@/utils/PageOpen/BiliJump.ts'
import { handleLotteryLinkClick, isLotteryParticipated } from '@/utils/lotteryParticipation'
import MoreIcon from '@/assets/svgs/more.svg?component'
import MomentPublishForm from '@/components/moment/MomentPublishForm.vue'
import MomentFavoriteDialog from '@/components/moment/MomentFavoriteDialog.vue'
import { isNumericBizId, InteractionBizTypeEnum, thumbMoment } from '@/api/notify/moment-api'
import type { InteractionStatusItem } from '@/api/notify/moment-api'
import { interactionBizTypeOf } from '@/stores/lottery_detail.ts'
import {
  fetchInteractionStatusMap,
  interactionStatusKey,
  reportInteractionView,
} from '@/utils/lotteryInteractionStatus'

interface SimpleListItem {
  raw: any
  normalized: ReturnType<typeof normalizeLotteryData>
  participated: boolean
}

const props = withDefaults(
  defineProps<{
    data?: any[]
    /**
     * 父级一次性批量拉取的互动态（key=`${bizType}:${bizId}`）。
     *
     * `undefined`=本组件自行批量拉取（默认）；传对象（含空对象）=由父级统一管理，
     * 本组件不再发请求——首页轮播是「每页一个实例」，各自请求会退化成一串「单个查询」。
     */
    initialStatus?: Record<string, InteractionStatusItem> | null
    /** 近 N 天去重浏览人数（key=bizId）；仅热门榜传入，其它列表不展示 */
    recentViewerMap?: Record<string, number> | null
    /** 是否展示抓取时参与人数（热门榜 B站口径） */
    showParticipants?: boolean
    /**
     * 排名偏移（= `(页码 - 1) * 每页条数`）：`null` 不展示排名（默认，普通列表）；
     * 热门榜传数值后，卡片序号 = `rankOffset + 本页下标 + 1`。
     */
    rankOffset?: number | null
    /**
     * 占位卡数量：不足一页时补空槽（不可见、不可点），配合网格
     * `grid-auto-rows:1fr` 把列表高度固定为整页，翻到末页时容器不会变矮。
     * 默认 0 = 不占位（普通列表行为不变）。
     */
    placeholderCount?: number
  }>(),
  {
    data: () => [],
    recentViewerMap: null,
    showParticipants: false,
    rankOffset: null,
    placeholderCount: 0,
  }
)

/** 卡片排名（1 起）：榜单接口按排名升序返回当前页，因此页码偏移 + 本页下标即名次 */
function rankOf(index: number): number {
  return (props.rankOffset ?? 0) + index + 1
}

/** 前三名高亮，其余用普通灰色徽标（只影响配色，不改变数值） */
function rankClass(rank: number): string {
  return rank <= 3
    ? 'border-warning-light-7 bg-warning-light-9 text-warning'
    : 'border-border-light bg-fill-lighter text-text-secondary'
}

const parsedData = computed<SimpleListItem[]>(() =>
  props.data.map((el) => {
    // 透传完整对象：extra_info 等附加信息在响应顶层，normalizeLotteryData 内部会自行处理 raw 解包
    const raw = el
    const normalized = normalizeLotteryData(raw)
    return { raw, normalized, participated: isLotteryParticipated(String(normalized.id)) }
  })
)

const getKey = (item: SimpleListItem, idx: number): string =>
  `${item.normalized.id ?? 'noid'}-${idx}`

// ============ 开奖倒计时 ============
// 每秒推进的“当前时间”（秒级）；挂载后才渲染具体倒计时值，
// 避免 SSR 首帧与客户端 hydration 相差几秒导致文本不一致。
const nowSec = ref(Math.floor(Date.now() / 1000))
const countdownReady = ref(false)
let countdownTimer: number | undefined

/** 距开奖文本：x天x小时 / x小时x分 / x分钟；已过开奖时间显示「已开奖」 */
function countdownText(endTime: number): string {
  const diff = endTime - nowSec.value
  if (diff <= 0) return '已开奖'
  const days = Math.floor(diff / 86400)
  const hours = Math.floor((diff % 86400) / 3600)
  const minutes = Math.floor((diff % 3600) / 60)
  if (days > 0) return `距开奖 ${days}天${hours}小时`
  if (hours > 0) return `距开奖 ${hours}小时${minutes}分`
  return `距开奖 ${minutes}分钟`
}

/** 倒计时配色：1 小时内红色告急、当天内橙色提醒、更久常规色、已开奖灰色 */
function countdownClass(endTime: number): string {
  const diff = endTime - nowSec.value
  if (diff <= 0) return 'text-text-placeholder'
  if (diff < 3600) return 'text-danger'
  if (diff < 86400) return 'text-warning'
  return 'text-text-secondary'
}

onMounted(() => {
  countdownReady.value = true
  countdownTimer = window.setInterval(() => {
    nowSec.value = Math.floor(Date.now() / 1000)
  }, 1000)
})

onUnmounted(() => {
  if (countdownTimer) clearInterval(countdownTimer)
})

const detailVisible = ref(false)
const selectedRaw = ref<any>(null)
const selectedNormalized = computed(() =>
  selectedRaw.value ? normalizeLotteryData(selectedRaw.value) : null
)

const openDetail = (item: SimpleListItem) => {
  selectedRaw.value = item.raw
  detailVisible.value = true
}

const handleLinkClick = (
  normalized: SimpleListItem['normalized'],
  countView = false
) => {
  if (countView) {
    reportInteractionView(
      interactionBizTypeOf(normalized.type),
      String(normalized.id ?? '')
    )
  }
  handleLotteryLinkClick(String(normalized.id))
}

/** 发起者空间链接（预约抽奖入口）：无 uid 时返回空串，由模板 v-if 过滤不渲染 */
function initiatorSpaceUrl(normalized: SimpleListItem['normalized']): string {
  const uid = normalized.senderInfo?.uid
  return uid ? getBiliUserSpaceUrl(String(uid)) : ''
}

// ============ 点赞 / 收藏 / 转发到动态（2.20.0，批量拉取互动状态）============
// 互动定位按行类型分流：第三方抽奖动态走 others_lot_dyn（bizId=dynId），
// 其余抽奖卡片走 lottery（bizId=lottery_id）；状态 key 含 bizType 避免互相覆盖。
const statusMap = reactive<Record<string, InteractionStatusItem>>({})
const interactLoading = ref(false)

/** 父级是否接管了互动态拉取（对应 `initialStatus` 的 undefined 语义） */
const statusManagedByParent = computed(() => props.initialStatus !== undefined)

const itemBizType = (item: SimpleListItem) => interactionBizTypeOf(item.normalized.type)
const itemBizId = (item: SimpleListItem) => String(item.normalized.id ?? '')
const statusKey = interactionStatusKey

/** 近 N 天去重浏览人数：仅热门榜透传 map，其它列表返回 0 不渲染 */
const recentViewersOf = (item: SimpleListItem): number => {
  const id = itemBizId(item)
  const count = id ? props.recentViewerMap?.[id] : undefined
  return typeof count === 'number' ? count : 0
}

/** 抓取时参与人数（B站口径）；无数据返回 null 不渲染 */
const participantsOf = (item: SimpleListItem): number | null => {
  const count = item.normalized.participants
  return typeof count === 'number' ? count : null
}

/** 父级一次批量拉取的结果注入（轮播多页共用同一份，各实例不再各自请求） */
watch(
  () => props.initialStatus,
  (injected) => {
    if (injected) Object.assign(statusMap, injected)
  },
  { immediate: true }
)

async function loadAllStatus() {
  // 父级接管时本组件不发请求：首页轮播每页一个实例，各自请求会退化成一串「单查询」
  if (statusManagedByParent.value) return
  const targets = parsedData.value
    .map((i) => ({ bizType: itemBizType(i), bizId: itemBizId(i) }))
    // 非数字 ID（旧数据兜底 / 未知类型）进批量接口会被后端整批 400，必须过滤
    .filter((t) => isNumericBizId(t.bizId))
  if (!targets.length) return
  const seq = ++loadSeq
  // 分组 + 按后端 50 上限分片统一在工具里处理（超出会被后端静默截断）
  const fetched = await fetchInteractionStatusMap(targets)
  if (seq !== loadSeq) return // 过期响应（期间又切页）丢弃
  Object.assign(statusMap, fetched)
}
// 切页（分页/翻页 data 变化）时重新拉取本页互动状态；内容不变去重跳过、空页清空
let lastLoadedKey = ''
let loadSeq = 0
watch(
  computed(() => {
    const keys = parsedData.value
      .map((i) => statusKey(itemBizType(i), itemBizId(i)))
      .filter((k) => !k.endsWith(':'))
    return keys.slice().sort().join(',')
  }),
  async (key) => {
    if (!key) {
      lastLoadedKey = ''
      for (const k of Object.keys(statusMap)) delete statusMap[k]
      return
    }
    if (key === lastLoadedKey) return
    lastLoadedKey = key
    await loadAllStatus()
  },
  { immediate: true }
)

function statusOf(item: SimpleListItem): InteractionStatusItem {
  const bizType = itemBizType(item)
  const bizId = itemBizId(item)
  return statusMap[statusKey(bizType, bizId)] ?? { bizId, bizType }
}

async function handleLike(item: SimpleListItem) {
  if (interactLoading.value) return
  interactLoading.value = true
  const bizType = itemBizType(item)
  const id = itemBizId(item)
  const st = statusOf(item)
  const next = !Boolean(st.isLike)
  const res = await thumbMoment(id, next ? 1 : 2, { bizType, bizId: id })
  interactLoading.value = false
  if (res) {
    statusMap[statusKey(bizType, id)] = {
      ...st,
      isLike: next,
      likeCount: Math.max(0, Number(st.likeCount ?? 0) + (next ? 1 : -1))
    }
  }
}

/** 收藏到收藏夹：弹出收藏夹选择弹窗（多夹），选择/新建收藏夹后收藏 */
const favDialogVisible = ref(false)
const favItem = ref<SimpleListItem | null>(null)
function handleFavorite(item: SimpleListItem) {
  favItem.value = item
  favDialogVisible.value = true
}

/** 收藏夹变更后重新拉取最新互动状态（父级接管时只回查被操作的那一条） */
async function handleFavChanged() {
  if (!statusManagedByParent.value) {
    await loadAllStatus()
    return
  }
  const item = favItem.value
  if (!item) return
  const fetched = await fetchInteractionStatusMap([
    { bizType: itemBizType(item), bizId: itemBizId(item) },
  ])
  Object.assign(statusMap, fetched)
}

// 转发到动态：弹窗由 MomentPublishForm（attach 资源模式）处理
const forwardVisible = ref(false)
const forwardingItem = ref<SimpleListItem | null>(null)
function handleForward(item: SimpleListItem) {
  forwardingItem.value = item
  forwardVisible.value = true
}
</script>
