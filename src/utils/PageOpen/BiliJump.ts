import { isMobileDevice } from '@/utils/Browser/useDeviceDetect.ts'
import { openExternalLink } from '@/utils/PageOpen/linkPolicy'

const is_mobile = isMobileDevice()
export const gotoBiliUserSpace = (uid: number | string | undefined) => {
  if (uid) {
    if (is_mobile === 1) {
      openExternalLink(`https://space.bilibili.com/${uid}`)
    } else {
      openExternalLink(`bilibili://space/${uid}`)
    }
  }
}
export const gotoOpusDynamic = (dynamic_id: string | number | undefined) => {
  if (dynamic_id) {
    if (is_mobile === 1) {
      openExternalLink(`https://www.bilibili.com/opus/${dynamic_id}`)
    } else {
      openExternalLink(`bilibili://opus/detail/${dynamic_id}`)
    }
  }
}

/**
 * 直播间跳转地址：移动端走 B 站 App schema（bilibili://live/{roomId}），
 * 桌面端走 H5 直播页。SSR 下 isMobileDevice() 返回桌面地址，避免 hydration 属性不匹配。
 */
export const getBiliLiveRoomUrl = (roomId: number | string | undefined | null) => {
  if (!roomId) return ''
  return isMobileDevice() === 2
    ? `bilibili://live/${roomId}`
    : `https://live.bilibili.com/${roomId}`
}

export const gotoBiliLiveRoom = (roomId: number | string | undefined | null) => {
  const url = getBiliLiveRoomUrl(roomId)
  if (url) openExternalLink(url)
}

export const getBiliUserSpaceUrl = (uid: number | string | undefined | null) => {
  if (!uid) return ''
  return is_mobile == 2
    ? `bilibili://space/${uid}?defaultTab=dynamic`
    : `https://space.bilibili.com/${uid}/dynamic`
}
export const getBiliOpusUrl = (dynid: number | string | undefined) => {
  if (!dynid) return ''
  return is_mobile == 2
    ? `bilibili://opus/detail/${dynid}`
    : `https://www.bilibili.com/opus/${dynid}`
}
export const getDirectUrl = (url: string | undefined) => {
  if (!url) return ''
  return url
}
export const getBiliLotteryResultUrl = (
  business_id: number | string | undefined | null,
  business_type: number | string | undefined | null
) => {
  if (!business_id || !business_type) return ''
  let ret_url = `https://www.bilibili.com/h5/lottery/result?business_id=${business_id}&business_type=${business_type}`
  switch (business_type) {
    case 1:
      return getBiliOpusUrl(business_id)
  }

  return is_mobile == 2 ? getDirectUrl(ret_url) : ret_url
}
