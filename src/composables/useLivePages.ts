import { computed, onUnmounted, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  WebRtc视频流Service,
  执行引擎Service,
  type ActionResultResponse,
  type PagesListResponse
} from '@/api/browser/hey-api'
import { useUserNavStore } from '@/stores/user_nav'
import biliMessage from '@/utils/message'
import type { LivePageTab } from '@/models/rpa_browser/live_stream'

/**
 * 浏览器标签页（直播工具栏的页签）
 *
 * 注意作用域：**切页 / 新建页 / 关闭页都是会话级操作**（改的是浏览器本身，
 * 物理上无法按观看者隔离）—— 一端切页，其余观看者跟随；因此切页成功后
 * 需要由调用方决定是否重建自己的流。
 *
 * 页面操作不再走专用路由（`/operation/open_page` 等已下线），统一通过执行接口
 * `/actions/execute` 发送内置动作：`new_page` / `close_page` / `switch_page`，
 * 页面列表仍读只读接口 `/pages/list`。
 */

/** 页面操作对应的内置动作 */
type PageActionId = 'new_page' | 'close_page' | 'switch_page' | 'navigate'

/** 切页后重建流的间隔（给后端留出切页落地时间） */
const RECONNECT_DELAY_MS = 500

/** 直播连接期间页面列表静默轮询间隔（毫秒）：同步地址栏 URL / 标签标题 */
const PAGE_POLL_INTERVAL_MS = 2000

/** 1007 BROWSER_NOT_STARTED：会话不存在 / 浏览器尚未启动，属正常态，不提示 */
const CODE_BROWSER_NOT_STARTED = 1007

export interface UseLivePagesOptions {
  browserId: () => string
  /** 当前观看的页面索引（外部持有：建流时要把它上报给后端） */
  pageIndex: Ref<number>
  /** 强制只读模式（监管观看）：标签页由监管接口下发，绝不调用 owner 校验的 /pages/list */
  readonly: () => boolean
  /** 可操作性（归属者只读开关）：只读时禁止新建/关闭页面与地址栏导航 */
  operable?: () => boolean
  /** 只读模式下的标签页数据 */
  readonlyPages: () => Array<{ index: number; title?: string; url?: string }> | undefined
  /** 是否正在直播（决定切页后是否要重建流） */
  isStreaming: Ref<boolean>
  /** 会话是否已连接（连接后才拉得到页面列表） */
  isSessionConnected: Ref<boolean>
  /** 切页成功后重建本观看者的流 */
  restartStream: () => Promise<void>
  /** 切页前静默关闭本观看者的流 */
  stopStream: (silent: boolean) => Promise<void>
  /** 页面关闭成功后的回调（索引前移，调用方同步按页状态） */
  onPageClosed?: (index: number) => void
}

