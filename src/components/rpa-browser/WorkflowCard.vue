<script setup lang="ts">
import { computed } from 'vue'
import { Clock, List, RefreshRight, Timer, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import type { WorkflowRunProgress } from '@/api/browser/workflow_run_api'
import type { WorkflowItem } from '@/models/rpa_browser'
import { runStatusTagType, runStatusText } from '@/utils/rpa/runDisplay'
import {
  describeRandomWindow,
  formatNextRunRelative,
  formatNextRunTime,
  hasValidScheduleConfig,
  isManualNextRun,
  isScheduledTrigger,
  randomWindowOf,
  scheduleKindText,
  triggerScheduleText,
} from '@/utils/rpa/trigger'
import WorkflowRunProgressBar from './WorkflowRunProgressBar.vue'
import ResourceInteractionBar from '@/components/interaction/ResourceInteractionBar.vue'
import IconRefresh from '@/assets/svgs/space/refresh.svg?component'
import IconMore from '@/assets/svgs/space/more.svg?component'

/** 「更多」下拉菜单命令类型 */
export type WorkflowMoreCommand = 'edit' | 'duplicate' | 'share' | 'publish' | 'delete'

interface Props {
  item: WorkflowItem
  /**
   * manage（默认）：资源所有者视角，保留开关 / 运行 / 编辑等操作；
   * community：社区广场只读展示，隐藏作者侧操作，操作区由 #actions 插槽注入。
   */
  variant?: 'manage' | 'community'
  /** 浏览器ID -> 名称映射（展示目标浏览器用；未命中回落「浏览器 {id}」） */
  browserNameMap?: Map<number, string>
  /** 当前进行中的运行进度快照（终态帧保留，卡片可继续显示最终耗时） */
  progress?: WorkflowRunProgress | null
  /** 是否正在运行（本页刚发起 / 后端带回的进行中运行 / 定时触发） */
  running?: boolean
  /** 「立即运行」请求进行中（点击到接口返回之间） */
  runLoading?: boolean
  /** 「停止」请求进行中 */
  stopping?: boolean
  /** 「继续运行」请求进行中 */
  resuming?: boolean
  /** 同步上游请求进行中 */
  syncLoading?: boolean
  /** 上游自动同步开关请求进行中 */
  autoSyncLoading?: boolean
  /** 启用状态 / 定时开关请求进行中 */
  enabledLoading?: boolean
  /** 手动设置下次运行时间请求进行中 */
  nextRunLoading?: boolean
  /** 当前时间戳（毫秒），由页面定时刷新以更新下次运行时间的相对描述 */
  now?: number
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'manage',
  browserNameMap: () => new Map<number, string>(),
  progress: null,
  running: false,
  runLoading: false,
  stopping: false,
  resuming: false,
  syncLoading: false,
  autoSyncLoading: false,
  enabledLoading: false,
  nextRunLoading: false,
  now: () => Date.now(),
})

/** 社区只读模式：不展示作者侧操作 */
const isOwnerView = computed(() => props.variant === 'manage')

interface Emits {
  (e: 'toggle-public', value: boolean): void
  (e: 'toggle-enabled', value: boolean): void
  (e: 'set-next-run'): void
  (e: 'toggle-auto-sync', value: boolean): void
  (e: 'sync-upstream'): void
  (e: 'stop-run'): void
  (e: 'run'): void
  (e: 'resume-run'): void
  (e: 'open-run-log'): void
  (e: 'open-resource-records'): void
  (e: 'open-browser-detail'): void
  (e: 'more-command', command: WorkflowMoreCommand): void
}
const emit = defineEmits<Emits>()

// ── 开关：item 由父组件持有，卡片只透传变更意图 ──
const publicSwitch = computed({
  get: () => props.item.is_public,
  set: (value: boolean) => emit('toggle-public', value),
})
const enabledSwitch = computed({
  get: () => props.item.is_enabled,
  set: (value: boolean) => emit('toggle-enabled', value),
})
const autoSyncSwitch = computed({
  get: () => props.item.auto_sync_upstream ?? false,
  set: (value: boolean) => emit('toggle-auto-sync', value),
})

const triggerText = (item: WorkflowItem) => triggerScheduleText(item)

