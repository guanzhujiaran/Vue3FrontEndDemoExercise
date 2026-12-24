<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  dataReportApi,
  type DataReportItem,
  type DataReportPeriodType
} from '@/api/lottery_data/bili/data_report_api'
import { RouteName } from '@/models/router'
import { formatDate } from '@/utils/dateFormat'
import ReportGuidePanel from '@/components/editorial/ReportGuidePanel.vue'

const router = useRouter()

const reports = ref<DataReportItem[]>([])
const total = ref(0)
const loading = ref(true)
const failed = ref(false)
const filter = ref<string>('all')

/** 周报 / 月报 / 年报统一文案（列表和详情共用） */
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

async function load(reportType: string = filter.value) {
  loading.value = true
  failed.value = false
  try {
    const resp = await dataReportApi.list({
      pageSize: 20,
      periodType:
        reportType === 'all' ? undefined : (reportType as DataReportPeriodType)
    })
    if (resp.code === 0 && resp.data) {
      reports.value = resp.data.items ?? []
      total.value = resp.data.total ?? 0
    } else if (!reports.value.length) {
      // 已有首屏数据时保留旧列表，避免一次失败把页面清空
      failed.value = true
    }
  } catch {
    if (!reports.value.length) failed.value = true
  } finally {
    loading.value = false
  }
}

/**
 * 首屏在 SSR / 预渲染阶段取数，报告正文随静态 HTML 一起下发；
 * 预渲染快照会随时间陈旧，挂载后按「当前筛选」再拉一次。
 */
const { data: ssrData } = await useAsyncData('data-report-list', async () => {
  try {
    const resp = await dataReportApi.list({ pageSize: 20 })
    return resp.code === 0 ? resp.data : null
  } catch {
    return null
  }
})

if (ssrData.value) {
  reports.value = ssrData.value.items ?? []
  total.value = ssrData.value.total ?? 0
  loading.value = false
}

onMounted(() => {
  void load()
})

watch(filter, () => {
  void load()
})

function goDetail(item: DataReportItem) {
  void router.push({
    name: RouteName.DATA_REPORT_DETAIL,
    query: { reportId: String(item.reportId) }
  })
}

const emptyDescription = computed(() =>
  filter.value === 'week'
    ? '暂无周报，周报在每周一自动生成'
    : filter.value === 'month'
      ? '暂无月报，月报在每月 1 日自动生成'
      : filter.value === 'year'
        ? '暂无年报，年报在每年 1 月 1 日自动生成'
        : '暂无报告，周报在每周一、月报在每月 1 日、年报在每年 1 月 1 日自动生成'
)
</script>

<template>
  <div class="data-report-list-view mx-auto w-full max-w-5xl px-5 pb-16 pt-8 lg:px-8">
    <div class="data-report-list-view__filters mb-6 flex flex-wrap items-center gap-4">
      <el-radio-group v-model="filter" class="data-report-list-view__filter-group">
        <el-radio-button value="all">全部</el-radio-button>
        <el-radio-button value="week">周报</el-radio-button>
        <el-radio-button value="month">月报</el-radio-button>
        <el-radio-button value="year">年报</el-radio-button>
      </el-radio-group>
      <el-text class="data-report-list-view__total text-sm text-text-secondary">
        共 {{ total }} 期
      </el-text>
    </div>

    <el-skeleton
      v-if="loading && !reports.length"
      class="data-report-list-view__skeleton"
      :rows="6"
      animated
    />

    <el-result
      v-else-if="failed"
      class="data-report-list-view__error"
      icon="error"
      title="报告加载失败"
      sub-title="请稍后重试，或检查网络连接。"
    >
      <template #extra>
        <el-button type="primary" @click="load()">重新加载</el-button>
      </template>
    </el-result>

    <el-empty
      v-else-if="!reports.length"
      class="data-report-list-view__empty"
      :description="emptyDescription"
    />

    <div v-else class="data-report-list-view__grid grid grid-cols-1 gap-4 md:grid-cols-2">
      <el-card
        v-for="item in reports"
        :key="item.reportId"
        class="data-report-card cursor-pointer"
        shadow="hover"
        @click="goDetail(item)"
      >
        <div class="data-report-card__head mb-3 flex items-center justify-between gap-3">
          <el-tag class="data-report-card__tag" :type="periodTagType(item)" effect="light">
            {{ periodTag(item) }}
          </el-tag>
          <el-text class="data-report-card__period text-sm text-text-secondary">
            {{ periodLabel(item) }}
          </el-text>
        </div>

        <el-text tag="h2" class="data-report-card__title m-0 block text-lg font-bold text-text-primary">
          {{ item.title }}
        </el-text>

        <el-text tag="p" class="data-report-card__summary mt-2 block text-sm leading-relaxed text-text-regular">
          {{ item.summary }}
        </el-text>

        <div class="data-report-card__footer mt-4 flex items-center justify-between gap-3">
          <el-text class="data-report-card__created text-xs text-text-placeholder">
            生成于 {{ formatDate(item.createdAt) }}
          </el-text>
          <el-button class="data-report-card__more" type="primary" link>
            查看报告
          </el-button>
        </div>
      </el-card>
    </div>

    <ReportGuidePanel class="mt-8" />
  </div>
</template>
