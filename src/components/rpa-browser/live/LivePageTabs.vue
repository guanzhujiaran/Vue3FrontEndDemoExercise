<script setup lang="ts">
import { computed } from 'vue'
import { Lock, Monitor, Plus, Close } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import type { LivePageTab } from '@/models/rpa_browser/live_stream'

/**
 * 直播浏览器标签栏（仿浏览器标签条）
 *
 * 只负责展示与事件上抛 —— 新建 / 关闭 / 切换页面都是**会话级**操作
 * （一端操作，其余观看者跟随），具体调用在父组件的 `useLivePages` 里。
 * 只读模式下不渲染新建 / 关闭按钮，标签仍可切换查看其他页面。
 */
interface Props {
  tabs: LivePageTab[]
  currentIndex: number
  loading?: boolean
  /** 只读模式：隐藏新建 / 关闭按钮 */
  readonly?: boolean
  /** 浏览器会话是否已连接（未连接时禁用新建页） */
  sessionConnected: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'switch', index: number): void
  (e: 'add'): void
  (e: 'close', index: number): void
}>()

const { t } = useI18n()

/** 当前激活的标签页（右侧快捷关闭按钮作用对象） */
const currentTab = computed(
  () => props.tabs.find((tab) => tab.index === props.currentIndex) ?? null
)

const canCloseCurrent = computed(
  () => !!currentTab.value && props.tabs.length > 1 && currentTab.value.workflowRunning !== true
)

const tabTooltip = (tab: LivePageTab): string => {
  const lines = [tab.title]
  if (tab.url) lines.push(tab.url)
  if (tab.workflowRunning) lines.push(t('rpa.workflowReadonlyTitle'))
  else if (tab.readonly) lines.push(t('rpa.tabReadonlyTitle'))
  return lines.join('\n')
}
</script>

<template>
  <div
    class="live-page-tabs flex items-end gap-1 border-b border-border bg-fill-light px-2 pt-2"
  >
    <div
      class="live-page-tabs__scroller flex min-w-0 flex-1 items-end gap-1 overflow-x-auto overflow-y-hidden scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-transparent"
    >
      <div
        v-for="tab in props.tabs"
        :key="tab.index"
        class="live-page-tabs__tab group flex h-8 max-w-56 min-w-32 shrink-0 items-center gap-1 rounded-t-lg border border-b-0 px-2 text-sm transition"
        :class="
          tab.index === props.currentIndex
            ? 'live-page-tabs__tab--active border-border bg-bg text-text-primary'
            : 'live-page-tabs__tab--inactive border-transparent bg-fill-light text-text-secondary hover:bg-fill'
        "
      >
        <button
          type="button"
          class="live-page-tabs__tab-main flex min-w-0 flex-1 items-center gap-1.5 text-left"
          :title="tabTooltip(tab)"
          @click="emit('switch', tab.index)"
        >
          <el-icon :size="13" class="live-page-tabs__tab-icon shrink-0"><Monitor /></el-icon>
          <el-icon
            v-if="tab.readonly"
            :size="12"
            class="live-page-tabs__readonly-icon shrink-0 text-text-placeholder"
            :title="t('rpa.tabReadonlyTitle')"
          >
            <Lock />
          </el-icon>
          <span class="live-page-tabs__tab-title truncate">{{ tab.title }}</span>
          <span
            v-if="tab.workflowRunning"
            class="live-page-tabs__workflow-badge live-page-tabs__lock-badge inline-flex shrink-0 items-center gap-0.5 rounded bg-warning/15 px-1 py-0.5 text-[10px] font-medium text-warning"
          >
            <el-icon :size="10"><Lock /></el-icon>
            {{ t('rpa.workflowRunningBadge') }}
          </span>
        </button>

        <!-- 标签右侧关闭按钮：仿浏览器关闭按钮，悬浮变红；仅剩一页时禁用（至少保留一个页面） -->
        <el-button
          v-if="!props.readonly"
          text
          circle
          class="live-page-tabs__close ml-0.5! h-5! w-5! shrink-0 self-center p-0! text-text-secondary! hover:bg-red-500/90! hover:text-white! disabled:opacity-40! disabled:hover:bg-transparent! disabled:hover:text-text-secondary!"
          :disabled="tab.workflowRunning === true || props.tabs.length <= 1"
          :title="props.tabs.length > 1 ? t('rpa.closePageTitle') : t('rpa.atLeastOnePage')"
          @click.stop="emit('close', tab.index)"
        >
          <el-icon :size="12"><Close /></el-icon>
        </el-button>
      </div>
    </div>

    <div v-if="!props.readonly" class="live-page-tabs__actions mb-1 flex shrink-0 items-center gap-1">
      <el-button
        text
        circle
        :icon="Plus"
        class="live-page-tabs__add h-8! w-8! shrink-0 p-0! text-text-secondary! hover:bg-fill! hover:text-text-primary!"
        :loading="props.loading"
        :disabled="!props.sessionConnected"
        :title="t('rpa.addPage')"
        @click="emit('add')"
      />
      <el-button
        text
        circle
        class="live-page-tabs__close-current h-8! w-8! shrink-0 p-0! text-text-secondary! hover:bg-red-500/90! hover:text-white! disabled:opacity-30! disabled:hover:bg-transparent! disabled:hover:text-text-secondary!"
        :disabled="!canCloseCurrent"
        :title="t('rpa.closeCurrentPage')"
        @click="emit('close', props.currentIndex)"
      >
        <el-icon :size="14"><Close /></el-icon>
      </el-button>
    </div>
  </div>
</template>