/** 触发方式标签悬停说明：随机模式给出完整时间段 */
const triggerTip = (item: WorkflowItem) =>
  item.trigger_type === 'random'
    ? `每天在 ${describeRandomWindow(randomWindowOf(item.trigger_config))} 内随机运行一次，每次运行后重新随机下一次（也可手动指定下一次）`
    : item.trigger_type === 'cron'
      ? '按 5 段 cron 表达式周期自动运行（也可手动指定下一次，执行后恢复 cron）'
      : '手动触发工作流：点「立即运行」执行'

const formatTime = (t: string | null) => {
  if (!t) return '-'
  return new Date(t).toLocaleString('zh-CN')
}

// ── 定时调度状态：由 is_enabled + cron + 目标浏览器推导，与后端 is_schedulable 对齐 ──
type ScheduleState = 'manual' | 'active' | 'paused' | 'incomplete'

/** 工作流是否配置了可执行的浏览器（多浏览器列表优先，回落到单浏览器） */
const hasTargetBrowser = (item: WorkflowItem): boolean =>
  item.browser_id !== null && item.browser_id !== undefined
    ? true
    : (item.browser_ids?.length ?? 0) > 0

const isScheduled = computed(() => isScheduledTrigger(props.item.trigger_type))
/** 调度方式简称：定时 / 随机（手动工作流为空） */
const scheduleKind = computed(() => scheduleKindText(props.item.trigger_type))
const isRandomSchedule = computed(() => props.item.trigger_type === 'random')

const scheduleState = computed<ScheduleState>(() => {
  const item = props.item
  if (!isScheduledTrigger(item.trigger_type)) return 'manual'
  if (!item.is_enabled) return 'paused'
  // 启用但触发配置为空 / 无目标浏览器：后端 is_schedulable=false，不会注册调度任务
  if (!hasValidScheduleConfig(item) || !hasTargetBrowser(item)) return 'incomplete'
  return 'active'
})

/** 调度状态标签：paused / incomplete 也需要展示，用户才知道为什么没跑 */
const scheduleTag = computed<{ text: string; type: 'success' | 'info' | 'danger'; tip: string } | null>(() => {
  const kind = scheduleKind.value
  switch (scheduleState.value) {
    case 'active':
      return {
        text: `${kind}已启用`,
        type: 'success',
        tip: isRandomSchedule.value
          ? '后端调度器已注册该工作流，到达随机抽取的时间点会自动运行；每次运行后重新随机下一次'
          : '后端调度器已注册该工作流，到达 cron 触发点会自动运行',
      }
    case 'paused':
      return {
        text: `${kind}已暂停`,
        type: 'info',
        tip: `已从调度器移除，不会再自动运行；可点「恢复${kind}」继续，或「立即运行」手动跑一次`,
      }
    case 'incomplete':
      return {
        text: `${kind}未生效`,
        type: 'danger',
        tip: isRandomSchedule.value
          ? '缺少随机时间段或目标浏览器，后端不会注册调度任务；请先编辑配置'
          : '缺少 cron 表达式或目标浏览器，后端不会注册定时任务；请先编辑配置',
      }
    default:
      // 手动工作流没有调度状态：只表达资源启用状态，避免卡片上看不出是否停用
      return {
        text: props.item.is_enabled ? '已启用' : '已停用',
        type: props.item.is_enabled ? 'success' : 'info',
        tip: props.item.is_enabled
          ? '手动触发工作流：点「立即运行」执行'
          : '已停用：后台不会自动拉起该工作流，仍可手动「立即运行」',
      }
  }
})

/** 下次运行时间条：主文案（暂停 / 未生效直接给原因，避免「下次：-」的误解） */
const nextRunTimeValue = computed(() => {
  const kind = scheduleKind.value
  switch (scheduleState.value) {
    case 'active':
      return formatNextRunTime(props.item.next_run_at)
    case 'paused':
      return `${kind}已暂停`
    case 'incomplete':
      return `${kind}未生效`
    default:
      return ''
  }
})

/** 下次运行时间的相对描述（随页面 now 每 30 秒刷新） */
const nextRunRelative = computed(() =>
  scheduleState.value === 'active'
    ? formatNextRunRelative(props.item.next_run_at, props.now)
    : ''
)

/** 随机工作流的完整时间段描述（直接展示，无需悬停 tooltip 才能看到） */
const randomWindowDescription = computed(() =>
  describeRandomWindow(randomWindowOf(props.item.trigger_config))
)

