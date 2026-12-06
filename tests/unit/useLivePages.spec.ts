import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useLivePages } from '@/composables/useLivePages'

/**
 * 直播标签页 composable 测试（mock 掉 API / store / 提示）。
 *
 * 关注点：
 * 1. 页面列表必须走 `/pages/list` 并读 `data.pages`（曾经误用只返回单页信息的
 *    `/operation/get_page_info`，导致标签条永远为空）；
 * 2. 新建 / 关闭 / 切换页面统一走执行接口 `/actions/execute` 的内置动作
 *    （`new_page` / `close_page` / `switch_page`），不再调用已下线的页面专用路由；
 * 3. 新建页面后当前页跟随动作结果回传的 `page_index`；
 * 4. 切页 / 建页在直播中会重建本端流。
 */

const getPagesList = vi.fn()
const executeAction = vi.fn()
const successMock = vi.fn()
const errorMock = vi.fn()
const warningMock = vi.fn()

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key })
}))

vi.mock('@/stores/user_nav', () => ({
  useUserNavStore: () => ({ user_nav: { uid: '1' } })
}))

vi.mock('@/utils/message', () => ({
  default: {
    success: (...args: unknown[]) => successMock(...args),
    error: (...args: unknown[]) => errorMock(...args),
    warning: (...args: unknown[]) => warningMock(...args)
  }
}))

vi.mock('@/api/browser/hey-api', () => ({
  WebRtc视频流Service: {
    getPagesListApiV1RpaBrowserControlPagesListPost: (...args: unknown[]) =>
      getPagesList(...args)
  },
  执行引擎Service: {
    executeActionApiV1RpaBrowserControlActionsExecutePost: (...args: unknown[]) =>
      executeAction(...args)
  }
}))

const pagesResponse = (
  pages: Array<{ index: number; url: string; title: string }>
) => ({
  code: 0,
  msg: 'ok',
  data: { pages, pages_count: pages.length }
})

/** 动作执行成功响应（`data` 为动作自己的结果体） */
const actionOk = (data: Record<string, unknown> = {}) => ({
  code: 0,
  msg: 'ok',
  data: { success: true, data }
})

/** 业务码失败响应（HTTP 层成功、code 非 0） */
const actionBusinessFail = (msg: string) => ({ code: 500, msg, data: null })

/** 动作本身失败（code=0 但 success=false） */
const actionFail = (error: string) => ({
  code: 0,
  msg: 'ok',
  data: { success: false, error }
})

/** 取出最近一次 execute 请求的动作参数 */
function lastExecuteBody() {
  const calls = executeAction.mock.calls
  const last = calls[calls.length - 1]?.[0] as
    | { body?: { action_id?: string; params?: Record<string, unknown> } }
    | undefined
  return last?.body
}

function createPages(options: { streaming?: boolean; readonly?: boolean } = {}) {
  const pageIndex = ref(0)
  const isStreaming = ref(options.streaming ?? false)
  const stopStream = vi.fn().mockResolvedValue(undefined)
  const restartStream = vi.fn().mockResolvedValue(undefined)
  const pages = useLivePages({
    browserId: () => '9007199254740993',
    pageIndex,
    readonly: () => options.readonly ?? false,
    readonlyPages: () => undefined,
    isStreaming,
    isSessionConnected: ref(true),
    restartStream,
    stopStream
  })
  return { pages, pageIndex, isStreaming, stopStream, restartStream }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useLivePages · 页面列表', () => {
  it('走 /pages/list 并按下发的 index / title / url 生成标签', async () => {
    getPagesList.mockResolvedValue(
      pagesResponse([
        { index: 0, url: 'https://www.bilibili.com/', title: '哔哩哔哩' },
        { index: 1, url: 'about:blank', title: '' }
      ])
    )
    const { pages } = createPages()

    await pages.loadPagesList()

    expect(getPagesList).toHaveBeenCalledWith({
      query: { browser_id: '9007199254740993' }
    })
    expect(pages.pageTabs.value).toEqual([
      { index: 0, title: '哔哩哔哩', url: 'https://www.bilibili.com/' },
      { index: 1, title: '页面 2', url: 'about:blank' }
    ])
  })

  it('后端返回失败时保留原有标签（不抛错、不清空）', async () => {
    getPagesList.mockResolvedValueOnce(pagesResponse([{ index: 0, url: 'a', title: 'A' }]))
    const { pages } = createPages()
    await pages.loadPagesList()

    getPagesList.mockResolvedValueOnce({ code: 500, msg: 'boom', data: null })
    await pages.loadPagesList()

    expect(pages.pageTabs.value).toHaveLength(1)
    expect(pageTabsTitle(pages)).toBe('A')
  })

  it('当前页越界时回退到第一页', async () => {
    getPagesList.mockResolvedValue(pagesResponse([{ index: 0, url: 'a', title: 'A' }]))
    const { pages, pageIndex } = createPages()
    pageIndex.value = 2

    await pages.loadPagesList()

    expect(pageIndex.value).toBe(0)
  })
})

