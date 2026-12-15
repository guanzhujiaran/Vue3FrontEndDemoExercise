<script setup lang="ts">
import { computed } from 'vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import type { ComposeOption } from 'echarts/core'
import type { HeatmapSeriesOption, LineSeriesOption } from 'echarts/charts'
import { HeatmapChart, LineChart } from 'echarts/charts'
import type {
  GridComponentOption,
  LegendComponentOption,
  TooltipComponentOption,
  VisualMapComponentOption
} from 'echarts/components'
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([
  LineChart,
  HeatmapChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer
])

interface DailyPoint {
  date: string
  collected: number
  finished: number
  winners: number
}

interface HeatPoint {
  weekday: number
  hour: number
  count: number
}

const props = defineProps<{
  daily: DailyPoint[]
  heatmap: HeatPoint[]
}>()

type ChartOption = ComposeOption<
  | LineSeriesOption
  | HeatmapSeriesOption
  | GridComponentOption
  | LegendComponentOption
  | TooltipComponentOption
  | VisualMapComponentOption
>

const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const HOUR_LABELS = Array.from({ length: 24 }, (_, hour) => `${hour}时`)

function cssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function shortDate(date: string): string {
  const parts = date.split('-')
  if (parts.length < 3) return date
  return `${Number(parts[1])}/${Number(parts[2])}`
}

const dailyOption = computed<ChartOption>(() => {
  const primary = cssVar('--el-color-primary', '#409eff')
  const success = cssVar('--el-color-success', '#67c23a')
  const warning = cssVar('--el-color-warning', '#e6a23c')
  const textColor = cssVar('--el-text-color-regular', '#606266')
  const splitColor = cssVar('--el-border-color-lighter', '#ebeef5')
  return {
    tooltip: { trigger: 'axis' },
    legend: {
      data: ['收录抽奖', '开奖场次', '中奖记录'],
      bottom: 0,
      textStyle: { color: textColor }
    },
    grid: { left: 44, right: 16, top: 20, bottom: 52 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: props.daily.map((point) => shortDate(point.date)),
      axisLabel: { color: textColor },
      axisLine: { lineStyle: { color: splitColor } }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: textColor },
      splitLine: { lineStyle: { color: splitColor } }
    },
    series: [
      {
        name: '收录抽奖',
        type: 'line',
        smooth: true,
        symbolSize: 6,
        itemStyle: { color: primary },
        data: props.daily.map((point) => point.collected)
      },
      {
        name: '开奖场次',
        type: 'line',
        smooth: true,
        symbolSize: 6,
        itemStyle: { color: success },
        data: props.daily.map((point) => point.finished)
      },
      {
        name: '中奖记录',
        type: 'line',
        smooth: true,
        symbolSize: 6,
        itemStyle: { color: warning },
        data: props.daily.map((point) => point.winners)
      }
    ]
  }
})

const heatmapMax = computed(() =>
  Math.max(1, ...props.heatmap.map((point) => point.count))
)

const heatOption = computed<ChartOption>(() => {
  const light = cssVar('--el-color-primary-light-9', '#ecf5ff')
  const primary = cssVar('--el-color-primary', '#409eff')
  const textColor = cssVar('--el-text-color-regular', '#606266')
  const splitColor = cssVar('--el-border-color-lighter', '#ebeef5')
  return {
    tooltip: {
      position: 'top',
      formatter: (params: any) => {
        const [hourIndex, weekdayIndex, count] = params?.value ?? []
        return `${WEEKDAY_LABELS[weekdayIndex] ?? ''} ${HOUR_LABELS[hourIndex] ?? ''} · ${count} 场`
      }
    },
    grid: { left: 52, right: 20, top: 16, bottom: 40 },
    xAxis: {
      type: 'category',
      data: HOUR_LABELS,
      splitArea: { show: true },
      axisLabel: { color: textColor, interval: 2 },
      axisLine: { lineStyle: { color: splitColor } }
    },
    yAxis: {
      type: 'category',
      data: WEEKDAY_LABELS,
      splitArea: { show: true },
      axisLabel: { color: textColor },
      axisLine: { lineStyle: { color: splitColor } }
    },
    // 只负责把 count 映射成颜色，图例用卡片底部的 HTML 渐变条，避免 visualMap
    // 自带的布局在窄卡片里压住坐标轴标签
    visualMap: {
      show: false,
      min: 0,
      max: heatmapMax.value,
      inRange: { color: [light, primary] }
    },
    series: [
      {
        name: '开奖场次',
        type: 'heatmap',
        data: props.heatmap.map((point) => [point.hour, point.weekday - 1, point.count]),
        emphasis: {
          itemStyle: { shadowBlur: 8, shadowColor: 'rgba(0, 0, 0, 0.25)' }
        }
      }
    ]
  }
})
</script>

<template>
  <div class="data-report-trends grid grid-cols-1 gap-6 xl:grid-cols-2">
    <el-card class="data-report-trends__daily-card" shadow="never">
      <el-text class="data-report-trends__daily-title mb-4 block text-base font-semibold text-text-primary">
        每日走势
      </el-text>
      <ClientOnly>
        <div class="data-report-trends__daily-chart h-64 w-full">
          <VChart class="h-full w-full" :option="dailyOption" autoresize />
        </div>
      </ClientOnly>
    </el-card>
    <el-card class="data-report-trends__heatmap-card" shadow="never">
      <el-text class="data-report-trends__heatmap-title mb-4 block text-base font-semibold text-text-primary">
        开奖时段分布（星期 × 小时）
      </el-text>
      <ClientOnly>
        <div class="data-report-trends__heatmap-chart h-64 w-full">
          <VChart class="h-full w-full" :option="heatOption" autoresize />
        </div>
      </ClientOnly>
      <div class="data-report-trends__heatmap-legend mt-2 flex items-center justify-end gap-2">
        <el-text class="data-report-trends__heatmap-legend-min text-xs text-text-placeholder">
          少
        </el-text>
        <div class="data-report-trends__heatmap-scale h-2 w-24 rounded-full bg-linear-to-r from-primary/10 to-primary"></div>
        <el-text class="data-report-trends__heatmap-legend-max text-xs text-text-placeholder">
          多
        </el-text>
      </div>
    </el-card>
  </div>
</template>