/** 时间条副文案：随机范围 / 暂停与未生效原因 */
const nextRunSubText = computed(() => {
  const kind = scheduleKind.value
  switch (scheduleState.value) {
    case 'active':
      return isRandomSchedule.value
        ? `每天 ${randomWindowDescription.value} 内随机运行一次`
        : '按 cron 表达式周期自动运行'
    case 'paused':
      return `已从调度器移除，可点「恢复${kind}」或「立即运行」`
    case 'incomplete':
      return isRandomSchedule.value
        ? '缺少随机时间段或目标浏览器，请先编辑配置'
        : '缺少 cron 表达式或目标浏览器，请先编辑配置'
    default:
      return ''
  }
})

/** 本次下次运行时间是否为一次性手动指定（执行后后端自动清除） */
const manualNextRun = computed(() =>
  scheduleState.value === 'active' && isManualNextRun(props.item.trigger_config)
)

/** 状态短标签：触发方式已说明「随机/定时」，状态不再重复前缀 */
const statusShortText = computed(() => {
  const text = scheduleTag.value?.text || ''
  const kind = scheduleKind.value
  return kind && text.startsWith(kind) ? text.slice(kind.length) : text
})

/** 调度面板色调：到期未补跑用 warning 高亮，暂停/未生效置灰，正常用主题浅底 */
const nextRunBarTone = computed<'normal' | 'warning' | 'muted'>(() => {
  if (scheduleState.value !== 'active') return 'muted'
  if (nextRunRelative.value === '已到期，待补跑') return 'warning'
  return 'normal'
})
const nextRunPanelClass = computed(() => ({
  normal: 'bg-primary-light-9 border-primary-light-5',
  warning: 'bg-warning-light-9 border-warning-light-5',
  muted: 'bg-fill-light border-border-lighter',
}[nextRunBarTone.value]))
const nextRunValueClass = computed(() => ({
  normal: 'text-primary',
  warning: 'text-warning',
  muted: 'text-text-secondary',
}[nextRunBarTone.value]))

const scheduleStateTip = computed(() =>
  manualNextRun.value
    ? '本次为手动指定的下次运行时间；执行后自动恢复为原调度方式'
    : scheduleTag.value?.tip || ''
)

// ── 执行日志状态（三态开关：true=显式开 / false=显式关 / null=跟随动作级/项目级） ──
type LogState = 'on' | 'off' | 'inherit'
const logStateOf = (item: WorkflowItem): LogState =>
  item.log_enabled === true ? 'on' : item.log_enabled === false ? 'off' : 'inherit'
const logShortLabel: Record<LogState, string> = {
  on: '日志开',
  off: '日志关',
  inherit: '日志跟随',
}
const logTip =
  '执行日志按步骤记录入参/结果/耗时（仅保留最近 7 天）。优先级：工作流开关 > 动作开关 > 项目兜底；「跟随」表示本工作流未设置，按动作/项目开关决定。'
/** 调试模式徽标（用户级 debug：全量记录，优先级高于日志开关） */
const logDebugTip =
  '调试模式：全量记录——入参 / 返回结果 / 变量池快照全部记录，成功的步骤也记录、内容不截断（仍只保留 7 天）'

/** 工作流绑定的浏览器ID列表（多浏览器优先，回落到单浏览器） */
const browserIdsOf = (item: WorkflowItem): number[] => {
  const ids = item.browser_ids?.length ? item.browser_ids : []
  if (ids.length) return ids
  return item.browser_id === null || item.browser_id === undefined ? [] : [item.browser_id]
}

/** 卡片展示：多浏览器用「A、B」列出 */
const browserLabel = (item: WorkflowItem): string => {
  const ids = browserIdsOf(item)
  if (!ids.length) return '未配置'
  return ids.map(id => props.browserNameMap.get(id) ?? `浏览器 ${id}`).join('、')
}

/** 多浏览器执行模式标签文案 */
const execModeLabel = (item: WorkflowItem): string => {
  if (browserIdsOf(item).length <= 1) return ''
  return item.concurrent_exec ? '并发执行' : '串行执行'
}

/**
 * 上次运行展示：不再给成功/失败结论，只给可数结果
 * （有资源 = 成功循环 N 轮；无资源 = 成功 N 步）。
 */
const lastRunText = (item: WorkflowItem) =>
  runStatusText({
    status: item.last_run_status,
    success_count: item.last_run_success_count,
    total_steps: item.last_run_total,
    resource_total: item.last_run_resource_total,
    resource_success: item.last_run_resource_success,
  })

