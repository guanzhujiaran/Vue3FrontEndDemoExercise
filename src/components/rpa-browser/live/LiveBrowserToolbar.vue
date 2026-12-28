<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { InputInstance } from 'element-plus'
import { ArrowLeft, ArrowRight, Link, Lock, Refresh, TopRight } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'

/**
 * 直播浏览器工具栏：后退 / 前进 / 刷新 / 地址栏 / 只读模式开关
 *
 * 仿浏览器操作习惯：
 * - 地址栏显示当前观看页 URL，回车跳转；失焦时随页面轮询自动同步；
 * - 快捷键：Alt+← 后退、Alt+→ 前进、F5 / Ctrl+R 刷新、Ctrl+L 聚焦地址栏；
 * - 只读模式开关按页面生效：开启后当前页禁止直接操作与导航；监管强制只读或
 *   页面正在运行工作流时开关锁定并显示状态。
 */
interface Props {
  currentUrl: string
  /** 当前页是否处于只读模式（用户设置 / 工作流占用 / 监管强制） */
  readonlyMode: boolean
  /** 当前页是否被工作流占用（页面级强制只读） */
  workflowLocked?: boolean
  /** 监管强制只读（不可切换） */
  forcedReadonly?: boolean
  sessionConnected: boolean
  navigating?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'forward'): void
  (e: 'reload'): void
  (e: 'navigate', url: string): void
  (e: 'change-readonly', value: boolean): void
}>()

const { t } = useI18n()

const addressInputRef = ref<InputInstance | null>(null)
const addressValue = ref(props.currentUrl || '')
const isAddressFocused = ref(false)
/** 正在提交地址（失焦时不要用旧 URL 覆盖刚输入的地址） */
const isSubmitting = ref(false)

/** 只读开关是否被锁定（监管 / 工作流运行中） */
const readonlyLocked = computed(() => props.forcedReadonly === true || props.workflowLocked === true)

const readonlySwitchTitle = computed(() => {
  if (props.forcedReadonly) return t('rpa.readonlyForcedTitle')
  if (props.workflowLocked) return t('rpa.workflowReadonlyTitle')
  return props.readonlyMode ? t('rpa.toggleReadonlyOnTitle') : t('rpa.toggleReadonlyOffTitle')
})

const handleReadonlyChange = (value: string | number | boolean) => {
  if (readonlyLocked.value) return
  emit('change-readonly', Boolean(value))
}

/** 能否执行导航操作（只读 / 会话未连接 / 正在导航时禁止） */
const canNavigate = computed(
  () => !props.readonlyMode && props.sessionConnected && props.navigating !== true
)

/** 地址栏是否可编辑（只读时保留可选中复制的只读态） */
const addressEditable = computed(() => canNavigate.value)

watch(
  () => props.currentUrl,
  (url) => {
    if (!isAddressFocused.value) addressValue.value = url || ''
  }
)

// 导航结束（成功或失败）后，若地址栏未聚焦则回到真实 URL
watch(
  () => props.navigating,
  (navigating, prev) => {
    if (prev && !navigating && !isAddressFocused.value) {
      addressValue.value = props.currentUrl || ''
    }
  }
)

const handleAddressFocus = (event: FocusEvent) => {
  isAddressFocused.value = true
  const input = event.target as HTMLInputElement | null
  input?.select()
}

const handleAddressBlur = () => {
  isAddressFocused.value = false
  if (isSubmitting.value || props.navigating) return
  // 未提交的编辑内容不保留，失焦后回到当前真实 URL
  addressValue.value = props.currentUrl || ''
}

const submitAddress = () => {
  if (!canNavigate.value) return
  const value = addressValue.value.trim()
  if (!value) return
  isSubmitting.value = true
  isAddressFocused.value = false
  addressInputRef.value?.blur()
  isSubmitting.value = false
  emit('navigate', value)
}

const focusAddress = () => {
  if (!props.sessionConnected) return
  addressInputRef.value?.focus()
  addressInputRef.value?.select()
}

const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select'
}

const eventsDisabled = computed(
  () => props.readonlyMode || !props.sessionConnected || props.navigating === true
)

