<template>
    <!-- 外层留白由 App.vue el-main 统一提供（mx-6 mt-3 pb-4）；
         AutoHeightContainer 的 bottomOffset=16 与 el-main pb-4 对应 -->
    <flex-container class="bili-side-nav-layout">
        <!-- 场景高度由 AutoHeightContainer 按自身位置测量（窗口高 - 自身 top - 底部留白），
             滚动交给布局内部实现，外侧 main 不被内容撑开 -->
        <AutoHeightContainer class="bili-side-nav-layout__body flex-auto flex flex-col min-w-0">
            <!-- 三段式之「顶部」：header 横跨全宽，宽度与下方左右两栏总宽一致 -->
            <el-header
                class="bili-side-nav-layout__header flex items-center justify-between rounded-lg bg-bg px-6 py-0 mb-1 shrink-0">
                <!-- 窄屏：左侧菜单收进 header 左侧，以单个图标承载展开 / 收起 -->
                <div class="bili-side-nav-layout__heading flex min-w-0 flex-1 items-center gap-1">
                    <el-button v-if="isNarrow" class="bili-side-nav-layout__menu-trigger -ml-2" text
                        :icon="Menu" :title="mobileNavOpen ? '收起菜单' : '展开菜单'"
                        :aria-expanded="mobileNavOpen" @click="toggleMobileNav" />
                    <h1 class="bili-side-nav-layout__title truncate text-base font-bold">{{ pageTitle }}</h1>
                </div>
                <slot name="header-extra" />
            </el-header>

            <!-- 三段式之「左栏 / 右栏」：窄屏时左栏收成 header 图标，展开后以抽屉形式覆盖内容 -->
            <div class="bili-side-nav-layout__columns relative flex min-h-0 flex-1 items-stretch"
                :class="{ 'overflow-hidden': isNarrow }">
                <div v-if="isNarrow && mobileNavOpen"
                    class="bili-side-nav-layout__backdrop absolute inset-0 z-20 bg-black/30" aria-hidden="true"
                    @click="closeMobileNav" />
                <el-aside width="auto" class="bili-side-nav-layout__aside overflow-hidden"
                    :class="isNarrow
                        ? [
                            'absolute inset-y-0 left-0 z-30',
                            navSlideEnabled ? 'transition-transform duration-300 ease-out' : 'transition-none',
                            mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
                        ]
                        : 'mr-1 h-full'">
                    <!-- 菜单列滚动：el-scrollbar 承接纵向滚动（EP 的 wrap 自带 overflow:auto），
                         这里只需隐藏原生滚动条与横向条，避免菜单项增多时出现浏览器原生滚动条 -->
                    <el-scrollbar
                        class="bili-side-nav-layout__nav-scroll h-full [&_.el-scrollbar__wrap]:overflow-y-auto [&_.el-scrollbar__wrap]:scrollbar-none [&_.el-scrollbar__wrap::-webkit-scrollbar]:h-0 [&_.el-scrollbar__wrap::-webkit-scrollbar]:w-0 [&_.el-scrollbar__bar.is-horizontal]:hidden!"
                        view-class="h-full">
                        <el-menu :default-active="activeIndex" :collapse="menuCollapsed" :collapse-transition="false"
                            :popper-class="menuCollapsed ? 'bili-side-nav-layout__popper--hidden hidden!' : ''"
                            class="bili-side-nav-layout__nav min-h-full overflow-x-hidden border-r rounded-lg! py-4 origin-left will-change-[width,transform] transition-[width] duration-420 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                            :class="[
                                menuCollapsed ? 'w-16' : 'w-52',
                                isNarrow ? 'bg-bg' : 'bg-bg/50',
                                { 'animate-sidenav-jelly': isCollapsing }
                            ]" @select="handleSelect" @animationend="onJellyEnd">
                            <!-- 折叠/展开切换：逻辑内置，按钮内容分两个具名插槽（展开态具体内容 / 折叠态 icon）。
                                 窄屏下菜单已收进 header，由 header 图标控制显隐，不再渲染内部折叠按钮。 -->
                            <div v-if="collapsible && !isNarrow"
                                class="bili-side-nav-layout__collapse-row flex justify-center pb-3 cursor-pointer"
                                :class="{ 'animate-sidenav-wobble': isWobbling }" title="折叠 / 展开菜单" @click="toggleCollapse"
                                @animationend="onWobbleEnd">
                                <slot v-if="!collapsed" name="collapse-expanded" :collapsed="false">
                                    <el-button class="bili-side-nav-layout__collapse-btn" text :icon="Fold" title="收起菜单" />
                                </slot>
                                <slot v-else name="collapse-collapsed" :collapsed="true">
                                    <el-button class="bili-side-nav-layout__collapse-btn" text :icon="Expand"
                                        title="展开菜单" />
                                </slot>
                            </div>
                            <template v-for="group in navGroups" :key="group.title">
                                <div v-if="group.title"
                                    class="bili-side-nav-layout__group-title px-4 py-2 text-xs text-text-placeholder"
                                    :class="{ 'bili-side-nav-layout__group-title--collapsed text-center px-0': menuCollapsed }">
                                    {{ menuCollapsed ? (group.shortTitle ?? group.title) : group.title }}
                                </div>
                                <el-menu-item v-for="item in group.items" :key="item.name" :index="item.name"
                                    class="bili-side-nav-layout__nav-item mb-3 last:mb-0"
                                    :class="menuCollapsed
                                        ? 'bili-side-nav-layout__nav-item--collapsed flex-col justify-center'
                                        : 'bili-side-nav-layout__nav-item--expanded h-7 text-lg [&_.el-tooltip__trigger_.el-icon]:mr-2'">
                                    <!-- 折叠态（小图标模式）悬浮显示菜单项完整标题；展开态禁用 tooltip（标题已横排展示）。
                                        注意：el-tooltip 只包裹图标，不能包裹 el-menu-item 本身——后者渲染为 <li>，
                                        被 el-tooltip 的 <span> 包裹会导致浏览器把 <li> 移出触发器，破坏菜单结构。 -->
                                    <el-tooltip :content="item.title" placement="right" :disabled="!menuCollapsed"
                                        :show-after="150" popper-class="bili-side-nav-layout__tooltip">
                                        <el-icon>
                                            <component :is="item.icon" />
                                        </el-icon>
                                    </el-tooltip>
                                    <template #title>
                                        <div v-if="!menuCollapsed" class="flex w-full items-center">
                                            <span class="bili-side-nav-layout__nav-text flex-1 truncate text-lg">{{
                                                item.title
                                            }}</span>
                                            <el-badge v-if="item.badge && (item.badgeValue ?? 0) > 0"
                                                :value="item.badgeValue ?? 0" :max="99" type="danger" class="mr-8" />
                                        </div>
                                    </template>
                                </el-menu-item>
                            </template>
                        </el-menu>
                    </el-scrollbar>
                </el-aside>

                <el-container
                    class="bili-side-nav-layout__main flex-1 min-w-0 bg-bg rounded-lg origin-right will-change-transform"
                    :class="{ 'animate-sidenav-content-jelly': isContentSettling }" @animationend="onContentJellyEnd">
                    <el-main class="bili-side-nav-layout__main-body ml-1">
                        <!-- 内容区滚动：view 自身就是 h-full + flex 列（inner-class 与 view-class 合并到同一元素），
                             子页面只需用 FlexContainer（自带 flex/flex-col/flex-1），
                             无需再写 flex-1 / flex-col / min-h-0，更不能加 overflow-auto 
                             mr-4 防止滚动条遮挡内部内容
                             -->
                        <BiliScrollbar ref="contentScrollbarRef"
                            class="bili-side-nav-layout__content h-full [&_.el-scrollbar__bar.is-horizontal]:hidden!"
                            view-class="h-full flex flex-col min-h-0 mr-4" wrap-style="pb-10"
                            @scroll="onContentScroll">
                            <slot />
                        </BiliScrollbar>
                    </el-main>
                </el-container>
            </div>
        </AutoHeightContainer>
    </flex-container>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Menu, Fold, Expand } from '@element-plus/icons-vue'
