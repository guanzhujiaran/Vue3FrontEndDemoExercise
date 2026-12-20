<template>
  <!-- 单一根节点，保证 App.vue 下发的 main-inner 等 class 在 SSR / 客户端一致 -->
  <div class="lottery-view flex min-h-0 flex-1 flex-col">
    <!-- 列表页：复用通用侧边导航布局（与 /app/moment 一致） -->
    <BiliSideNavLayout
      v-if="!isDetailRoute"
      :nav-groups="navGroups"
      :active-name="activeNavName"
      class="lottery-side-nav-layout"
    >
      <template #header-extra>
        <el-button
          v-if="isReportDetail"
          class="lottery-side-nav-layout__back"
          text
          @click="backToReportList"
        >
          返回数据报告
        </el-button>
        <el-text
          v-else-if="pageDescription"
          class="lottery-side-nav-layout__desc hidden text-sm text-text-secondary lg:block"
        >
          {{ pageDescription }}
        </el-text>
      </template>
      <router-view v-slot="{ Component }">
        <keep-alive>
          <component :is="Component" :key="route.name" />
        </keep-alive>
      </router-view>
    </BiliSideNavLayout>

    <!-- 详情页：保持原布局，避免侧边栏内部滚动破坏报告详情的一屏一板块锚点 -->
    <FlexContainer v-else class="lottery-detail-layout">
      <el-page-header
        class="lot-data-header mb-5"
        :title="t('common.back')"
        :content="t('lottery.biliLotteryData')"
        @back="() => router.back()"
      />
      <div class="flex flex-1">
        <router-view v-slot="{ Component }">
          <keep-alive>
            <component :is="Component" :key="route.name" />
          </keep-alive>
        </router-view>
      </div>
    </FlexContainer>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  ChatDotRound,
  CreditCard,
  DataAnalysis,
  HomeFilled,
  Lightning,
  Monitor,
  Promotion,
  Share,
  Trophy,
  VideoCamera
} from '@element-plus/icons-vue'
import router from '@/router'
import { RouteName } from '@/models/router'
import type { BiliSideNavGroup } from '@/components/CommonCompo/Bili-Container-Compo/BiliSideNavLayout.vue'
import BiliSideNavLayout from '@/components/CommonCompo/Bili-Container-Compo/BiliSideNavLayout.vue'

defineOptions({ name: 'LotteryView' })

const { t } = useI18n()
const use_router = useRouter()
const route = useRoute()

/** 详情页不套侧边导航：这两个详情页依赖全局滚动容器与自身的滚动区 */
const DETAIL_ROUTE_NAMES = new Set<string>([
  RouteName.LOTTERY_CARD_DETAIL,
  RouteName.OTHERS_LOT_DYN_DETAIL
])
const isDetailRoute = computed(() =>
  DETAIL_ROUTE_NAMES.has(String(route.name ?? ''))
)

/** 详情页高亮其所属列表页（报告详情 → 数据报告），避免进入详情后菜单丢失选中态 */
const activeNavName = computed(() =>
  route.name === RouteName.DATA_REPORT_DETAIL ? String(RouteName.DATA_REPORT_LIST) : ''
)

/** 报告详情在布局头部提供返回入口（页面本身是一屏一板块，按钮不随内容滚走） */
const isReportDetail = computed(() => route.name === RouteName.DATA_REPORT_DETAIL)

function backToReportList() {
  void use_router.push({ name: RouteName.DATA_REPORT_LIST })
}

/** 侧边导航分组：name 必须是已注册路由 name，由布局负责跳转与高亮 */
const navGroups = computed<BiliSideNavGroup[]>(() => [
  {
    title: '抽奖数据',
    shortTitle: '数据',
    items: [
      { name: RouteName.LOTTERY_HOME, title: '抽奖首页', icon: HomeFilled },
      { name: RouteName.OFFICIAL_LOTTERY, title: '官方抽奖', icon: Promotion },
      { name: RouteName.RESERVE_LOTTERY, title: '预约抽奖', icon: Lightning },
      { name: RouteName.CHARGE_LOTTERY, title: '充电抽奖', icon: CreditCard },
      { name: RouteName.TOPIC_LOTTERY, title: '话题抽奖', icon: ChatDotRound },
      { name: RouteName.LIVE_LOTTERY, title: '直播抽奖', icon: VideoCamera },
      { name: RouteName.OTHERS_LOT_DYN_LIST, title: '第三方动态', icon: Share }
    ]
  },
  {
    title: '榜单与报告',
    shortTitle: '榜单',
    items: [
      { name: RouteName.BILI_ATARI_RANKING, title: '中奖名人堂', icon: Trophy },
      { name: RouteName.LOTTERY_WINNER_QUERY, title: '中奖查询', icon: Trophy },
      { name: RouteName.DATA_REPORT_LIST, title: '数据报告', icon: DataAnalysis }
    ]
  },
  {
    title: '系统',
    shortTitle: '系统',
    items: [{ name: RouteName.SCRAPY_STAT, title: '爬虫状态', icon: Monitor }]
  }
])

const pageDescription = computed(() => String(route.meta?.description ?? ''))
</script>
