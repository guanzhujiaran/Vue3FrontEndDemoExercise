import { useMessageUnreadStore } from '@/stores/message_unread'
import { fetchUnreadSummary, sendHeartbeat } from '@/api/notify/message-api'
import { usePagePolling } from '@/composables/usePagePolling'

/**
 * 消息中心活跃心跳。
 *
 * 进入消息中心（MessageLayout 激活）后启动：先上报一次心跳（标记活跃，走实时推送），
 * 再拉取跨模块未读汇总刷新 store；之后按 intervalMs 周期重复。
 * 离开消息中心、标签页切到后台或组件卸载时暂停定时器，回到当前页后恢复。
 *
 * `onTick` 允许调用方注入统一的未读刷新逻辑（如上层经 v-model 下发给子组件），
 * 默认仍直接调用 msg_feed/unread 刷新 store，保证未传参时行为不变。
 */
export function useHeartbeat(
  intervalMs = 60_000,
  onTick?: () => Promise<void> | void,
  enabled?: () => boolean
) {
  const store = useMessageUnreadStore()

  async function tick() {
    // 未登录等禁用场景下跳过本轮心跳与未读请求，避免未授权请求风暴
    if (enabled && !enabled()) return
    await sendHeartbeat()
    if (onTick) {
      await onTick()
    } else {
      const s = await fetchUnreadSummary()
      if (s) store.applySummary(s)
    }
  }

  usePagePolling(tick, {
    intervalMs,
    enabled,
    immediate: true
  })
}