import AutoHeightContainer from './AutoHeightContainer.vue'
import BiliScrollbar from './BiliScrollbar.vue'

export interface BiliSideNavItem {
    name: string
    title: string
    icon?: Component
    badge?: boolean
    badgeValue?: number
}

export interface BiliSideNavGroup {
    title?: string
    shortTitle?: string
    items: BiliSideNavItem[]
}

const props = withDefaults(
    defineProps<{
        navGroups: BiliSideNavGroup[]
        collapsible?: boolean
        /** 高亮的菜单项 name；不传时按当前路由 name 高亮（详情页可指向所属列表页） */
        activeName?: string
    }>(),
    {
        collapsible: true,
        activeName: ''
    }
)

const route = useRoute()
const router = useRouter()
const collapsed = ref(false)
// 窄屏（小屏幕）状态：左栏不再占位，改由全宽 header 左置的图标控制菜单抽屉显隐
const isNarrow = ref(false)
// 窄屏抽屉是否展开
const mobileNavOpen = ref(false)
// 挂载完成前禁用位移过渡，避免首屏识别到窄屏时菜单「滑出」一下
const navSlideEnabled = ref(false)
// 实际作用于 el-menu 的折叠态：窄屏抽屉始终以展开态呈现（图标栏在抽屉里没有意义）
const menuCollapsed = computed(() => collapsed.value && !isNarrow.value)
// 内容区滚动容器：EP 的 el-scrollbar 只在挂载 / wrap 尺寸变化时 update()，
// 子页面异步渲染（接口返回后内容变高）不会触发 wrap 尺寸变化，
// 会导致竖向 bar 陈旧地停在 display:none（内容能滚但没有条）。
// 这里在挂载、路由切换、窗口尺寸变化后主动 update() 一次。
const contentScrollbarRef = ref<{ scrollbarRef?: { wrapRef?: HTMLElement; update?: () => void } }>()
// 布丁弹性动画触发标记：折叠/展开时侧边栏果冻摇摆、按钮图标摇晃
const isCollapsing = ref(false)
const isWobbling = ref(false)
// 右侧主区布丁弹性联动标记（与左侧果冻同一时机触发、同一时长）
const isContentSettling = ref(false)