describe('useLivePages · 新建页面', () => {
  it('通过 execute 发送 new_page，当前页跟随动作回传的 page_index', async () => {
    getPagesList
      .mockResolvedValueOnce(pagesResponse([{ index: 0, url: 'a', title: 'A' }]))
      .mockResolvedValueOnce(
        pagesResponse([
          { index: 0, url: 'a', title: 'A' },
          { index: 1, url: 'about:blank', title: 'B' }
        ])
      )
    executeAction.mockResolvedValue(actionOk({ page_index: 1, page_count: 2 }))

    const { pages, pageIndex } = createPages()
    await pages.loadPagesList()
    await pages.handleAddPage()

    expect(lastExecuteBody()).toEqual({
      action_id: 'new_page',
      params: {}
    })
    expect(pages.pageTabs.value).toHaveLength(2)
    expect(pageIndex.value).toBe(1)
  })

  it('业务码失败只提示，不动列表', async () => {
    getPagesList.mockResolvedValue(pagesResponse([{ index: 0, url: 'a', title: 'A' }]))
    executeAction.mockResolvedValue(actionBusinessFail('open failed'))

    const { pages } = createPages()
    await pages.loadPagesList()
    await pages.handleAddPage()

    expect(errorMock).toHaveBeenCalledWith('open failed')
    expect(pages.pageTabs.value).toHaveLength(1)
  })

  it('动作 success=false 时用动作错误提示', async () => {
    getPagesList.mockResolvedValue(pagesResponse([{ index: 0, url: 'a', title: 'A' }]))
    executeAction.mockResolvedValue(actionFail('页面数已达上限 2（当前 2）'))

    const { pages } = createPages()
    await pages.loadPagesList()
    await pages.handleAddPage()

    expect(errorMock).toHaveBeenCalledWith('页面数已达上限 2（当前 2）')
  })
})

describe('useLivePages · 关闭页面', () => {
  it('通过 execute 发送 close_page，并同步本端页索引', async () => {
    getPagesList
      .mockResolvedValueOnce(
        pagesResponse([
          { index: 0, url: 'a', title: 'A' },
          { index: 1, url: 'b', title: 'B' }
        ])
      )
      .mockResolvedValueOnce(pagesResponse([{ index: 0, url: 'a', title: 'A' }]))
    executeAction.mockResolvedValue(actionOk({ page_index: 1, closed: true }))

    const { pages, pageIndex } = createPages()
    pageIndex.value = 1
    await pages.loadPagesList()
    await pages.handleClosePage(1)

    expect(lastExecuteBody()).toEqual({
      action_id: 'close_page',
      params: { page_index: 1 }
    })
    expect(pages.pageTabs.value).toHaveLength(1)
  })

  it('只剩一页时直接提示，不发请求', async () => {
    getPagesList.mockResolvedValue(pagesResponse([{ index: 0, url: 'a', title: 'A' }]))

    const { pages } = createPages()
    await pages.loadPagesList()
    await pages.handleClosePage(0)

    expect(executeAction).not.toHaveBeenCalled()
    expect(warningMock).toHaveBeenCalledWith('rpa.atLeastOnePage')
  })
})

describe('useLivePages · 切换页面', () => {
  it('通过 execute 发送 switch_page，直播中重建流', async () => {
    getPagesList.mockResolvedValue(
      pagesResponse([
        { index: 0, url: 'a', title: 'A' },
        { index: 1, url: 'b', title: 'B' }
      ])
    )
    executeAction.mockResolvedValue(actionOk({ page_index: 1 }))

    vi.useFakeTimers()
    try {
      const { pages, pageIndex, stopStream, restartStream } = createPages({ streaming: true })
      await pages.loadPagesList()
      await pages.handleSwitchPage(1)

      expect(lastExecuteBody()).toEqual({
        action_id: 'switch_page',
        params: { page_index: 1 }
      })
      expect(pageIndex.value).toBe(1)
      expect(stopStream).toHaveBeenCalledTimes(1)
      expect(restartStream).not.toHaveBeenCalled()
      vi.runAllTimers()
      expect(restartStream).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('未直播时切页不碰流', async () => {
    getPagesList.mockResolvedValue(
      pagesResponse([
        { index: 0, url: 'a', title: 'A' },
        { index: 1, url: 'b', title: 'B' }
      ])
    )
    executeAction.mockResolvedValue(actionOk({ page_index: 1 }))

    const { pages, pageIndex, stopStream } = createPages()
    await pages.loadPagesList()
    await pages.handleSwitchPage(1)

    expect(pageIndex.value).toBe(1)
    expect(stopStream).not.toHaveBeenCalled()
  })

  it('切换失败保持原页', async () => {
    getPagesList.mockResolvedValue(
      pagesResponse([
        { index: 0, url: 'a', title: 'A' },
        { index: 1, url: 'b', title: 'B' }
      ])
    )
    executeAction.mockResolvedValue(actionBusinessFail('switch failed'))

    const { pages, pageIndex } = createPages()
    await pages.loadPagesList()
    await pages.handleSwitchPage(1)

    expect(pageIndex.value).toBe(0)
    expect(errorMock).toHaveBeenCalledWith('switch failed')
  })
})

/** 取第一个标签的标题（避免测试里重复写索引） */
function pageTabsTitle(pages: ReturnType<typeof useLivePages>): string {
  return pages.pageTabs.value[0]?.title ?? ''
}
