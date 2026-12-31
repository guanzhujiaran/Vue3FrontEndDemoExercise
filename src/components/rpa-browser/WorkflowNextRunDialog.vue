<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { WorkflowItem } from '@/models/rpa_browser'
import {
  describeRandomWindow,
  formatLocalIsoDateTime,
  formatNextRunRelative,
  formatNextRunTime,
  isManualNextRun,
  isScheduledTrigger,
  MIN_NEXT_RUN_MINUTES,
  pickRandomNextRunTime,
  randomWindowOf,
  triggerScheduleText,
} from '@/utils/rpa/trigger'

/**
 * 手动设置工作流下次运行时间弹窗。
 *
 * 「随机时间」按钮只在前端按随机时间段生成候选时刻，与手动选择共用同一个后端接口
 * POST /api/v1/rpa/browser/control/workflows/set-next-run；后端统一校验必须晚于当前时间 5 分钟以上。
 */
interface Props {
  /** 当前设置的工作流；null 表示未打开 */
  item: WorkflowItem | null
  /** 提交请求进行中 */
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), { loading: false })
const visible = defineModel<boolean>({ required: true })
const emit = defineEmits<{
  (e: 'submit', payload: { id: number; nextRunAt: string }): void
}>()

const selectedDate = ref<Date | null>(null)
const randomGenerated = ref(false)
/** 弹窗打开期间每 30 秒刷新「最早可选时间」与相对描述 */
const nowMs = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null

const isRandom = computed(() => props.item?.trigger_type === 'random')
const randomWindowText = computed(() =>
  isRandom.value ? describeRandomWindow(randomWindowOf(props.item?.trigger_config)) : ''
)
const triggerText = computed(() => (props.item ? triggerScheduleText(props.item) : ''))
const manualTag = computed(() =>
  props.item && isManualNextRun(props.item.trigger_config) ? '手动指定' : ''
)
const currentNextRunText = computed(() => formatNextRunTime(props.item?.next_run_at))
const currentNextRunRelative = computed(() =>
  formatNextRunRelative(props.item?.next_run_at, nowMs.value)
)

/** 最早可选时间：当前时间 + 5 分钟，向上取整到下一分钟 */
const earliestDate = computed(() => {
  const ms = nowMs.value + MIN_NEXT_RUN_MINUTES * 60_000
  return new Date(Math.floor(ms / 60_000) * 60_000 + 60_000)
})

const isSameLocalDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

/** 禁用今天以前的日期；今天内更早的小时 / 分钟由 disabledHours / disabledMinutes 精细控制 */
const disablePastDate = (date: Date) => {
  const today = new Date(nowMs.value)
  today.setHours(0, 0, 0, 0)
  return date.getTime() < today.getTime()
}
const isTodaySelected = () =>
  Boolean(selectedDate.value && isSameLocalDay(selectedDate.value, new Date(nowMs.value)))
const disabledHours = () => {
  if (!isTodaySelected()) return []
  return Array.from({ length: earliestDate.value.getHours() }, (_, hour) => hour)
}
const disabledMinutes = (hour: number) => {
  if (!isTodaySelected() || hour !== earliestDate.value.getHours()) return []
  return Array.from({ length: earliestDate.value.getMinutes() }, (_, minute) => minute)
}

/** 实时校验：选中时间必须严格晚于当前时间 5 分钟 */
const selectedError = computed(() => {
  const picked = selectedDate.value
  if (!picked || Number.isNaN(picked.getTime())) return '请选择下次运行时间'
  if (picked.getTime() < earliestDate.value.getTime()) {
    return `下次运行时间必须晚于当前时间 ${MIN_NEXT_RUN_MINUTES} 分钟以上（最早可选 ${formatNextRunTime(formatLocalIsoDateTime(earliestDate.value))}）`
  }
  return ''
})
const selectedPreview = computed(() => {
  const picked = selectedDate.value
  if (!picked || Number.isNaN(picked.getTime())) return ''
  const iso = formatLocalIsoDateTime(picked)
  return `${formatNextRunTime(iso)}（${formatNextRunRelative(iso, nowMs.value)}）`
})

const stopTimer = () => {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
}

