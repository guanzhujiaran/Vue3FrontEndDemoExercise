<script setup lang="ts">
import { computed } from 'vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import type { ComposeOption } from 'echarts/core'
import type { BarSeriesOption } from 'echarts/charts'
import { BarChart } from 'echarts/charts'
import type {
  GridComponentOption,
  LegendComponentOption,
  TooltipComponentOption
} from 'echarts/components'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([BarChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

interface TypeStat {
  businessType: number
  label: string
  count: number
  participants: number
}

const props = defineProps<{
  byType: TypeStat[]
}>()

type ChartOption = ComposeOption<
  | BarSeriesOption
  | GridComponentOption
  | LegendComponentOption
  | TooltipComponentOption
>

function cssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

/** 分类型数据：收录条数（左轴）与参与人次（右轴）双柱对比 */
const option = computed<ChartOption>(() => {
  const primary = cssVar('--el-color-primary', '#409eff')
  const success = cssVar('--el-color-success', '#67c23a')
  const textColor = cssVar('--el-text-color-regular', '#606266')
  const splitColor = cssVar('--el-border-color-lighter', '#ebeef5')
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' }
    },
    legend: {
      data: ['收录抽奖', '参与人次'],
      bottom: 0,
      textStyle: { color: textColor }
    },
    grid: { left: 48, right: 56, top: 20, bottom: 52 },
    xAxis: {
      type: 'category',
      data: props.byType.map((item) => item.label),
      axisLabel: { color: textColor, interval: 0 },
      axisLine: { lineStyle: { color: splitColor } },
      axisTick: { show: false }
    },
    yAxis: [
      {
        type: 'value',
        name: '条',
        minInterval: 1,
        axisLabel: { color: textColor },
        nameTextStyle: { color: textColor },
        splitLine: { lineStyle: { color: splitColor } }
      },
      {
        type: 'value',
        name: '人次',
        axisLabel: { color: textColor },
        nameTextStyle: { color: textColor },
        splitLine: { show: false }
      }
    ],
    series: [
      {
        name: '收录抽奖',
        type: 'bar',
        barMaxWidth: 48,
        itemStyle: { color: primary, borderRadius: [4, 4, 0, 0] },
        data: props.byType.map((item) => item.count)
      },
      {
        name: '参与人次',
        type: 'bar',
        yAxisIndex: 1,
        barMaxWidth: 48,
        itemStyle: { color: success, borderRadius: [4, 4, 0, 0] },
        data: props.byType.map((item) => item.participants)
      }
    ]
  }
})
</script>

<template>
  <ClientOnly>
    <div class="data-report-type-chart h-64 w-full">
      <VChart class="data-report-type-chart__canvas h-full w-full" :option="option" autoresize />
    </div>
  </ClientOnly>
</template>
