import type { RouteRecordRaw } from 'vue-router'
import { type Component } from 'vue'
/**
 * 自定义路由元数据类型定义
 */
interface CustomRouteMeta {
  /** 模块唯一标识符 */
  id?: string
  /** 路由标题 */
  title?: string
  /** 图标组件 */
  icon?: Component
  /** 路由描述信息 */
  description?: string
  /** 颜色（十六进制颜色代码） */
  color?: string
  /** 是否需要登录才能访问 */
  requiresLogin?: boolean
  /** 游客（未登录）也可访问：仅用于公开只读页面（如社区广场的公开动作/工作流） */
  publicAccess?: boolean
  /** 权限级别 */
  permissionLevel?: number
  /** 是否在菜单中显示 */
  hideInMenu?: boolean
  /** 是否在面包屑中显示 */
  hideInBreadcrumb?: boolean
  /** 是否缓存该路由页面 */
  keepAlive?: boolean
  /** 路由排序权重 */
  order?: number
  /** 是否在首页显示 */
  showInHome?: boolean
  /** 是否在头部显示 */
  isHeaderShow?: boolean
  /**
   * 是否启用「一屏一板块」的分块滚动（scroll-snap）。
   * 开启后 App.vue 会给全局滚动容器加 `app-section-scroll`，
   * 页面内以 `.app-section` 标记的板块会整块吸附滚动。
   */
  sectionScroll?: boolean
  /**
   * 分块滚动的吸附模式：
   * - `mandatory`（默认）：强制吸附，一屏一板块；
   * - `proximity`：靠近板块边界时才吸附，长内容可自由停留，适合报告这类
   *   板块高度可能超过一屏的阅读页。
   */
  sectionScrollMode?: 'mandatory' | 'proximity'
  /** 是否需要 RPA 管理员/root 权限（仅管理员可见可访问） */
  requiresAdmin?: boolean
  /** 管理员专属入口：仅在管理端身份（RPA 管理员/root 或 消息管理端 root）可见 */
  adminOnly?: boolean
  /** 自定义标签 */
  tags?: string[]
  /** 标题的国际化 key（对应 i18n nav.* 命名空间）；存在时导航菜单优先用 t(key) 渲染 */
  titleI18nKey?: string
}

/**
 * 扩展Vue Router的RouteRecordRaw类型，添加自定义属性
 * 注意：这里使用类型交叉而不是继承，以保持与原始RouteRecordRaw的兼容性
 */
type CustomRouteRecordRaw = RouteRecordRaw & {
  meta?: CustomRouteMeta
  /** 子路由（重写以支持CustomRouteRecordRaw类型） */
  children?: CustomRouteRecordRaw[]
}

export enum RouteName {
  // 根路径
  HOME = '首页',