const activeIndex = computed(() =>
    props.activeName || (route.name ? String(route.name) : '')
)
const pageTitle = computed(() => String(route.meta?.title ?? ''))

// 窄屏阈值：低于该宽度视为窄屏，左栏收进全宽 header（w-52 展开态会挤压内容区）
const NARROW_SCREEN_WIDTH = 1080

function isNarrowScreen() {
    return window.innerWidth < NARROW_SCREEN_WIDTH
}

onMounted(() => {
    syncNarrowState()
    window.addEventListener('resize', onWindowResize)
    refreshContentScrollbar()
    // 首屏状态落位后再开启过渡，之后窗口跨过阈值 / 点击图标才有滑动动画
    requestAnimationFrame(() => (navSlideEnabled.value = true))
})

onBeforeUnmount(() => {
    window.removeEventListener('resize', onWindowResize)
})

function onWindowResize() {
    syncNarrowState()
    refreshContentScrollbar()
}

// 窗口跨过窄屏阈值时同步布局形态；进入窄屏时抽屉默认收起
function syncNarrowState() {
    const next = isNarrowScreen()
    if (next === isNarrow.value) return
    isNarrow.value = next
    mobileNavOpen.value = false
}

// 内容区滚动条重算：等子页面渲染完成后再 update，避免 bar 停留在过期的 display:none
function refreshContentScrollbar() {
    nextTick(() => contentScrollbarRef.value?.scrollbarRef?.update?.())
}

// 路由切换 = 换了子页面，走一次 update；窄屏下同时收起抽屉
watch(() => route.fullPath, () => {
    if (isNarrow.value) closeMobileNav()
    refreshContentScrollbar()
})

// ===== 内容区滚动：滚动事件透传给 BiliScrollbar（快速滚动按钮由其内部自管理） =====
function onContentScroll(_payload: { scrollTop: number; scrollLeft: number }) {
    // 目前无需额外处理；保留回调以便后续扩展（如顶部吸顶判断）
}

function handleSelect(index: string) {
    // 防御：菜单项 name 必须对应已注册的路由 name，否则 router.push 会抛 "No match" 并触发 Vue 未捕获错误
    if (!router.hasRoute(index)) {
        console.warn(`[BiliSideNavLayout] 点击了未注册路由的菜单项：${index}`)
        return
    }
    router.push({ name: index })
    // 窄屏抽屉点选后收起，回到内容区
    if (isNarrow.value) closeMobileNav()
}

// 窄屏：header 图标展开 / 收起侧边菜单
function toggleMobileNav() {
    mobileNavOpen.value = !mobileNavOpen.value
}

function closeMobileNav() {
    mobileNavOpen.value = false
}

function toggleCollapse() {
    collapsed.value = !collapsed.value
    isCollapsing.value = true
    isWobbling.value = true
    isContentSettling.value = true
}

function onJellyEnd(e: AnimationEvent) {
    if ((e.target as HTMLElement)?.classList?.contains('bili-side-nav-layout__nav')) {
        isCollapsing.value = false
    }
}

// 右侧主区弹性结束：单独清理，避免与左侧果冻的 animationend 互相提前打断
function onContentJellyEnd(e: AnimationEvent) {
    if ((e.target as HTMLElement)?.classList?.contains('bili-side-nav-layout__main')) {
        isContentSettling.value = false
    }
}

function onWobbleEnd(e: AnimationEvent) {
    if ((e.target as HTMLElement)?.classList?.contains('animate-sidenav-wobble')) {
        isWobbling.value = false
    }
}
</script>