/** 同步图标悬停文案（图标化后的状态说明入口） */
const syncIconTip = (item: WorkflowItem) => {
  if (item.has_upstream_update) {
    return item.local_steps_modified ? '上游有更新（有本地修改，同步将覆盖）' : '上游有更新，点击同步'
  }
  return item.local_steps_modified ? '已是最新版本（有本地修改）' : '已是最新版本'
}
</script>

<template>
  <div
    class="workflow-card min-w-0 rounded-xl p-3 border border-border-light hover:border-primary transition-colors flex flex-col gap-2.5 overflow-hidden"
    :class="item.is_enabled ? '' : 'workflow-card--disabled opacity-70'">
    <!-- 名称行 -->
    <div class="flex items-start justify-between gap-2">
      <div class="flex-1 min-w-0">
        <h3 class="text-base font-semibold truncate" :title="item.name">{{ item.name }}</h3>
        <p class="text-xs text-text-secondary mt-0.5 line-clamp-2">
          {{ item.description || '暂无描述' }}
        </p>
      </div>
      <!-- 右上角状态区：上游同步图标（仅 Fork 副本，有更新=warning 高亮可点击，
           已是最新=置灰不可点，悬停有说明）+ 可见性 / 启用开关。
           两个开关从底部操作栏上移到此处：底部只留运行/记录/编辑等主操作，
           避免窄卡片下按钮溢出；开关属于状态表达，放状态区语义也更一致 -->
      <div v-if="isOwnerView" class="workflow-card__status-icons flex items-center gap-2 shrink-0">
        <el-tooltip v-if="item.forked_from_id" :content="syncIconTip(item)" placement="top">
          <el-button
            v-if="item.has_upstream_update"
            link
            class="workflow-card__sync-icon p-0 h-auto text-warning"
            :loading="syncLoading"
            @click="emit('sync-upstream')"
          >
            <component :is="IconRefresh" class="w-4 h-4" />
          </el-button>
          <span v-else class="workflow-card__sync-idle text-gray-300">
            <component :is="IconRefresh" class="w-4 h-4" />
          </span>
        </el-tooltip>

        <el-tooltip :content="item.is_public ? '公开' : '私有'" placement="top">
          <el-switch v-model="publicSwitch" inline-prompt active-text="公开" inactive-text="私有" />
        </el-tooltip>
        <!-- 启用开关：调度工作流语义是「定时开 / 随机开 …」，手动工作流是资源启停 -->
        <el-tooltip
          :content="isScheduled
            ? (item.is_enabled
              ? (isRandomSchedule
                ? '随机调度已开启，到达随机时间点会自动运行；关闭 = 暂停随机'
                : '定时已开启，到达 cron 触发点会自动运行；关闭 = 暂停定时')
              : (isRandomSchedule
                ? '随机调度已暂停，不会自动运行；打开 = 恢复随机'
                : '定时已暂停，不会自动运行；打开 = 恢复定时'))
            : (item.is_enabled ? '已启用：可被恢复 / 重排任务拉起' : '已停用：后台不会自动拉起该工作流')"
          placement="top"
        >
          <el-switch
            v-model="enabledSwitch"
            class="workflow-card__enabled-switch"
            :loading="enabledLoading"
            inline-prompt
            :active-text="isScheduled ? `${scheduleKind}开` : '启用'"
            :inactive-text="isScheduled ? `${scheduleKind}关` : '停用'"
          />
        </el-tooltip>
      </div>
    </div>

    <!-- 元信息：点赞已在底部互动栏展示，这里只留 Fork 与更新时间 -->
    <div class="workflow-card__meta flex items-center gap-3 text-xs text-text-placeholder">
      <span>Fork: {{ item.forks_count }}</span>
      <span>更新: {{ formatTime(item.updated_at) }}</span>
    </div>

    <!-- 核心调度区：触发方式 / 状态 / 下次运行时间集中展示，避免标签堆叠 -->
    <div
      v-if="isScheduled"
      class="workflow-card__schedule-panel rounded-lg border p-3 flex flex-col gap-2"
      :class="nextRunPanelClass"
      :title="scheduleStateTip"
    >
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <el-tag
            class="workflow-card__trigger"
            :type="isRandomSchedule ? 'warning' : 'primary'"
            effect="light"
            :title="triggerTip(item)"
          >
            {{ triggerText(item) }}
          </el-tag>
          <el-tag
            class="workflow-card__schedule-state"
            :type="scheduleTag?.type || 'info'"
            effect="plain"
            :title="scheduleStateTip"
          >
            {{ statusShortText }}
          </el-tag>
          <el-tag v-if="running" type="warning" effect="light">正在运行</el-tag>
        </div>
        <el-button
          v-if="isOwnerView && scheduleState === 'active'"
          class="workflow-card__next-run-edit shrink-0"
          link
          type="primary"
          :loading="nextRunLoading"
          title="手动指定下次运行时间（须晚于当前时间 5 分钟以上），或一键生成随机时间"
          @click.stop="emit('set-next-run')"
        >
          设置下次时间
        </el-button>
      </div>

      <div class="workflow-card__next-run flex flex-col gap-0.5">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs text-text-secondary">下次运行时间</span>
          <span class="workflow-card__next-run-time text-base font-semibold" :class="nextRunValueClass">
            {{ nextRunTimeValue }}
          </span>
          <el-tag
            v-if="manualNextRun"
            class="workflow-card__manual-next-run"
            type="success"
            effect="light"
            title="一次性手动指定的下次运行时间，执行后自动恢复原调度方式"
          >
            手动指定
          </el-tag>
          <el-tag
            v-else-if="isRandomSchedule && scheduleState === 'active'"
            class="workflow-card__random-source"
            type="info"
            effect="plain"
            title="本次时间由后端在随机时间段内自动抽取，运行后会重新随机下一次"
          >
            随机抽取
          </el-tag>
        </div>
        <div class="workflow-card__next-run-sub text-xs text-text-secondary flex items-center gap-1 flex-wrap">
          <span
            v-if="nextRunRelative"
            class="workflow-card__schedule-relative"
            :class="nextRunBarTone === 'warning' ? 'text-warning' : ''"
          >
            {{ nextRunRelative }}
          </span>
          <span v-if="nextRunRelative && nextRunSubText">·</span>
          <span>{{ nextRunSubText }}</span>
        </div>
      </div>
    </div>

    <!-- 手动工作流：仅展示状态标签 -->
    <div v-else class="workflow-card__manual-status flex items-center gap-2 flex-wrap text-xs">
      <el-tag type="info" effect="plain">手动</el-tag>
      <el-tag
        class="workflow-card__schedule-state"
        :type="scheduleTag?.type || 'info'"
        effect="light"
        :title="scheduleTag?.tip"
      >
        {{ statusShortText }}
      </el-tag>
      <el-tag v-if="running" type="warning" effect="light">正在运行</el-tag>
    </div>

    <!-- 上次运行：时间与结果合并为一行 -->
    <div class="workflow-card__last-run flex items-center gap-2 flex-wrap text-xs text-text-placeholder">
      <span>上次运行：{{ formatTime(item.last_run_at) }}</span>
      <el-tag
        v-if="!running && item.last_run_status"
        :type="runStatusTagType(item.last_run_status)"
        effect="plain"
      >
        {{ lastRunText(item) }}
      </el-tag>
    </div>

    <!-- 次要配置：降权为细字信息行，不再与核心状态抢视觉焦点 -->
    <div class="workflow-card__config-info flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-text-secondary">
      <span
        v-if="isOwnerView"
        class="workflow-card__browser cursor-pointer hover:text-primary"
        :title="`点击查看目标浏览器：${browserLabel(item)}`"
        @click="emit('open-browser-detail')"
      >
        目标浏览器：{{ browserLabel(item) }}
      </span>
      <span
        v-if="execModeLabel(item)"
        class="workflow-card__exec-mode"
        :title="item.concurrent_exec
          ? '多个浏览器同时启动各自的一次运行'
          : '按浏览器列表顺序依次执行，一个跑完再跑下一个'"
      >
        {{ execModeLabel(item) }}（{{ browserIdsOf(item).length }} 个）
      </span>
      <span class="workflow-card__log" :title="logTip">{{ logShortLabel[logStateOf(item)] }}</span>
      <span v-if="item.log_debug === true" class="workflow-card__log-debug text-warning" :title="logDebugTip">
        调试
      </span>
    </div>

    <!-- 运行进度：循环体内按轮次，否则按步骤；运行时长本地每秒自增 -->
    <div
      v-if="running || progress"
      class="workflow-card__progress"
    >
      <WorkflowRunProgressBar :progress="progress" />
    </div>

    <!-- 收藏/点赞（2.17.0：工作流走 be-message 通用互动） -->
    <div class="flex items-center pt-1">
      <ResourceInteractionBar biz-type="rpa_workflow" :biz-id="String(item.id)" />
    </div>

    <!-- 操作栏：只放主操作（运行/停止、运行记录、编辑）+ 复制图标 + 更多下拉；
         可见性 / 启用开关已上移至卡片右上角状态区，同步入口也在右上角，
         底部不再混放开关，窄卡片下按钮不溢出（flex-wrap 兜底换行，
         [&_.el-button]:ml-0 中和 EP 给相邻按钮加的 12px 左边距）；
         社区只读模式只渲染 #actions 插槽（Fork / 举报） -->
    <div
      v-if="isOwnerView || $slots.actions"
      class="workflow-card__actions flex items-center flex-wrap gap-2 pt-3 border-t border-border-lighter [&_.el-button]:ml-0">
      <template v-if="isOwnerView">
        <el-button v-if="running" type="danger" :icon="VideoPause"
          :loading="stopping" @click="emit('stop-run')">停止</el-button>
        <template v-else>
          <el-button type="primary" :loading="runLoading" :icon="VideoPlay"
            @click="emit('run')">立即运行</el-button>
          <el-tooltip
            v-if="item.last_run_status === 'interrupted'"
            content="从上次中断的检查点继续执行：当前步骤会重跑，循环内已处理的资源自动跳过"
            placement="top"
          >
            <el-button type="warning" plain :icon="RefreshRight"
              :loading="resuming" @click="emit('resume-run')">继续运行</el-button>
          </el-tooltip>
        </template>
        <!-- 下次运行时间的设置入口在时间条内，这里只放暂停 / 恢复 -->
        <el-button
          v-if="isScheduled && scheduleState === 'active'"
          class="workflow-card__pause-schedule"
          type="warning"
          plain
          :icon="Timer"
          :loading="enabledLoading"
          :title="isRandomSchedule ? '暂停后不再按随机时间段自动运行；当前正在进行的运行不受影响' : '暂停后不再按 cron 自动运行；当前正在进行的运行不受影响'"
          @click="emit('toggle-enabled', false)"
        >
          暂停{{ scheduleKind }}
        </el-button>
        <el-button
          v-else-if="isScheduled"
          class="workflow-card__resume-schedule"
          type="success"
          plain
          :icon="Timer"
          :loading="enabledLoading"
          :title="isRandomSchedule ? '按随机时间段恢复自动运行' : '按 cron 表达式恢复自动运行'"
          @click="emit('toggle-enabled', true)"
        >
          恢复{{ scheduleKind }}
        </el-button>
        <el-button :icon="Clock" @click="emit('open-run-log')">运行记录</el-button>
        <el-button :icon="List" @click="emit('open-resource-records')">已处理数据</el-button>

        <!-- 上游自动同步开关（仅 Fork 副本） -->
        <el-tooltip v-if="item.forked_from_id"
          :content="item.auto_sync_upstream ? '自动同步：开' : '自动同步：关'" placement="top">
          <el-switch class="workflow-card__auto-sync" v-model="autoSyncSwitch"
            :loading="autoSyncLoading" />
        </el-tooltip>

        <!-- 更多下拉：编辑/复制等次级操作统一收纳，减少卡片按钮数量 -->
        <el-dropdown class="workflow-card__more ml-auto" trigger="click"
          @command="(cmd: string) => emit('more-command', cmd as WorkflowMoreCommand)">
          <el-button link class="workflow-card__more-trigger p-0 h-auto text-text-primary">
            <component :is="IconMore" class="w-4 h-4" />
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="edit">编辑</el-dropdown-item>
              <el-dropdown-item command="duplicate">复制工作流</el-dropdown-item>
              <el-dropdown-item command="share">分享</el-dropdown-item>
              <el-dropdown-item v-if="!item.is_public" command="publish" divided>申请公开</el-dropdown-item>
              <el-dropdown-item command="delete" divided>删除</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>

      <!-- 社区模式：Fork / 举报等操作由使用方注入 -->
      <div v-if="$slots.actions" class="workflow-card__community-actions flex items-center gap-2 ml-auto">
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>