const handleShortcutKeydown = (event: KeyboardEvent) => {
  if (eventsDisabled.value) return

  const key = event.key.toLowerCase()

  // Ctrl+L / Meta+L：聚焦地址栏
  if ((event.ctrlKey || event.metaKey) && key === 'l') {
    event.preventDefault()
    focusAddress()
    return
  }

  // F5 / Ctrl+R：刷新（地址栏聚焦时也允许）
  if (
    (!event.ctrlKey && !event.metaKey && event.key === 'F5') ||
    ((event.ctrlKey || event.metaKey) && key === 'r')
  ) {
    event.preventDefault()
    emit('reload')
    return
  }

  if (isEditableTarget(event.target)) return

  // Alt+← / Alt+→：后退 / 前进
  if (event.altKey && !event.ctrlKey && !event.metaKey) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      emit('back')
      return
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      emit('forward')
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleShortcutKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleShortcutKeydown)
})

defineExpose({ focusAddress })
</script>

<template>
  <div
    class="live-browser-toolbar live-browser-chrome__toolbar flex items-center gap-1 border-b border-border bg-fill-light px-2 py-1.5"
  >
    <el-button
      text
      circle
      :icon="ArrowLeft"
      class="live-browser-toolbar__back h-8! w-8! p-0! text-text-secondary! hover:bg-fill! hover:text-text-primary! disabled:opacity-40!"
      :disabled="eventsDisabled"
      :title="t('rpa.browserBack')"
      @click="emit('back')"
    />
    <el-button
      text
      circle
      :icon="ArrowRight"
      class="live-browser-toolbar__forward h-8! w-8! p-0! text-text-secondary! hover:bg-fill! hover:text-text-primary! disabled:opacity-40!"
      :disabled="eventsDisabled"
      :title="t('rpa.browserForward')"
      @click="emit('forward')"
    />
    <el-button
      text
      circle
      :icon="Refresh"
      class="live-browser-toolbar__reload h-8! w-8! p-0! text-text-secondary! hover:bg-fill! hover:text-text-primary! disabled:opacity-40!"
      :disabled="eventsDisabled"
      :title="t('rpa.browserReload')"
      @click="emit('reload')"
    />

    <el-input
      ref="addressInputRef"
      v-model="addressValue"
      class="live-browser-toolbar__address min-w-0 flex-1"
      :readonly="!addressEditable"
      :disabled="!props.sessionConnected"
      :placeholder="t('rpa.addressPlaceholder')"
      @focus="handleAddressFocus"
      @blur="handleAddressBlur"
      @keyup.enter="submitAddress"
    >
      <template #prefix>
        <el-icon class="live-browser-toolbar__address-icon text-text-placeholder">
          <Link />
        </el-icon>
      </template>
      <template #suffix>
        <el-button
          v-if="!props.readonlyMode"
          text
          circle
          :icon="TopRight"
          class="live-browser-toolbar__go h-6! w-6! p-0! text-text-secondary! hover:bg-fill! hover:text-text-primary! disabled:opacity-40!"
          :disabled="!canNavigate || !addressValue.trim()"
          :title="t('rpa.goAddress')"
          @click="submitAddress"
        />
      </template>
    </el-input>

    <div
      class="live-browser-toolbar__readonly flex shrink-0 items-center gap-1.5 pl-1 text-xs text-text-secondary"
    >
      <span
        v-if="props.workflowLocked"
        class="live-browser-toolbar__workflow-badge inline-flex items-center gap-1 rounded bg-warning/15 px-1.5 py-0.5 text-warning"
        :title="t('rpa.workflowReadonlyTitle')"
      >
        <el-icon :size="12"><Lock /></el-icon>
        {{ t('rpa.workflowReadonly') }}
      </span>
      <el-switch
        :model-value="props.readonlyMode"
        :disabled="readonlyLocked"
        class="live-browser-toolbar__readonly-switch"
        :title="readonlySwitchTitle"
        @change="handleReadonlyChange"
      />
      <span class="live-browser-toolbar__readonly-label whitespace-nowrap">
        {{ t('rpa.readonlyMode') }}
      </span>
    </div>
  </div>
</template>
