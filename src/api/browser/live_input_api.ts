import { WebRtc视频流Service } from '@/api/browser/hey-api'
import type { WebRtcInputRequest } from '@/api/browser/hey-api'

/**
 * 直播画面直接交互接口薄封装（点击 / 鼠标移动 / 滚轮 / 键盘输入）
 *
 * 使用 hey-api 生成的 `WebRtc视频流Service`，与其他 WebRTC 接口保持一致；
 * 失败不抛错，由 `useLiveInput` 决定是否提示。
 *
 * 注意：键盘 `text` / `key` 是后端新增的输入类型，当前生成的
 * `WebRtcInputRequest` 类型尚未包含这两个字段，这里用本地类型并在调用时
 * 断言，待 SDK 重新生成后可去掉断言。
 */

export type LiveInputAction = 'move' | 'click' | 'wheel' | 'text' | 'key'

export interface LiveInputBody {
  viewer_id: string
  action: LiveInputAction
  x?: number
  y?: number
  button?: 'left' | 'right' | 'middle'
  click_count?: number
  delta_x?: number
  delta_y?: number
  text?: string
  key?: string
}

export interface LiveInputResponse {
  code?: number
  msg?: string
}

export interface LiveInputSendResult {
  success: boolean
  msg?: string
}

/** 向后端派发一条直播画面输入指令 */
export async function sendLiveInput(
  browserId: string,
  body: LiveInputBody
): Promise<LiveInputSendResult> {
  try {
    const response = (await WebRtc视频流Service.dispatchWebrtcInputApiV1RpaBrowserControlWebrtcInputPost({
      query: { browser_id: browserId },
      body: body as unknown as WebRtcInputRequest
    })) as unknown as LiveInputResponse | undefined

    if (response?.code === 0) {
      return { success: true }
    }
    return { success: false, msg: response?.msg }
  } catch (error) {
    console.warn('[live_input_api] 派发直播画面操作失败:', error)
    return { success: false }
  }
}
