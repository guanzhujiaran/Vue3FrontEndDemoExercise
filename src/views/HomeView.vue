<script setup lang="ts">
import { ref, computed, inject, onUnmounted, type Component, type Directive } from 'vue'
import { useI18n } from 'vue-i18n'
import { useJwtStore } from '@/stores/jwt_token'
import biliMessage, { ElMessageBox } from '@/utils/message'
import { CoffeeCup, MagicStick, Monitor, VideoCamera, Timer } from '@element-plus/icons-vue'
import SubmitFeedbackModal from '@/components/lottery_data/bili_data/SubmitFeedbackModal.vue'
import HomeLatestComments from '@/components/home/HomeLatestComments.vue'
import HomeLotteryStats from '@/components/home/HomeLotteryStats.vue'
import HomeDataReports from '@/components/home/HomeDataReports.vue'
import LotteryGuidePanel from '@/components/editorial/LotteryGuidePanel.vue'
import UpcomingLotteryMarquee from '@/components/lottery_data/bili_data/UpcomingLotteryMarquee.vue'
import HotLotteryList from '@/components/lottery_data/bili_data/HotLotteryList.vue'
import { openGlobalLoginModalKey } from '@/models/inject/inject_type.ts'
import { KeysEnum, useInject } from '@/models/base/provide_model.ts'
import type { UserNavModel } from '@/models/user/user_model.ts'
import { RouteName } from '@/models/router'
import router from '@/router'
import { onSpaLinkClick } from '@/utils/PageOpen/spaLink.ts'
import { useHydrated } from '@/composables/useHydrated'
const { t } = useI18n()
const goTo = (path: string) => router.push(path)
const jwtStore = useJwtStore()
const openGlobalLoginModal = inject(openGlobalLoginModalKey, () => { })

const biliUser = useInject(KeysEnum.BiliUser) as Ref<UserNavModel>
// 登录态来自 persist(localStorage)，SSR/预渲染阶段为空；用 isHydrated 让两端首帧
// 都按「未登录」渲染，挂载后再按真实登录态更新，避免首屏按钮在两端渲染不一致导致的
// Hydration mismatch。
const isHydrated = useHydrated()
const isLoggedIn = computed(() => isHydrated.value && !!biliUser.value.uid)

// 首页"提交反馈"按钮弹窗
const feedbackModalRef = ref<InstanceType<typeof SubmitFeedbackModal> | null>(null)

// ============ 滚动渐进出现（进入视口后淡入上浮，只播放一次） ============
/**
 * 首页改为自然滚动后，各板块用 IntersectionObserver 做渐进式出现：
 * - 初始隐藏态由指令在挂载后添加，SSR / 预渲染输出的内容默认可见，不影响首屏与 SEO；
 * - 视口判定使用默认根（首页滚动发生在 el-scrollbar 内部，元素在视口中被祖先裁切，
 *   IntersectionObserver 会按实际可见区域计算），露头 10% 即触发，播放后取消观察；
 * - 绑定值为毫秒延迟，用于同组元素错峰出现。
 */
let revealObserver: IntersectionObserver | null = null

function ensureRevealObserver(): IntersectionObserver | null {
  if (revealObserver) return revealObserver
  if (typeof IntersectionObserver === 'undefined') return null
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('home-reveal--in')
        revealObserver?.unobserve(entry.target)
      }
    },
    { threshold: 0, rootMargin: '0px 0px -10% 0px' }
  )
  return revealObserver
}

const vReveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    el.classList.add('home-reveal')
    if (binding.value) el.style.setProperty('--reveal-delay', `${binding.value}ms`)
    // 系统开启「减少动态效果」时直接呈现，不做位移与淡入
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add('home-reveal--in')
      return
    }
    ensureRevealObserver()?.observe(el)
  },
  unmounted(el) {
    revealObserver?.unobserve(el)
  }
}

onUnmounted(() => {
  revealObserver?.disconnect()
  revealObserver = null
})

function goToRpaConsole() {
  void router.push({ name: RouteName.RPA_BROWSER })
}

/** RPA 板块卖点 */
interface RpaHighlight {
  title: string
  desc: string
  icon: Component
}

const rpaHighlights: RpaHighlight[] = [
  { title: '重复执行 0 token', desc: '执行引擎不调用模型，同一流程跑多少次都不产生 token 消耗。', icon: Timer },
  { title: '可视化编排', desc: '动作拖拽到画布填参数，支持条件分支与循环。', icon: MagicStick },
  { title: '真实浏览器执行', desc: '跑在独立指纹实例里，代理与版本各自配置、互不干扰。', icon: Monitor },
  { title: '实时视频流观测', desc: '执行画面实时回传，卡在哪一步直接看画面。', icon: VideoCamera }
]

