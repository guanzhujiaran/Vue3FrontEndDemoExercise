<script setup lang="ts">
/**
 * 中奖查询页：按 B 站 UID + 抽奖类型/奖项/时间范围分页查询公开中奖记录。
 * 查询条件写入 URL query，便于分享；页面本身 noindex（见 src/config/seo.ts）。
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BiliPageHeader from '@/components/CommonCompo/Bili-Container-Compo/BiliPageHeader.vue'
import BiliEmpty from '@/components/CommonCompo/Bili-Feedback-Compo/BiliEmpty.vue'
import BiliError from '@/components/CommonCompo/Bili-Feedback-Compo/BiliError.vue'
import BiliPagination from '@/components/CommonCompo/BiliPagination.vue'
import lotteryDataStatisticApi from '@/api/lottery_data/bili/lottery_data_statistic_api.ts'
import biliMessage from '@/utils/message'
import {
  LotteryRankDateType,
  LotteryRankLotType,
  LotteryRankType,
  type LotteryResultResp
} from '@/models/api/lottery/lotdata.ts'
import type { PrizeResult } from '@/models/api/lottery/lottery_prize_result.ts'
import { parseWinnerPrize, type ParsedWinnerPrize } from '@/composables/useLotteryPrizeResult.ts'
import { LINK_REL, LINK_REFERRER_POLICY } from '@/utils/PageOpen/linkPolicy'

const route = useRoute()
const router = useRouter()

const LOT_TYPE_OPTIONS = [
  { value: LotteryRankLotType.total, label: '全部抽奖' },
  { value: LotteryRankLotType.official, label: '官方抽奖' },
  { value: LotteryRankLotType.reserve, label: '预约抽奖' },
  { value: LotteryRankLotType.charge, label: '充电抽奖' }
]
const RANK_TYPE_OPTIONS = [
  { value: LotteryRankType.total, label: '全部奖项' },
  { value: LotteryRankType.first, label: '一等奖' },
  { value: LotteryRankType.second, label: '二等奖' },
  { value: LotteryRankType.third, label: '三等奖' }
]
const DATE_OPTIONS = [
  { value: LotteryRankDateType.total, label: '全部时间' },
  { value: LotteryRankDateType.month, label: '当月' },
  { value: LotteryRankDateType.pre_month, label: '上月' },
  { value: LotteryRankDateType.year, label: '今年' },
  { value: LotteryRankDateType.pre_year, label: '去年' }
]

/** UID 全程字符串：禁止 Number 转换，避免 64 位精度丢失 */
const uid = ref(String(route.query.uid ?? ''))
const lotType = ref<LotteryRankLotType>(normalizeEnum(route.query.lot_type, LOT_TYPE_OPTIONS, LotteryRankLotType.total))
const rankType = ref<LotteryRankType>(normalizeEnum(route.query.rank_type, RANK_TYPE_OPTIONS, LotteryRankType.total))
const date = ref<LotteryRankDateType>(normalizeEnum(route.query.date, DATE_OPTIONS, LotteryRankDateType.total))
const limit = ref(clampLimit(route.query.limit))
const currentPage = ref(clampPage(route.query.page))

const result = ref<LotteryResultResp | null>(null)
const loading = ref(false)
const error = ref(false)
const uidError = ref('')

function normalizeEnum<T extends string>(
  raw: unknown,
  options: readonly { value: T }[],
  fallback: T
): T {
  const value = Array.isArray(raw) ? raw[0] : raw
  return options.some((item) => item.value === value) ? (value as T) : fallback
}
function clampLimit(raw: unknown): number {
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(value) && value >= 10 && value <= 50 ? Math.floor(value) : 10
}
function clampPage(raw: unknown): number {
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1
}

/** 前端只做 digits 校验，长度上限 20（B 站 UID 远小于此） */
function validateUid(): boolean {
  const value = uid.value.trim()
  if (!/^\d{1,20}$/.test(value)) {
    uidError.value = '请输入 1~20 位纯数字 B 站 UID'
    return false
  }
  uidError.value = ''
  return true
}

const offset = computed(() => (currentPage.value - 1) * limit.value)

const rows = computed<ParsedWinnerPrize[]>(() => {
  const prizes = result.value?.prize_result ?? []
  return prizes.map((prize: PrizeResult) => parseWinnerPrize(prize, uid.value.trim()))
})
const total = computed(() => Number(result.value?.total ?? 0))

