<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { DataAnalysis } from '@element-plus/icons-vue'
import {
  dataReportApi,
  type DataReportItem
} from '@/api/lottery_data/bili/data_report_api'
import { RouteName } from '@/models/router'
import { formatDate } from '@/utils/dateFormat'
import { onSpaLinkClick } from '@/utils/PageOpen/spaLink.ts'

/** 首页只展示最近几期（2 行 × 2 列 / 窄屏 1 列） */
const HOME_REPORT_LIMIT = 4

const reports = ref<DataReportItem[]>([])
const total = ref(0)

/** 周报 / 月报 / 年报统一文案（与数据报告列表页保持一致） */
function periodLabel(item: Pick<DataReportItem, 'periodType' | 'periodStart' | 'periodEnd'>): string {
  if (item.periodType === 'year') {
    return `${new Date(item.periodStart * 1000).getFullYear()} 年`
  }
  if (item.periodType === 'month') {
    const start = new Date(item.periodStart * 1000)
    return `${start.getFullYear()} 年 ${start.getMonth() + 1} 月`
  }
  return `${formatDate(item.periodStart)} ~ ${formatDate(item.periodEnd - 86400)}`
}

function periodTag(item: DataReportItem): string {
  if (item.periodType === 'year') return '年报'
  return item.periodType === 'month' ? '月报' : '周报'
}

function periodTagType(item: DataReportItem): 'primary' | 'success' | 'warning' {
  if (item.periodType === 'year') return 'warning'
  return item.periodType === 'month' ? 'success' : 'primary'
}

function apply(data?: { items?: DataReportItem[]; total?: number } | null) {
  if (!data) return
  reports.value = data.items ?? []
  total.value = data.total ?? 0
}

/**
 * 首屏在 SSR / 预渲染阶段取数：报告标题、摘要与详情链接随静态 HTML 一起下发，
 * 搜索引擎无需执行 JS 就能抓到这块内容（首页本身就是预渲染路由）。
 */
const { data: ssrData } = await useAsyncData('home-latest-data-reports', async () => {
  try {
    const resp = await dataReportApi.list({ pageSize: HOME_REPORT_LIMIT })
    return resp.code === 0 ? resp.data : null
  } catch {
    return null
  }
})
apply(ssrData.value)

/** 预渲染快照会随时间陈旧：挂载后按最新一期再拉一次（失败时保留首屏内容） */
async function refresh() {
  try {
    const resp = await dataReportApi.list({ pageSize: HOME_REPORT_LIMIT })
    if (resp.code === 0) apply(resp.data)
  } catch {
    // 弱依赖板块：失败不影响首页其他模块
  }
}

onMounted(() => {
  void refresh()
})
</script>

<template>
  <section
    class="home-data-reports mx-5 mt-6 rounded-3xl border border-border-lighter bg-bg-secondary px-4 py-10 lg:mx-10 lg:px-8"
  >
    <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <el-text class="home-data-reports__title m-0 flex items-center gap-2 text-2xl font-semibold tracking-tight" tag="h2">
          <el-icon :size="22" class="text-primary"><DataAnalysis /></el-icon>
          抽奖数据报告
          <el-text v-if="total" class="text-sm text-text-secondary" tag="span">({{ total }} 期)</el-text>
        </el-text>
        <el-text class="home-data-reports__desc mt-1 block text-sm text-text-regular" tag="p">
          按周 / 月自动汇总 B 站公开抽奖的收录量、参与人数与中奖情况，最近几期如下。
        </el-text>
      </div>
      <router-link v-slot="{ href, navigate }" custom :to="{ name: RouteName.DATA_REPORT_LIST }">
        <el-button
          class="home-data-reports__all"
          tag="a"
          type="primary"
          plain
          :href="href"
          @click="onSpaLinkClick($event, navigate)"
        >
          查看全部报告
        </el-button>
      </router-link>
    </div>

    <div v-if="reports.length" class="home-data-reports__grid grid grid-cols-1 gap-4 md:grid-cols-2">
      <router-link
        v-for="item in reports"
        :key="item.reportId"
        class="home-data-reports__card group flex flex-col rounded-xl border border-border-light bg-bg p-4 no-underline transition-colors hover:border-primary hover:bg-fill-lighter"
        :to="{ name: RouteName.DATA_REPORT_DETAIL, query: { reportId: String(item.reportId) } }"
      >
        <div class="mb-2 flex items-center justify-between gap-2">
          <el-tag class="home-data-reports__tag" :type="periodTagType(item)" effect="light">
            {{ periodTag(item) }}
          </el-tag>
          <el-text class="home-data-reports__period text-xs text-text-secondary" tag="span">
            {{ periodLabel(item) }}
          </el-text>
        </div>
        <el-text
          class="home-data-reports__card-title m-0 block w-full self-start text-base font-semibold text-text-primary group-hover:text-primary"
          tag="h3"
        >
          {{ item.title }}
        </el-text>
        <el-text class="home-data-reports__summary mt-2 mb-0 line-clamp-2 block w-full self-start text-sm leading-relaxed text-text-regular" tag="p">
          {{ item.summary }}
        </el-text>
        <div class="mt-auto flex items-center justify-between gap-2 pt-3">
          <el-text class="home-data-reports__created text-xs text-text-placeholder" tag="span">
            生成于 {{ formatDate(item.createdAt) }}
          </el-text>
          <el-text class="home-data-reports__more text-xs text-primary" tag="span">查看报告</el-text>
        </div>
      </router-link>
    </div>

    <el-text v-else class="home-data-reports__empty m-0 block text-sm text-text-placeholder" tag="p">
      暂无数据报告，周报在每周一、月报在每月 1 日自动生成。
    </el-text>
  </section>
</template>