  // 应用模块
  USER_CENTER = '浏览器管理',
  LOTTERY_DATA = '抽奖数据',
  SAMSCLUB = '山姆会员店数据',
  RPA_BROWSER = 'RPA浏览器',
  // RPA 欢迎 / 介绍页：/app/rpa-browser 的默认落地页（侧边导航「介绍」）
  RPA_BROWSER_WELCOME = 'RPA 浏览器 · 快速上手',
  // 独立公开的 RPA 功能介绍页（首页 RPA 板块的落地页，不依赖登录与 RPA 布局）
  RPA_INTRO = 'RPA 功能介绍',
  RPA_BROWSER_FINGERPRINT_LIST = '浏览器指纹列表',
  RPA_BROWSER_STREAM = '浏览器Stream',
  RPA_BROWSER_CREATE = '创建指纹',
  RPA_BROWSER_DETAIL = '浏览器详情',
  RPA_BROWSER_COMMUNITY = '社区广场',
  RPA_BROWSER_ACTION_MANAGEMENT = '动作管理',
  RPA_BROWSER_WORKFLOW_MANAGEMENT = '工作流管理',
  RPA_BROWSER_RESOURCE_RECORD = '已处理数据',
  RPA_BROWSER_ACTION_LOG = '操作日志',
  RPA_BROWSER_MEMBERSHIP = '时长权益',
  RPA_BROWSER_MCP_CONFIG = 'MCP配置指南',
  RPA_BROWSER_FEEDBACK = '报错反馈',
  RPA_BROWSER_ADMIN = 'RPA管理后台',
  // 管理后台（独立模块，不与服务类界面混放）
  ADMIN = '管理后台',
  ADMIN_RPA = 'RPA管理后台',
  ADMIN_MESSAGE_NOTIFY = '通知管理',
  ADMIN_MESSAGE_DM = '私信审核',
  ADMIN_MESSAGE_COMMENT = '评论审核',
  ADMIN_PERMISSION = '管理端权限',
  // 消息中心管理端
  MESSAGE_DM_ADMIN = '私信审核',
  MESSAGE_COMMENT_ADMIN = '评论审核',
  // 我的消息（B 站 whisper 风格主从布局）：/app/message/whisper 常驻左侧最近消息列表
  MESSAGE_WHISPER = '我的消息',
  MESSAGE_WHISPER_HOME = '我的消息',
  MESSAGE_WHISPER_CHAT = '私信聊天',
  MESSAGE_PUSH_SETTINGS = '推送设置',
  // 用户中心子路由
  USER_GLOBAL_CONFIG = '用户全局设置',
  USER_INFO_CONFIG = '用户基本信息设置',
  USER_CENTER_RECORDS = '我的记录',

  USER_CENTER_DASHBOARD = '用户中心仪表盘',
  USER_CENTER_BLOCKLIST = '用户黑名单',
  USER_CENTER_DEACTIVATE = '账号注销',
  USER_APPEAL = '我的申诉',
  // 抽奖数据子路由
  SCRAPY_STAT = '爬虫状态',
  BILI_ATARI_RANKING = 'B站中奖名人堂',
  LOTTERY_WINNER_QUERY = '中奖查询',
  BILI_DATA = 'B站抽奖数据', // 这个是父级菜单，也作为路由 name
  LOTTERY_HOME = '抽奖首页',
  // B站抽奖数据子路由
  OFFICIAL_LOTTERY = '官方抽奖',
  RESERVE_LOTTERY = '预约抽奖',
  CHARGE_LOTTERY = '充电抽奖',
  TOPIC_LOTTERY = '话题抽奖',
  LIVE_LOTTERY = '直播抽奖',
  OTHERS_LOT_DYN_LIST = '第三方抽奖动态',
  LOTTERY_CARD_DETAIL = '抽奖卡片详情',
  // 第三方抽奖动态详情（按 dynId 定位；后端 FrontendRouteEnum.OTHERS_LOT_DYN_DETAIL 同名）
  OTHERS_LOT_DYN_DETAIL = '第三方抽奖动态详情',
  // 数据报告（周报 / 月报）：系统按数据自动生成，无个人作者（后端 DATA_REPORT）
  DATA_REPORT_LIST = '数据报告',
  // 报告详情（按 reportId 定位；后端 FrontendRouteEnum.DATA_REPORT_DETAIL 同名）
  DATA_REPORT_DETAIL = '数据报告详情',

  // 动态模块
  MOMENT = '动态',
  ADMIN_MOMENT_AUDIT = '动态审核',
  // 话题创建审核（管理端）
  ADMIN_MOMENT_TOPIC_AUDIT = '话题审核',
  // 头像更换审核（管理端）
  ADMIN_USER_AVATAR_AUDIT = '头像审核',
  // 用户资料（昵称 / 个性签名）审核（管理端，先发后审）
  ADMIN_USER_PROFILE_AUDIT = '资料审核',

  // 404 页面
  NOT_FOUND = 'NotFound',
  CHANGE_LOG = '更新日志',

  // 法律与合规页面
  PRIVACY_POLICY = '隐私政策',
  DISCLAIMER = '免责声明',
  // 站点介绍与联系方式（AdSense 审核要求的清晰站点身份入口）
  ABOUT = '关于我们'
}

export type { CustomRouteRecordRaw, CustomRouteMeta }
