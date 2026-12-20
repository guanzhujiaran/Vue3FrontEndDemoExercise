<template>
  <BiliBaseRanking
    :page_size="10"
    score_prefix="中奖"
    score_suffix="次"
    :load_func="load_func"
    ssr_key="lot:atari-ranking:firstPage"
    :ranking_partitions="ranking_partitions"
    v-model:is-error="isError"
    v-model:sync-ts="syncTs"
  >
    <template #DetailDrawer="{ ActivedUserLotteryResult, activedParams }">
      <div class="lottery-result-drawer">
        <el-drawer
          v-model="ActivedUserLotteryResult.isOpenDrawer"
          size="81.0%"
          direction="btt"
          class="border border-border-light shadow-xl"
          :before="true"
          :after="true"
          :with-animation="true"
        >
          <template #header>
            <div class="user-title flex items-center gap-4 p-4 rounded-lg bg-bg/50 backdrop-blur-sm border border-border-light/30">
              <UserAvatarBox
                :size="'large'"
                :src="ActivedUserLotteryResult.user_info.face"
                @click="gotoBiliUserSpace(ActivedUserLotteryResult.user_info.uid)"
                class="cursor-pointer hover:scale-105 transition-transform duration-200"
              ></UserAvatarBox>
              <div class="user-info flex flex-1 flex-col">
                <p class="text-xl font-bold text-white mb-1">{{ ActivedUserLotteryResult.user_info.name }}</p>
                <p class="text-text-secondary">UID: {{ ActivedUserLotteryResult.user_info.uid }}</p>
              </div>
              <el-button
                class="winner-query-entry"
                type="primary"
                @click="goWinnerQuery(ActivedUserLotteryResult.user_info.uid, activedParams)"
              >
                中奖查询
              </el-button>
            </div>
          </template>
          <template #default>
            <BiliAtariResultSlot
              v-if="ActivedUserLotteryResult.isOpenDrawer"
              :limit="10"
              :rank_type="activedParams['rank_type'] as LotteryRankType"
              :lot_type="activedParams['lot_type'] as LotteryRankLotType"
              :date="activedParams['date'] as LotteryRankDateType"
              :uid="ActivedUserLotteryResult.user_info.uid"
              v-model:is-loading="isLoadingLotteryResult"
            ></BiliAtariResultSlot>
          </template>
        </el-drawer>
      </div>
    </template>
  </BiliBaseRanking>
</template>

<script setup lang="ts">
import lotteryDataStatisticApi from '@/api/lottery_data/bili/lottery_data_statistic_api.ts'
import {
  LotteryRankDateType,
  LotteryRankLotType,
  LotteryRankType,
  type RankingPartition
} from '@/models/api/lottery/lotdata.ts'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { RouteName } from '@/models/router/index.ts'
import biliMessage from '@/utils/message'
import type { BaseRankItem } from '@/models/compo/ranking/Ranking.ts'
import BiliBaseRanking from '@/components/CommonCompo/Bili-Ranking-Compo/BiliBaseRanking.vue'
import UserAvatarBox from '@/components/CommonCompo/Bili-User-Compo/UserAvatarBox.vue'
import { gotoBiliUserSpace } from '@/utils/PageOpen/BiliJump.ts'
import BiliAtariResultSlot from '@/components/lottery_data/BiliAtariResultSlot.vue'

const isLoadingLotteryResult = ref(false)
const router = useRouter()

/** 从名人堂弹窗直达中奖查询页，保留当前筛选条件 */
function goWinnerQuery(uid: number | string, params: Record<string, unknown>) {
  void router.push({
    name: RouteName.LOTTERY_WINNER_QUERY,
    query: {
      uid: String(uid),
      lot_type: String(params['lot_type'] ?? LotteryRankLotType.total),
      rank_type: String(params['rank_type'] ?? LotteryRankType.total),
      date: String(params['date'] ?? LotteryRankDateType.total)
    }
  })
}
const ranking_partitions = ref<RankingPartition[]>([
  {
    partitionName: '抽奖类型',
    partitionValue: 'lot_type',
    params: [
      {
        displayName: '官抽',
        paramValue: LotteryRankLotType.official
      },
      {
        displayName: '充电',
        paramValue: LotteryRankLotType.charge
      },
      {
        displayName: '预约',
        paramValue: LotteryRankLotType.reserve
      },
      {
        displayName: '全部抽奖',
        paramValue: LotteryRankLotType.total
      }
    ],
    activeValue: LotteryRankLotType.total
  },
  {
    partitionName: '奖品类别',
    partitionValue: 'rank_type',
    params: [
      {
        paramValue: LotteryRankType.first,
        displayName: '一等奖'
      },
      {
        paramValue: LotteryRankType.second,
        displayName: '二等奖'
      },
      {
        paramValue: LotteryRankType.third,
        displayName: '三等奖'
      },
      {
        paramValue: LotteryRankType.total,
        displayName: '全部等级'
      }
    ],
    activeValue: LotteryRankType.total
  },
  {
    partitionName: '开奖时间',
    partitionValue: 'date',
    params: [
      {
        paramValue: LotteryRankDateType.month,
        displayName: '当月'
      },
      {
        paramValue: LotteryRankDateType.pre_month,
        displayName: '上月'
      },
      {
        paramValue: LotteryRankDateType.year,
        displayName: '今年'
      },
      {
        paramValue: LotteryRankDateType.pre_year,
        displayName: '去年'
      },
      {
        paramValue: LotteryRankDateType.total,
        displayName: '全部时间'
      }
    ],
    activeValue: LotteryRankDateType.total
  }
])
const isError = ref(false)
const syncTs = ref(0)
const load_func = async (
  cur_offset: number,
  page_size: number,
  filter_params: Record<string, string>
): Promise<BaseRankItem[]> => {
  isError.value = false
  try {
    const resp = await lotteryDataStatisticApi.handle_lottery_rank(
      {
        offset: cur_offset,
        limit: page_size
      },
      filter_params['date'] as LotteryRankDateType,
      filter_params['lot_type'] as LotteryRankLotType,
      filter_params['rank_type'] as LotteryRankType
    )

    if (resp.code) {
      biliMessage.error(resp.msg)
      isError.value = true
      return []
    }

    // 该接口直接返回 LotteryRankResp（含 sync_ts、winners），无 {code,msg,data} 外层包裹。
    // 兼容两种结构：优先取 resp.data，否则取 resp 本身。
    const payload = (resp as any).data ?? resp
    syncTs.value = payload?.sync_ts ?? 0
    return (payload?.winners ?? []).map((el: any) => {
      return {
        score: el.count,
        ...el
      }
    })
  } catch (err) {
    isError.value = true
    return []
  }
}
</script>



