<script setup lang="ts">
/**
 * cron 定时配置编辑器（工作流编辑弹窗内使用）。
 *
 * 设计取向：**图形化为主、表达式为辅**
 * - 常用节奏（每 N 分钟 / 每 N 小时 / 每天 / 每周 / 每月）用下拉 + 时间 / 星期 / 日期控件配置，
 *   控件变化即时生成 5 段表达式；
 * - 表达式输入框始终可编辑，输入合法的常用写法会**反填**图形化面板，
 *   无法映射的写法自动切到「自定义表达式」，不打断用户输入；
 * - 底部实时给出「接下来 N 次运行时间」，与后端 apscheduler 语义保持一致
 *   （周字段 0=周一 … 6=周日，见 utils/rpa/cron.ts 顶部说明）。
 */
import { computed, ref, watch } from 'vue'
import {
  buildCronExpression,
  CRON_WEEKDAY_LABELS,
  CronPreviewUnsupportedError,
  describeCronExpression,
  nextCronRuns,
  tryMatchCronSchedule,
  type CronSchedule,
} from '@/utils/rpa/cron'

interface Props {
  modelValue: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), { disabled: false })
const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

type CronMode = CronSchedule['kind'] | 'custom'

const mode = ref<CronMode>('custom')
const intervalMinutes = ref(5)
const intervalHours = ref(2)
const minute = ref(0)
const hour = ref(9)
const weekdays = ref<number[]>([0])
const daysOfMonth = ref<number[]>([1])
const previewCount = ref(5)
const previewCountOptions = [3, 5, 10]

const hourOptions = Array.from({ length: 24 }, (_, index) => index)
const minuteOptions = Array.from({ length: 60 }, (_, index) => index)
const dayOfMonthOptions = Array.from({ length: 31 }, (_, index) => index + 1)
const weekdayOptions = CRON_WEEKDAY_LABELS.map((label, value) => ({ label, value }))

/** 最近一次由面板生成 / 由外部表达式同步过来的值，用于阻断 watch 回环 */
let syncedExpression = ''
/** 正在把外部表达式回填到面板：此时面板赋值不应反向覆盖用户的表达式原文 */
let syncingFromExpression = false

const expressionText = computed({
  get: () => props.modelValue,
  set: (value: string) => emit('update:modelValue', value),
})

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function applySchedule(schedule: CronSchedule) {
  mode.value = schedule.kind
  switch (schedule.kind) {
    case 'minutes':
      intervalMinutes.value = schedule.interval
      break
    case 'hours':
      intervalHours.value = schedule.interval
      minute.value = schedule.minute
      break
    case 'daily':
      hour.value = schedule.hour
      minute.value = schedule.minute
      break
    case 'weekly':
      hour.value = schedule.hour
      minute.value = schedule.minute
      weekdays.value = schedule.weekdays.length ? [...schedule.weekdays] : [0]
      break
    case 'monthly':
      hour.value = schedule.hour
      minute.value = schedule.minute
      daysOfMonth.value = schedule.days.length ? [...schedule.days] : [1]
      break
  }
}

watch(
  () => props.modelValue,
  (value) => {
    const text = value.trim()
    if (text === syncedExpression) return
    syncedExpression = text
    if (!text) {
      mode.value = 'custom'
      return
    }
    const schedule = tryMatchCronSchedule(text)
    if (!schedule) {
      mode.value = 'custom'
      return
    }
    syncingFromExpression = true
    try {
      applySchedule(schedule)
    } finally {
      syncingFromExpression = false
    }
  },
  { immediate: true }
)

function currentSchedule(): CronSchedule {
  switch (mode.value) {
    case 'minutes':
      return { kind: 'minutes', interval: intervalMinutes.value }
    case 'hours':
      return { kind: 'hours', interval: intervalHours.value, minute: minute.value }
    case 'weekly':
      return {
        kind: 'weekly',
        hour: hour.value,
        minute: minute.value,
        weekdays: weekdays.value,
      }
    case 'monthly':
      return {
        kind: 'monthly',
        hour: hour.value,
        minute: minute.value,
        days: daysOfMonth.value,
      }
    case 'daily':
    default:
      return { kind: 'daily', hour: hour.value, minute: minute.value }
  }
}

function emitFromForm() {
  if (mode.value === 'custom' || props.disabled || syncingFromExpression) return
  // 星期 / 日期必须至少选一个，否则表达式会退化成「周一 / 1 号」，与面板显示不符
  if (mode.value === 'weekly' && weekdays.value.length === 0) {
    weekdays.value = [0]
    return
  }
  if (mode.value === 'monthly' && daysOfMonth.value.length === 0) {
    daysOfMonth.value = [1]
    return
  }
  const expression = buildCronExpression(currentSchedule())
  if (expression === props.modelValue.trim()) return
  syncedExpression = expression
  emit('update:modelValue', expression)
}