export function useLivePages(options: UseLivePagesOptions) {
  const { t } = useI18n()
  const userNavStore = useUserNavStore()

  const currentPageIndex = options.pageIndex
  const pageTabs = ref<LivePageTab[]>([])
  const isLoadingPages = ref(false)
  const isNavigating = ref(false)
  let pagesRequestInFlight = false
  let pagesPollTimer: number | null = null

  const canOperate = () => options.operable?.() ?? !options.readonly()

  /** 当前观看页（供地址栏与标签栏展示） */
  const currentPage = computed(
    () => pageTabs.value.find((tab) => tab.index === currentPageIndex.value) ?? null
  )

  /** 拉取页面列表（后台刷新；失败只记日志，具体操作的提示由各操作自己给） */
  const loadPagesList = async (params?: { silent?: boolean }) => {
    const silent = params?.silent === true

    if (options.readonly()) {
      pageTabs.value = (options.readonlyPages() ?? []).map((page) => ({
        index: page.index,
        title: page.title || `页面 ${page.index + 1}`,
        url: page.url,
        workflowRunning: false
      }))
      if (currentPageIndex.value >= pageTabs.value.length) {
        currentPageIndex.value = 0
      }
      return
    }

    if (!userNavStore.user_nav.uid) {
      console.warn('[useLivePages] 未登录，跳过拉取页面列表')
      return
    }

    // 轮询请求与手动刷新重叠时直接跳过，避免堆积
    if (silent && pagesRequestInFlight) return

    pagesRequestInFlight = true
    if (!silent) isLoadingPages.value = true
    try {
      // 必须用 /pages/list：`/operation/get_page_info` 只返回**单个**页面的
      // url/title（没有 pages 数组），拿它当列表会让标签条永远为空。
      const response = await WebRtc视频流Service.getPagesListApiV1RpaBrowserControlPagesListPost({
        query: { browser_id: options.browserId() }
      })

      if (response?.code !== 0) {
        if (!silent && response?.code !== CODE_BROWSER_NOT_STARTED) {
          console.warn('[useLivePages] 获取页面列表失败:', response?.msg)
        }
        return
      }

      const pages = (response?.data as PagesListResponse | null)?.pages ?? []
      pageTabs.value = pages.map((page, idx) => {
        // 后端新增的页面级工作流只读状态（SDK 类型暂未生成该字段）
        const workflowRunning =
          (page as typeof page & { workflow_running?: boolean }).workflow_running === true
        return {
          // 索引以后端下发的 index 为准（页面关闭后索引会前移）
          index: typeof page.index === 'number' ? page.index : idx,
          title: typeof page.title === 'string' && page.title ? page.title : `页面 ${idx + 1}`,
          url: typeof page.url === 'string' ? page.url : undefined,
          workflowRunning
        }
      })
      // 当前页越界（原页面被关闭 / 列表变短）时退回第一页，避免切页模型值悬空
      if (currentPageIndex.value >= pageTabs.value.length) {
        currentPageIndex.value = 0
      }
    } catch (error) {
      if (!silent) console.error('[useLivePages] 获取页面列表异常:', error)
    } finally {
      pagesRequestInFlight = false
      if (!silent) isLoadingPages.value = false
    }
  }

  const stopPagesPolling = () => {
    if (typeof window === 'undefined') return
    if (pagesPollTimer !== null) {
      window.clearInterval(pagesPollTimer)
      pagesPollTimer = null
    }
  }

  const startPagesPolling = () => {
    if (typeof window === 'undefined') return
    if (options.readonly() || pagesPollTimer !== null) return
    pagesPollTimer = window.setInterval(() => {
      if (document.hidden) return
      void loadPagesList({ silent: true })
    }, PAGE_POLL_INTERVAL_MS)
  }

  /** 切页 / 建页 / 关页后重建本端流（只有正在直播时才需要） */
  const reconnectIfStreaming = async (wasStreaming: boolean) => {
    if (!wasStreaming) return
    await options.stopStream(true)
    // 用裸 setTimeout 而非 window.setTimeout：SSR / 单测环境可能没有 window
    setTimeout(() => {
      void options.restartStream()
    }, RECONNECT_DELAY_MS)
  }

  /**
   * 通过执行接口发送页面内置动作
   *
   * 统一出口：失败提示在此处收敛（业务码 / 动作 success=false / 网络异常），
   * 调用方只在拿到结果后处理「成功之后的连带动作」（重建流、刷新列表等）。
   */
  const runPageAction = async (
    actionId: PageActionId,
    params: Record<string, unknown>,
    fallbackError: string,
    pageIndex?: number
  ): Promise<ActionResultResponse | null> => {
    try {
      const response = await 执行引擎Service.executeActionApiV1RpaBrowserControlActionsExecutePost({
        query: { browser_id: options.browserId() },
        body: {
          action_id: actionId,
          params,
          ...(typeof pageIndex === 'number' ? { page_index: pageIndex } : {})
        },
        headers: userNavStore.user_header,
        // 失败走非 2xx 响应（如审批拒绝 403），开启 throwOnError 以便 catch 拿到后端 msg
        throwOnError: true
      })

      if (response?.code !== 0) {
        biliMessage.error(response?.msg || fallbackError)
        return null
      }

      const result = response.data as ActionResultResponse | undefined
      if (!result?.success) {
        biliMessage.error(result?.error || fallbackError)
        return null
      }
      return result
    } catch (error) {
      console.error(`[useLivePages] 页面动作 ${actionId} 执行失败:`, error)
      biliMessage.error(t('rpa.networkError'))
      return null
    }
  }

  const handleAddPage = async () => {
    if (!canOperate()) return // 只读：禁止新建页面

    if (!userNavStore.user_nav.uid) {
      biliMessage.warning(t('rpa.pleaseLogin'))
      return
    }

    // 新建后后端会把新页置前，画面要跟着换页 —— 与切页同样需要重建本端流
    const wasStreaming = options.isStreaming.value

    const result = await runPageAction(
      'new_page',
      {},
      t('rpa.newPageFailed')
    )
    if (!result) return

    biliMessage.success(t('rpa.newPageSuccess'))

    // 动作结果回传新页索引：用它同步当前页，避免列表刷新后仍停在旧页
    const createdIndex = (result.data as { page_index?: number } | undefined)?.page_index
    if (typeof createdIndex === 'number') {
      currentPageIndex.value = createdIndex
    }
    await loadPagesList()

    await reconnectIfStreaming(wasStreaming)
  }

  const handleClosePage = async (index: number) => {
    if (!canOperate()) return // 只读：禁止关闭页面

    if (pageTabs.value.length <= 1) {
      biliMessage.warning(t('rpa.atLeastOnePage'))
      return
    }

    if (!userNavStore.user_nav.uid) {
      biliMessage.warning(t('rpa.pleaseLogin'))
      return
    }

    const wasStreaming = options.isStreaming.value
    // 关掉当前页 → 必须换页；关掉当前页之前的页 → 后续索引整体前移，同样要重建
    const closingCurrent = currentPageIndex.value === index
    const shiftsCurrent = index < currentPageIndex.value

    const result = await runPageAction(
      'close_page',
      { page_index: index },
      t('rpa.closePageFailed')
    )
    if (!result) return

    biliMessage.success(t('rpa.closePageSuccess'))
    options.onPageClosed?.(index)
    // 前面少了一页：观看中的那页索引同步 -1，避免重建流时取到隔壁页
    if (shiftsCurrent) currentPageIndex.value -= 1
    await loadPagesList()

    await reconnectIfStreaming(wasStreaming && (closingCurrent || shiftsCurrent))
  }

  const handleSwitchPage = async (index: number) => {
    if (options.readonly()) return // 监管只读：禁止代替用户切换页面
    if (currentPageIndex.value === index) return

    if (!userNavStore.user_nav.uid) {
      biliMessage.warning(t('rpa.pleaseLogin'))
      return
    }

    const wasStreaming = options.isStreaming.value

    const result = await runPageAction(
      'switch_page',
      { page_index: index },
      t('rpa.switchPageFailed')
    )
    if (!result) return

    currentPageIndex.value = index
    await loadPagesList()

    // 正在直播：切页的连带动作 —— 不弹确认框、关旧流静默，只有重连失败才提示
    await reconnectIfStreaming(wasStreaming)
  }

  /**
   * el-tabs 的 tab-click 回调参数是 TabsPaneContext，用其 paneName（即 :name）还原页面索引。
   * 直接声明成 { index: string } 会和 TabsPaneContext（index?: string）类型不兼容。
   */
  const handleTabClick = (pane: { paneName?: string | number }) => {
    const index = Number(pane?.paneName)
    if (!Number.isFinite(index)) return
    void handleSwitchPage(index)
  }

  // ── 浏览器化导航：地址栏跳转 / 前进 / 后退 / 刷新 ──

  const normalizeAddressInput = (raw: string): string => {
    const value = raw.trim()
    if (!value) return ''
    if (
      value.startsWith('http://') ||
      value.startsWith('https://') ||
      value.startsWith('about:')
    ) {
      return value
    }
    return `https://${value.replace(/^\/+/, '')}`
  }

  const runNavigate = async (
    params: Record<string, unknown>,
    fallbackError: string
  ) => {
    if (!canOperate() || isNavigating.value) return
    isNavigating.value = true
    try {
      // 明确指定当前观看页：execute 接口不传 page_index 时默认取第一页
      const result = await runPageAction(
        'navigate',
        params,
        fallbackError,
        currentPageIndex.value
      )
      if (result) {
        // 导航完成后刷新地址栏 / 标签标题
        await loadPagesList({ silent: true })
      }
    } finally {
      isNavigating.value = false
    }
  }

  const handleNavigate = async (address: string) => {
    const url = normalizeAddressInput(address)
    if (!url) return
    await runNavigate({ mode: 'goto', url }, t('rpa.navigateFailed'))
  }

  const handleBack = async () => {
    await runNavigate({ mode: 'back' }, t('rpa.goBackFailed'))
  }

  const handleForward = async () => {
    await runNavigate({ mode: 'forward' }, t('rpa.goForwardFailed'))
  }

  const handleReload = async () => {
    await runNavigate({ mode: 'reload' }, t('rpa.reloadPageFailed'))
  }

  // 页面挂载时会话尚未启动，页面列表拿不到；会话变为「已连接」后重新拉取
  watch(
    options.isSessionConnected,
    (connected) => {
      if (connected) {
        void loadPagesList()
        startPagesPolling()
      } else {
        stopPagesPolling()
      }
    },
    { immediate: true }
  )

  onUnmounted(stopPagesPolling)

  // 只读模式的标签页由监管接口下发，随 props 变化同步
  watch(
    () => options.readonlyPages(),
    () => {
      if (options.readonly()) void loadPagesList()
    }
  )

  return {
    pageTabs,
    currentPage,
    currentPageIndex,
    isLoadingPages,
    isNavigating,
    loadPagesList,
    handleAddPage,
    handleClosePage,
    handleSwitchPage,
    handleTabClick,
    handleNavigate,
    handleBack,
    handleForward,
    handleReload
  }
}