/** 打开弹窗时回填默认时间：优先当前未来的下次运行时间，否则当前时间 + 30 分钟 */
watch(visible, (open) => {
  if (!open) {
    stopTimer()
    return
  }
  nowMs.value = Date.now()
  randomGenerated.value = false
  const current = props.item?.next_run_at
    ? new Date(props.item.next_run_at).getTime()
    : Number.NaN
  if (Number.isFinite(current) && current >= earliestDate.value.getTime()) {
    selectedDate.value = new Date(current)
  } else {
    selectedDate.value = new Date(nowMs.value + 30 * 60_000)
    selectedDate.value.setSeconds(0, 0)
  }
  stopTimer()
  timer = setInterval(() => { nowMs.value = Date.now() }, 30_000)
})
onBeforeUnmount(stopTimer)

/** 前端生成随机时间：随机工作流落在随机时间段内，其余在未来 24 小时内 */
const handlePickRandom = () => {
  const picked = pickRandomNextRunTime(
    props.item?.trigger_config,
    MIN_NEXT_RUN_MINUTES,
    new Date(nowMs.value),
  )
  if (!picked) {
    randomGenerated.value = false
    return
  }
  selectedDate.value = picked
  randomGenerated.value = true
}

const handleSubmit = () => {
  if (!props.item || !isScheduledTrigger(props.item.trigger_type)) return
  const picked = selectedDate.value
  if (!picked || selectedError.value) return
  emit('submit', { id: props.item.id, nextRunAt: formatLocalIsoDateTime(picked) })
}
</script>

<template>
  <el-dialog
    v-model="visible"
    title="设置下次运行时间"
    width="580px"
    :lock-scroll="false"
    class="workflow-next-run-dialog"
  >
    <div v-if="item" class="workflow-next-run-dialog__body flex flex-col gap-4">
      <!-- 当前调度摘要 -->
      <div
        class="workflow-next-run-dialog__summary flex flex-col gap-2 rounded-lg p-3 bg-fill-light border border-border-lighter"
      >
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-sm font-medium text-text-primary">{{ item.name }}</span>
          <el-tag type="info" effect="plain">{{ triggerText }}</el-tag>
          <el-tag v-if="manualTag" type="success" effect="light">{{ manualTag }}</el-tag>
        </div>
        <div class="text-xs text-text-secondary flex items-center gap-2 flex-wrap">
          <span>当前下次运行时间：{{ currentNextRunText }}</span>
          <span v-if="currentNextRunRelative" class="workflow-next-run-dialog__current-relative">
            （{{ currentNextRunRelative }}）
          </span>
        </div>
        <div class="text-xs text-text-secondary">
          <template v-if="isRandom">
            随机范围：{{ randomWindowText }}；「随机时间」会在该时间段内生成候选时刻。
          </template>
          <template v-else>
            「随机时间」会在未来 24 小时内生成候选时刻。
          </template>
        </div>
      </div>

      <!-- 选择区 -->
      <div class="workflow-next-run-dialog__picker flex flex-col gap-2">
        <div class="text-sm font-medium text-text-primary">选择新的下次运行时间</div>
        <div class="flex items-center gap-2 flex-wrap">
          <el-date-picker
            v-model="selectedDate"
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            placeholder="选择下次运行时间"
            :disabled-date="disablePastDate"
            :disabled-hours="disabledHours"
            :disabled-minutes="disabledMinutes"
            :clearable="false"
            class="workflow-next-run-dialog__date-picker"
            @change="randomGenerated = false"
          />
          <el-button
            class="workflow-next-run-dialog__random-btn"
            type="primary"
            plain
            @click="handlePickRandom"
          >
            随机时间
          </el-button>
        </div>
        <div v-if="selectedError" class="workflow-next-run-dialog__error text-xs text-danger">
          {{ selectedError }}
        </div>
        <div
          v-else
          class="workflow-next-run-dialog__preview text-xs"
          :class="randomGenerated ? 'text-success' : 'text-text-secondary'"
        >
          {{ randomGenerated ? '已生成随机时间（可再次点击重新抽取）：' : '已选：' }}{{ selectedPreview }}
        </div>
      </div>

      <div class="workflow-next-run-dialog__footnote text-xs text-text-secondary border-t border-border-lighter pt-3">
        仅覆盖下一次运行，执行后自动恢复为{{ isRandom ? '按随机时间段抽取' : '原 cron 定时' }}。
      </div>
    </div>

    <template #footer>
      <div class="workflow-next-run-dialog__footer flex items-center justify-end gap-2">
        <el-button @click="visible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="loading"
          :disabled="Boolean(selectedError)"
          @click="handleSubmit"
        >
          确定
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>