// 处理登录按钮点击
const handleLoginClick = () => {
  openGlobalLoginModal()
}

// 处理登出按钮点击
const handleLogoutClick = () => {
  ElMessageBox.confirm(t('home.logoutConfirm'), t('home.logoutTitle'), {
    confirmButtonText: t('common.confirm'),
    cancelButtonText: t('common.cancel'),
    type: 'warning',
    lockScroll: false
  })
    .then(() => {
      jwtStore.delete_jwt_token()
      biliUser.value = {
        uid: '',
        user_name: '',
        role: '',
        face: null,
        email: '',
        level_info: {
          current_exp: '',
          current_level: '',
          current_min: '',
          next_exp: ''
        }
      }
      biliMessage.success(t('home.logoutSuccess'))
    })
    .catch(() => { })
}

</script>

<template>
  <div class="home-view relative">
    <!-- 板块 1：首屏横幅 -->
    <section
      class="home-hero relative flex flex-col justify-center overflow-hidden bg-gradient-hero-primary px-5 pb-24 pt-20 text-center text-white">
      <!-- 半透明遮罩层提升文字可读性 -->
      <div class="absolute inset-0 bg-linear-to-b from-black/20 via-transparent to-black/30"></div>
      <!-- 装饰性光晕 -->
      <div class="pointer-events-none absolute -left-20 -top-20 h-80 w-80 rounded-full bg-white/10 blur-3xl"></div>
      <div class="pointer-events-none absolute -bottom-20 -right-20 h-80 w-80 rounded-full bg-white/10 blur-3xl">
      </div>

      <div class="home-hero__content relative z-10 mx-auto max-w-3xl">
        <el-text v-reveal class="mb-3 block text-5xl font-bold tracking-tight drop-shadow-lg md:text-6xl"
          tag="h1">BiliExplosion</el-text>
        <el-text v-reveal="80" class="mb-8 block text-shadow-text-primary text-lg opacity-90 md:text-xl" tag="p">{{
          t('home.slogan')
        }}</el-text>
        <div v-reveal="140" class="flex flex-wrap justify-center gap-3">
          <el-button type="primary" size="large" @click="handleLoginClick" v-if="!isLoggedIn" class="shadow-lg!">
            <el-icon class="el-icon--left">
              <User />
            </el-icon>
            {{ t('home.loginNow') }}
          </el-button>
          <el-button type="primary" size="large" @click="router.push('/app/lot-data/bili-data/official')" v-else
            class="shadow-lg!">
            <el-icon class="el-icon--left">
              <DataAnalysis />
            </el-icon>
            {{ t('home.viewLottery') }}
          </el-button>
          <el-button type="info" size="large" @click="feedbackModalRef?.openDialog()" class="shadow-lg!">
            <el-icon class="el-icon--left">
              <ChatSquare />
            </el-icon>
            {{ t('home.submitFeedback') }}
          </el-button>
        </div>
        <el-text v-reveal="220" class="home-hero__identity mt-6 block text-sm leading-relaxed text-shadow-text-primary"
          tag="p">
          {{ t('home.identityNotice') }}
        </el-text>
      </div>

      <!-- 站点访问量统计（count.getloli.com 计数器图片）：固定在首屏底部，不单独占一个板块 -->
      <footer class="site-visit-counter absolute inset-x-0 bottom-0 border-t border-white/20 py-1.5 text-center">
        <img class="site-visit-counter__img inline-block h-12 w-auto align-middle"
          src="https://count.getloli.com/@BiliExplosion?theme=eva&padding=7&offset=0&align=top&scale=1.0&pixelated=1&darkmode=auto"
          alt="BiliExplosion 站点访问量" referrerpolicy="no-referrer" />
      </footer>
    </section>

    <!-- 板块 2：即将开奖 + 热门抽奖 -->
    <section class="home-lottery mx-5 mt-10 lg:mx-10 lg:mt-14">
      <div class="home-lottery-panels grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div v-reveal class="home-lottery-panels__upcoming rounded-lg border border-border-light bg-bg p-4 lg:col-span-2">
          <UpcomingLotteryMarquee />
        </div>
        <!-- 大屏下右栏不再绝对定位：行高由两栏中更高的一栏决定，热门抽奖卡片 + 分页自然撑开，不用内部滚动即可一屏看完；
             左栏在网格里默认拉伸，会与右栏保持等高 -->
        <div v-reveal="120" class="home-lottery-panels__hot relative min-h-0 rounded-lg border border-border-light bg-bg">
          <div class="home-lottery-panels__hot-inner h-full p-4">
            <HotLotteryList :page-size="6" />
          </div>
        </div>
      </div>
    </section>

    <!-- 板块 3：抽奖数据概览 -->
    <section class="home-stats mt-8 flex flex-col lg:mt-10">
      <HomeLotteryStats v-reveal />
    </section>

    <!-- 板块 4：数据报告（最近几期，随预渲染 HTML 下发真实内容与详情链接，便于检索收录） -->
    <section class="home-reports mt-8 flex flex-col lg:mt-10">
      <HomeDataReports v-reveal />
    </section>

    <!-- 板块 5：最新评论 -->
    <section class="home-comments mt-8 flex flex-col lg:mt-10">
      <HomeLatestComments v-reveal />
    </section>

    <!-- 板块 6：RPA 浏览器介绍（入口指向独立的 RPA 功能页） -->
    <section class="home-rpa mx-5 mt-10 lg:mx-10 lg:mt-14">
      <div v-reveal
        class="home-rpa__card relative overflow-hidden rounded-3xl border border-border-lighter bg-bg-secondary px-6 py-10 lg:px-12 lg:py-14">
        <div class="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/10 blur-3xl">
        </div>
        <div class="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div class="home-rpa__body flex flex-col items-start gap-4">
            <el-tag class="home-rpa__badge" type="primary" effect="light" size="large" round>RPA 浏览器</el-tag>
            <el-text class="home-rpa__title m-0 block text-3xl font-bold leading-tight text-text-primary" tag="h2">
              把重复操作变成可复用的工作流
            </el-text>
            <el-text class="home-rpa__desc block text-sm leading-7 text-text-regular" tag="p">
              可视化拖拽编排 + 真实浏览器执行 + 实时视频流观测 + 定时调度与运行记录。执行引擎全程不调用大模型，同一流程跑第 1
              次和第 100 次 token 消耗都是 0；只有你显式加入的 LLM 动作才会请求模型。
            </el-text>
            <div class="home-rpa__actions mt-2 flex flex-wrap items-center gap-3">
              <router-link v-slot="{ href, navigate }" custom :to="{ name: RouteName.RPA_INTRO }">
                <el-button class="home-rpa__intro" tag="a" type="primary" size="large" :href="href"
                  @click="onSpaLinkClick($event, navigate)">
                  了解 RPA 功能
                </el-button>
              </router-link>
              <el-button class="home-rpa__console" size="large" @click="goToRpaConsole">进入 RPA 控制台</el-button>
            </div>
          </div>
          <ul class="home-rpa__highlights grid grid-cols-1 gap-3 sm:grid-cols-2">
            <li v-for="item in rpaHighlights" :key="item.title"
              class="home-rpa__highlight flex flex-col gap-1 rounded-xl border border-border-light bg-bg p-4">
              <div class="flex items-center gap-2">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light-9 text-primary">
                  <el-icon :size="16">
                    <component :is="item.icon" />
                  </el-icon>
                </span>
                <el-text class="text-sm font-semibold text-text-primary" tag="span">{{ item.title }}</el-text>
              </div>
              <el-text class="block text-xs leading-5 text-text-secondary" tag="p">{{ item.desc }}</el-text>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- 板块 7：原创数据说明（帮助访客与审核者理解本站口径，随静态 HTML 下发） -->
    <section class="home-editorial mx-5 mt-10 lg:mx-10 lg:mt-14">
      <LotteryGuidePanel v-reveal category="home" />
    </section>

    <!-- 页脚 -->
    <footer class="home-footer mt-12 border-t border-border-lighter bg-fill-light/50 lg:mt-16">
      <div v-reveal class="mx-auto max-w-6xl px-5 py-8">
        <div class="grid grid-cols-2 gap-6 sm:gap-8 lg:grid-cols-12">
          <!-- 关于我：品牌信息区，窄屏占满两列 -->
          <div class="col-span-2 lg:col-span-5">
            <div class="mb-3 flex items-center gap-2">
              <div class="flex h-8 w-8 items-center justify-center rounded-lg text-white bg-gradient-hero-primary">
                <el-icon :size="18">
                  <CoffeeCup />
                </el-icon>
              </div>
              <el-text class="m-0 block text-lg font-bold tracking-tight" tag="h3">BiliExplosion</el-text>
            </div>
            <el-text class="block text-sm leading-7 text-text-regular">
              {{ t('home.aboutDesc') }}
            </el-text>
          </div>
          <!-- 快速链接 -->
          <div class="lg:col-span-3">
            <el-text class="mb-4 block text-base font-semibold" tag="h3">{{ t('home.quickLinks') }}</el-text>
            <ul class="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
              <li>
                <el-link
                  class="home-footer__link text-sm! text-text-regular! no-underline transition-colors hover:text-primary!"
                  href="/app/user-center" @click="onSpaLinkClick($event, () => goTo('/app/user-center'))">
                  {{ t('home.linkBrowserMgmt') }}
                </el-link>
              </li>
              <li>
                <el-link
                  class="home-footer__link text-sm! text-text-regular! no-underline transition-colors hover:text-primary!"
                  href="/app/lot-data/bili-data/official"
                  @click="onSpaLinkClick($event, () => goTo('/app/lot-data/bili-data/official'))">
                  {{ t('home.linkLottery') }}
                </el-link>
              </li>
              <li>
                <el-link
                  class="home-footer__link text-sm! text-text-regular! no-underline transition-colors hover:text-primary!"
                  href="/app/lot-data/bili-data/report"
                  @click="onSpaLinkClick($event, () => goTo('/app/lot-data/bili-data/report'))">
                  数据报告
                </el-link>
              </li>
              <li>
                <el-link
                  class="home-footer__link text-sm! text-text-regular! no-underline transition-colors hover:text-primary!"
                  href="/app/rpa-intro" @click="onSpaLinkClick($event, () => goTo('/app/rpa-intro'))">
                  RPA 功能介绍
                </el-link>
              </li>
              <li>
                <el-link
                  class="home-footer__link text-sm! text-text-regular! no-underline transition-colors hover:text-primary!"
                  href="/app/about" @click="onSpaLinkClick($event, () => goTo('/app/about'))">
                  关于我们
                </el-link>
              </li>
              <li>
                <el-link
                  class="home-footer__link text-sm! text-text-regular! no-underline transition-colors hover:text-primary!"
                  href="/app/disclaimer" @click="onSpaLinkClick($event, () => goTo('/app/disclaimer'))">
                  {{ t('home.linkDisclaimer') }}
                </el-link>
              </li>
              <li>
                <el-link
                  class="home-footer__link text-sm! text-text-regular! no-underline transition-colors hover:text-primary!"
                  href="/app/privacy-policy" @click="onSpaLinkClick($event, () => goTo('/app/privacy-policy'))">
                  {{ t('home.linkPrivacy') }}
                </el-link>
              </li>
            </ul>
          </div>
          <!-- 联系我 -->
          <div class="lg:col-span-4">
            <el-text class="mb-4 block text-base font-semibold" tag="h3">{{ t('home.contactMe') }}</el-text>
            <div class="flex items-center gap-2 text-sm text-text-regular">
              <el-icon :size="15" class="shrink-0 text-text-secondary">
                <Message />
              </el-icon>
              <span class="break-all">guanzhujiaran2022@163.com</span>
            </div>
            <el-text class="mt-3 block text-sm leading-6 text-text-secondary" tag="p">
              {{ t('home.contactNote') }}
            </el-text>
          </div>
        </div>
        <div
          class="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border-lighter pt-6 sm:flex-row">
          <el-text class="text-xs text-text-secondary" tag="p">&copy; 2025 BiliExplosion. All rights reserved.</el-text>
          <el-text class="text-xs text-text-secondary" tag="p">Made with ❤ by 斯卡蒂天下第一T_T</el-text>
        </div>
      </div>
      <!-- 全站身份声明：页面含 B 站（第一方）品牌时，Google「第三方服务规范」要求 -->
      <div
        class="site-identity-notice flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-warning-light-8 bg-warning-light-9 px-3 py-1.5 text-center">
        <el-text class="site-identity-notice__text text-xs leading-relaxed text-text-regular" tag="span">
          BiliExplosion 是独立运营的非官方第三方数据工具，与哔哩哔哩（bilibili）无隶属或授权关系；本站账号登录不是 B 站登录，本站不索取 B 站账号、密码或 Cookie。
        </el-text>
        <el-link class="site-identity-notice__link text-xs! no-underline hover:underline" href="/app/disclaimer"
          @click="onSpaLinkClick($event, () => goTo('/app/disclaimer'))">
          了解详情
        </el-link>
      </div>
    </footer>

    <!-- 首页"提交反馈"弹窗，由顶部按钮触发，不渲染内置按钮 -->
    <SubmitFeedbackModal ref="feedbackModalRef" :show-trigger="false" source="首页" />
  </div>
</template>
