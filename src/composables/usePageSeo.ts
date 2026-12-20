/**
 * 页面级 SEO 覆盖（详情页动态标题 / 描述 / 分享图 / 结构化数据）。
 *
 * 使用场景：`useRouteSeo` 只能拿到路由表里的静态文案，而动态详情页
 * （抽奖卡片详情、第三方抽奖动态详情、动态详情、用户空间）的标题与描述
 * 取决于接口返回的内容——这些页面在拿到数据后调用 `usePageSeo()` 覆盖，
 * 即可让分享卡片与搜索结果展示真实内容。
 *
 * 字段最终由 `useRouteSeo()` 交给 `@nuxtjs/seo`：文案走 `useSeoMeta()`，
 * 结构化数据走 `useSchemaOrg()`（只传节点，不写 `@context` / `@graph`）。
 *
 * 实现要点：
 * - 存的是 **getter 而不是快照**：接口数据异步返回后，`useRouteSeo` 的 computed
 *   重新求值时直接调用 getter，从而自动追踪到页面里的 ref（快照会导致首屏 null
 *   被永久固化）；
 * - **按路由 path 校验归属**：SSR 时同一 Node 进程会串行渲染多个页面，模块级单例
 *   若不加校验会把上一页（如话题列表「当前收录 N 条」）的描述泄漏到 changelog /
 *   disclaimer 等页。这里记录写入时的 route.path，读取时由调用方传入当前 path 比对；
 * - 不能在读取阶段调用 `useNuxtApp()`：unhead 的 title resolver 在 setup 之外求值，
 *   那里没有 Nuxt 实例上下文（会抛 NUXT_E1001）；
 * - 生命周期：顶层 `<keep-alive>` 会缓存页面组件，`onUnmounted` 不一定触发，
 *   故同时监听 `onDeactivated`，保证离开页面后覆盖被清除（否则会串到下一个页面）。
 */
import { onActivated, onDeactivated, onUnmounted, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import type { PageSeo } from '@/config/seo.ts'

type SeoGetter = () => PageSeo | null
interface SeoEntry {
  getter: SeoGetter
  /** 写入覆盖时的路由 path（不含 query），用于跨页校验 */
  path: string
}

/** 当前活跃的页面覆盖（同一时刻只有一个页面生效，读取时按 path 校验） */
let entry: SeoEntry | null = null

/**
 * 供 `useRouteSeo` 读取当前页面覆盖（在 computed 内调用以获得响应式）。
 * @param routePath 当前路由 path；与写入时不一致说明是上一个页面的残留，直接忽略。
 */
export function getPageSeo(routePath?: string): PageSeo | null {
  const current = entry
  if (!current) return null
  if (routePath != null && current.path !== routePath) return null
  try {
    return current.getter()
  } catch {
    // 页面数据未就绪时 getter 可能抛错：SEO 是弱依赖，不能因此打断渲染
    return null
  }
}

/**
 * 在当前页面覆盖 SEO 字段。
 *
 * @param seo 覆盖内容，传 getter（推荐，数据异步返回后自动生效）或 ref。
 */
export function usePageSeo(seo: Ref<PageSeo | null> | (() => PageSeo | null)) {
  const route = useRoute()
  const getter: SeoGetter = typeof seo === 'function' ? seo : () => seo.value
  const own = (): SeoEntry => ({ getter, path: route.path })
  const apply = () => {
    entry = own()
  }
  const clear = () => {
    // 只清理自己写入的覆盖，避免误清下一个页面刚写入的值
    if (entry?.getter === getter) entry = null
  }

  apply()
  onActivated(apply)
  onDeactivated(clear)
  onUnmounted(clear)
}