async function load() {
  if (!validateUid()) return
  loading.value = true
  error.value = false
  try {
    const res = await lotteryDataStatisticApi.handle_lottery_result({
      uid: uid.value.trim(),
      date: date.value,
      lot_type: lotType.value,
      rank_type: rankType.value,
      offset: offset.value,
      limit: limit.value
    })
    // 业务封装层历史返回两种形状（StandardResponse 与已解包的 data），两种都兼容
    const response = res as unknown as {
      code?: number
      msg?: string
      data?: LotteryResultResp
      prize_result?: PrizeResult[]
      total?: number
    }
    const failed = response?.code != null && response.code !== 0
    const payload =
      response?.data && 'prize_result' in response.data
        ? response.data
        : response?.prize_result
          ? (response as unknown as LotteryResultResp)
          : null
    if (failed || !payload) {
      biliMessage.error(response?.msg || '中奖查询接口无响应')
      error.value = true
      result.value = null
    } else {
      result.value = payload
    }
  } catch (err) {
    console.error('中奖查询失败:', err)
    error.value = true
    result.value = null
  } finally {
    loading.value = false
  }
}

/** 查询条件同步到 URL，深链刷新可还原 */
function syncQuery() {
  void router.replace({
    query: {
      uid: uid.value.trim(),
      lot_type: lotType.value,
      rank_type: rankType.value,
      date: date.value,
      page: String(currentPage.value),
      limit: String(limit.value)
    }
  })
}

function handleSearch() {
  currentPage.value = 1
  syncQuery()
  void load()
}
function handlePageChange(page: number) {
  currentPage.value = page
  syncQuery()
  void load()
}
function goDetail(item: ParsedWinnerPrize) {
  if (item.detailUrl) void router.push(item.detailUrl)
}

// 深链刷新时按 URL 直接查询一次
watch([lotType, rankType, date, limit], () => {
  currentPage.value = 1
  syncQuery()
  void load()
})
if (uid.value.trim()) void load()
</script>

<template>
  <FlexContainer class="winner-query-view bg-bg p-4">
    <BiliPageHeader
      title="中奖查询"
      description="按 B 站 UID 查询已收录抽奖中的公开中奖记录"
    />

    <el-form class="winner-query-view__filters mb-4 flex flex-wrap items-end gap-3" @submit.prevent="handleSearch">
      <el-form-item class="winner-query-view__uid" label="B 站 UID">
        <el-input
          v-model="uid"
          class="winner-query-view__uid-input"
          placeholder="请输入纯数字 UID"
          clearable
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="抽奖类型">
        <el-select v-model="lotType" class="winner-query-view__select">
          <el-option v-for="item in LOT_TYPE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="奖项">
        <el-select v-model="rankType" class="winner-query-view__select">
          <el-option v-for="item in RANK_TYPE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="时间">
        <el-select v-model="date" class="winner-query-view__select">
          <el-option v-for="item in DATE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" native-type="submit" :loading="loading">查询</el-button>
      </el-form-item>
    </el-form>
    <p v-if="uidError" class="winner-query-view__uid-error text-danger mb-4">{{ uidError }}</p>

    <div v-loading="loading" class="winner-query-view__result">
      <BiliError v-if="error" txt="中奖记录加载失败，请稍后重试" @click-retry="load" />
      <BiliEmpty v-else-if="!result" txt="输入 UID 开始查询中奖记录" />
      <BiliEmpty v-else-if="rows.length === 0" txt="该 UID 在所选条件下暂无中奖记录" />
      <template v-else>
        <el-table :data="rows" class="winner-query-view__table" row-key="raw.lottery_id" border stripe>
          <el-table-column label="奖项等级" width="120">
            <template #default="{ row }">
              <span class="winner-query-view__level">{{ row.levelLabel }}</span>
            </template>
          </el-table-column>
          <el-table-column label="奖品名" min-width="180">
            <template #default="{ row }">
              <span class="winner-query-view__prize">{{ row.prizeName }}</span>
            </template>
          </el-table-column>
          <el-table-column label="抽奖标题 / UP 主" min-width="220">
            <template #default="{ row }">
              <span class="winner-query-view__lottery">{{ row.lotteryType }} · {{ row.prizeName }}</span>
              <span class="winner-query-view__up text-text-secondary">UP 主 UID：{{ row.raw.sender_uid }}</span>
            </template>
          </el-table-column>
          <el-table-column label="开奖时间" width="180">
            <template #default="{ row }">{{ row.lotteryTimeText }}</template>
          </el-table-column>
          <el-table-column label="操作" width="220" fixed="right">
            <template #default="{ row }">
              <el-button v-if="row.detailUrl" link type="primary" @click="goDetail(row)">查看详情</el-button>
              <el-link
                v-if="row.biliUrl"
                :href="row.biliUrl"
                target="_blank"
                :rel="LINK_REL"
                :referrerpolicy="LINK_REFERRER_POLICY"
              >
                B 站原页
              </el-link>
            </template>
          </el-table-column>
        </el-table>
        <BiliPagination
          v-if="total > 0"
          class="winner-query-view__pagination mt-4"
          background
          layout="prev, pager, next, total"
          :total="total"
          :page-size="limit"
          v-model:current-page="currentPage"
          @current-change="handlePageChange"
        />
      </template>
    </div>
  </FlexContainer>
</template>