// flush: 'sync' 让「回填面板」期间的每次赋值都同步走 emitFromForm，
// 从而被 syncingFromExpression 拦住，避免把用户输入的表达式改写规范化
watch(
  [mode, intervalMinutes, intervalHours, minute, hour, weekdays, daysOfMonth],
  emitFromForm,
  { deep: true, flush: 'sync' }
)

const description = computed(() => {
  const text = props.modelValue.trim()
  if (!text) return ''
  try {
    return describeCronExpression(text)
  } catch {
    return ''
  }
})

interface PreviewState {
  runs: Date[]
  error: string
  unsupported: boolean
}

const previewState = computed<PreviewState>(() => {
  const text = props.modelValue.trim()
  if (!text) return { runs: [], error: '', unsupported: false }
  try {
    return { runs: nextCronRuns(text, previewCount.value), error: '', unsupported: false }
  } catch (error) {
    return {
      runs: [],
      error: error instanceof Error ? error.message : 'cron 表达式解析失败',
      unsupported: error instanceof CronPreviewUnsupportedError,
    }
  }
})

function formatRun(date: Date): string {
  const weekday = CRON_WEEKDAY_LABELS[(date.getDay() + 6) % 7]
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} ${pad2(date.getHours())}:${pad2(date.getMinutes())} ${weekday}`
}
</script>

<template>
  <div class="cron-schedule-editor flex flex-col gap-2 w-full">
    <!-- 图形化节奏与参数 -->
    <div class="cron-schedule-editor__form flex items-center gap-2 flex-wrap">
      <el-select
        v-model="mode"
        class="cron-schedule-editor__mode w-40"
        :disabled="disabled"
      >
        <el-option label="每 N 分钟" value="minutes" />
        <el-option label="每 N 小时" value="hours" />
        <el-option label="每天" value="daily" />
        <el-option label="每周" value="weekly" />
        <el-option label="每月" value="monthly" />
        <el-option label="自定义表达式" value="custom" />
      </el-select>

      <template v-if="mode === 'minutes'">
        <span class="text-xs text-text-secondary">每隔</span>
        <el-select
          v-model="intervalMinutes"
          class="cron-schedule-editor__interval w-20"
          :disabled="disabled"
        >
          <el-option
            v-for="value in [1, 2, 3, 5, 10, 15, 20, 30, 45]"
            :key="value"
            :label="String(value)"
            :value="value"
          />
        </el-select>
        <span class="text-xs text-text-secondary">分钟执行一次</span>
      </template>

      <template v-else-if="mode === 'hours'">
        <span class="text-xs text-text-secondary">每隔</span>
        <el-select
          v-model="intervalHours"
          class="cron-schedule-editor__interval w-20"
          :disabled="disabled"
        >
          <el-option
            v-for="value in [1, 2, 3, 4, 6, 8, 12]"
            :key="value"
            :label="String(value)"
            :value="value"
          />
        </el-select>
        <span class="text-xs text-text-secondary">小时，第</span>
        <el-select
          v-model="minute"
          class="cron-schedule-editor__minute w-20"
          :disabled="disabled"
        >
          <el-option v-for="value in minuteOptions" :key="value" :label="pad2(value)" :value="value" />
        </el-select>
        <span class="text-xs text-text-secondary">分执行</span>
      </template>

      <template v-else-if="mode === 'daily'">
        <span class="text-xs text-text-secondary">每天</span>
        <el-select
          v-model="hour"
          class="cron-schedule-editor__hour w-20"
          :disabled="disabled"
        >
          <el-option v-for="value in hourOptions" :key="value" :label="pad2(value)" :value="value" />
        </el-select>
        <span class="text-xs text-text-secondary">时</span>
        <el-select
          v-model="minute"
          class="cron-schedule-editor__minute w-20"
          :disabled="disabled"
        >
          <el-option v-for="value in minuteOptions" :key="value" :label="pad2(value)" :value="value" />
        </el-select>
        <span class="text-xs text-text-secondary">分执行</span>
      </template>

      <template v-else-if="mode === 'weekly'">
        <span class="text-xs text-text-secondary">每周</span>
        <el-checkbox-group
          v-model="weekdays"
          class="cron-schedule-editor__weekdays"
          :disabled="disabled"
        >
          <el-checkbox-button
            v-for="item in weekdayOptions"
            :key="item.value"
            :value="item.value"
          >
            {{ item.label }}
          </el-checkbox-button>
        </el-checkbox-group>
        <el-select
          v-model="hour"
          class="cron-schedule-editor__hour w-20"
          :disabled="disabled"
        >
          <el-option v-for="value in hourOptions" :key="value" :label="pad2(value)" :value="value" />
        </el-select>
        <span class="text-xs text-text-secondary">时</span>
        <el-select
          v-model="minute"
          class="cron-schedule-editor__minute w-20"
          :disabled="disabled"
        >
          <el-option v-for="value in minuteOptions" :key="value" :label="pad2(value)" :value="value" />
        </el-select>
        <span class="text-xs text-text-secondary">分执行</span>
      </template>

      <template v-else-if="mode === 'monthly'">
        <span class="text-xs text-text-secondary">每月</span>
        <el-select
          v-model="daysOfMonth"
          class="cron-schedule-editor__days w-60"
          placeholder="选择日期（可多选）"
          multiple
          collapse-tags
          collapse-tags-tooltip
          :disabled="disabled"
        >
          <el-option
            v-for="value in dayOfMonthOptions"
            :key="value"
            :label="`${value} 日`"
            :value="value"
          />
        </el-select>
        <el-select
          v-model="hour"
          class="cron-schedule-editor__hour w-20"
          :disabled="disabled"
        >
          <el-option v-for="value in hourOptions" :key="value" :label="pad2(value)" :value="value" />
        </el-select>
        <span class="text-xs text-text-secondary">时</span>
        <el-select
          v-model="minute"
          class="cron-schedule-editor__minute w-20"
          :disabled="disabled"
        >
          <el-option v-for="value in minuteOptions" :key="value" :label="pad2(value)" :value="value" />
        </el-select>
        <span class="text-xs text-text-secondary">分执行</span>
      </template>

      <span v-else class="cron-schedule-editor__custom-hint text-xs text-text-secondary">
        {{
          modelValue.trim()
            ? '当前表达式不在常用模板内，可直接编辑下方表达式'
            : '请选择频率，或直接在下方输入表达式'
        }}
      </span>
    </div>

    <!-- 表达式（可直接输入） -->
    <div class="cron-schedule-editor__expression flex items-center gap-2 flex-wrap">
      <span class="text-xs text-text-secondary whitespace-nowrap">cron 表达式</span>
      <el-input
        v-model="expressionText"
        class="cron-schedule-editor__expression-input w-70"
        placeholder="分 时 日 月 周，例如 0 9 * * *"
        :disabled="disabled"
      />
      <span class="text-xs text-text-secondary">
        周字段 0=周一 … 6=周日（与服务端调度一致），支持 * 、*/n、a-b、列表与英文缩写
      </span>
    </div>

    <!-- 语义描述 + 解析错误 -->
    <div class="cron-schedule-editor__summary flex items-center gap-2 flex-wrap">
      <el-tag v-if="description" class="cron-schedule-editor__description" type="info" effect="plain">
        {{ description }}
      </el-tag>
      <span
        v-if="previewState.error && !previewState.unsupported"
        class="cron-schedule-editor__error text-xs text-danger"
      >
        {{ previewState.error }}
      </span>
      <span
        v-else-if="previewState.unsupported"
        class="cron-schedule-editor__unsupported text-xs text-warning"
      >
        {{ previewState.error }}
      </span>
      <span
        v-else-if="!modelValue.trim()"
        class="cron-schedule-editor__empty text-xs text-text-secondary"
      >
        请填写表达式，或通过上方图形化选项生成
      </span>
    </div>

    <!-- 接下来 N 次运行时间 -->
    <div
      v-if="modelValue.trim() && !previewState.error"
      class="cron-schedule-editor__preview flex items-start gap-2 flex-wrap"
    >
      <div class="cron-schedule-editor__preview-header flex items-center gap-2">
        <span class="text-xs text-text-secondary">接下来</span>
        <el-select v-model="previewCount" class="cron-schedule-editor__preview-count w-20">
          <el-option
            v-for="value in previewCountOptions"
            :key="value"
            :label="String(value)"
            :value="value"
          />
        </el-select>
        <span class="text-xs text-text-secondary">次运行：</span>
      </div>
      <ol
        v-if="previewState.runs.length"
        class="cron-schedule-editor__run-list grid grid-cols-2 gap-x-6 gap-y-1"
      >
        <li
          v-for="(run, index) in previewState.runs"
          :key="run.getTime()"
          class="cron-schedule-editor__run-item text-xs text-text-regular"
        >
          {{ index + 1 }}. {{ formatRun(run) }}
        </li>
      </ol>
      <span v-else class="text-xs text-text-secondary">近 8 年内不会触发，请检查表达式</span>
    </div>
  </div>
</template>
