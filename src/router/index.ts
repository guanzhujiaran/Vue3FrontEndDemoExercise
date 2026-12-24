/*
 * @Author: 星瞳 1944637830@qq.com
 * @Date: 2024-05-29 23:52:55
 * @LastEditors: 星瞳 1944637830@qq.com
 * @LastEditTime: 2025-08-16 23:15:00
 * @FilePath: \Vue3FrontEndDemoExercise\src\router\index.ts
 * @Description: 路由配置文件，整合了所有路由信息和元数据
 */
import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type Router,
  type RouterHistory
} from 'vue-router'
import {
  Setting as IconSetting,
  User as IconUser,
  DataAnalysis as IconDataAnalysis,
  ChatLineRound as IconChat,
  ShoppingCart as IconShoppingCart,
  Promotion as IconPromotion,
  Lightning as IconLightning,
  CreditCard as IconCreditCard,
  List as IconList,
  CircleClose as IconCircleClose,
  Warning as IconWarning,
  Trophy as IconTrophy,
  Monitor as IconMonitor,
  Link as IconLink,
  VideoCamera as IconVideoCamera,
  Tools as IconFingerprint,
  Monitor as IconBrowser,
  Share as IconShare2,
  Connection as IconConnection
} from '@element-plus/icons-vue'
import emitter from '@/utils/mitt.ts'
import { useMessageAdminStore } from '@/stores/message_admin.ts'
import { type CustomRouteRecordRaw, RouteName } from '@/models/router/index.ts'
const user_center_routes = [
  {
    path: '',
    name: RouteName.USER_CENTER_DASHBOARD,
    component: () =>
      import('@/components/opus-detail/RightPannel/PannelItems/SettingComponent/UserCenterDefaultPanel.vue'),
    meta: {
      title: '用户中心首页',
      description: '用户中心默认面板',
      isHeaderShow: false,
      requiresLogin: true,
      icon: IconUser
    }
  },

  {
    path: 'user-info-config',
    name: RouteName.USER_INFO_CONFIG,
    component: () =>
      import('@/components/opus-detail/RightPannel/PannelItems/SettingComponent/UserBaseInfoConfig.vue'),
    meta: {
      title: RouteName.USER_INFO_CONFIG,
      description: '管理用户基本信息',
      isHeaderShow: false,
      requiresLogin: true,
      icon: IconSetting
    }
  },
  {
    path: 'records',
    name: RouteName.USER_CENTER_RECORDS,
    component: () =>
      import('@/components/opus-detail/RightPannel/PannelItems/SettingComponent/UserCenterRecords.vue'),
    meta: {
      title: RouteName.USER_CENTER_RECORDS,
      description: '查看登录记录与经验记录',
      isHeaderShow: false,
      requiresLogin: true,
      icon: IconList
    }
  },
  {
    path: 'blocklist',
    name: RouteName.USER_CENTER_BLOCKLIST,
    component: () =>
      import('@/components/opus-detail/RightPannel/PannelItems/SettingComponent/UserCenterBlocklist.vue'),
    meta: {
      title: RouteName.USER_CENTER_BLOCKLIST,
      description: '管理黑名单（拉黑用户）',
      isHeaderShow: false,
      requiresLogin: true,
      icon: IconCircleClose
    }
  },
  {
    path: 'appeal',
    name: RouteName.USER_APPEAL,
    component: () => import('@/views/MyAppealView.vue'),
    meta: {
      title: RouteName.USER_APPEAL,
      description: '查看内容申诉进度并发起申诉',
      isHeaderShow: false,
      requiresLogin: true,
      icon: IconList
    }
  },
  {
    path: 'deactivate',
    name: RouteName.USER_CENTER_DEACTIVATE,
    component: () =>
      import('@/components/opus-detail/RightPannel/PannelItems/SettingComponent/UserCenterDeactivate.vue'),
    meta: {
      title: RouteName.USER_CENTER_DEACTIVATE,
      description: '注销当前账户',
      isHeaderShow: false,
      requiresLogin: true,
      icon: IconWarning
    }
  }
]
/**
 * 路由配置数组
 * 包含所有路由信息和元数据，如图标、描述、权限等
 */
const routes: CustomRouteRecordRaw[] = [
  {
    path: '/',
    name: RouteName.HOME,
    component: () => import('@/views/HomeView.vue'),
    meta: {
      title: '首页',
      titleI18nKey: 'nav.home',
      description: '应用首页',
      isHeaderShow: true,
      order: 1
    }
  },
  {
    // 独立公开的站点介绍与联系页：说明运营主体、数据来源、统计口径与反馈方式
    path: '/app/about',
    name: RouteName.ABOUT,
    component: () => import('@/views/AboutView.vue'),
    meta: {
      title: '关于我们',
      description: '了解 BiliExplosion 的运营主体、数据来源与统计口径、原创内容与常见问题，以及联系与反馈方式。',
      isHeaderShow: false,
      order: 8
    }
  },
  {
    // 独立公开的 RPA 功能介绍页：复用 RPA 欢迎页内容，但不套 RPA 控制台布局、
    // 也不要求登录，供首页「RPA 浏览器」板块直接落地。
    path: '/app/rpa-intro',
    name: RouteName.RPA_INTRO,
    component: () => import('@/views/rpa-browser/RpaWelcome.vue'),
    meta: {
      title: 'RPA 功能介绍',
      description: '把重复操作变成可复用的工作流：可视化编排、真实浏览器执行、实时视频流与定时调度',
      isHeaderShow: false,
      order: 7
    }
  },
  {
    path: '/app/lot-data',
    name: RouteName.LOTTERY_DATA,
    component: () => import('@/views/LotteryView.vue'),
    redirect: {
      name: RouteName.LOTTERY_HOME
    },
    meta: {
      id: 'lottery',
      title: 'B站抽奖数据',
      titleI18nKey: 'nav.lotteryData',
      icon: IconDataAnalysis,
      description: '查看和分析B站各类抽奖数据',
      color: 'var(--color-gradient-hero-vibrant)',
      requiresLogin: false,
      showInHome: true,
      order: 3,
      isHeaderShow: true
    },
    children: [
      {
        path: 'home',
        name: RouteName.LOTTERY_HOME,
        component: () => import('@/components/lottery_data/LotteryHome.vue'),
        meta: {
          title: RouteName.LOTTERY_HOME,
          icon: IconMonitor,
          description: '查看抽奖数据首页',
          color: 'var(--color-gradient-hero-warm)',
          order: 1,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'scrapy-stat',
        name: RouteName.SCRAPY_STAT,
        component: () => import('@/components/lottery_data/bili_data/ScrapyStatus.vue'),
        meta: {
          title: '爬虫状态',
          titleI18nKey: 'nav.scrapyStat',
          icon: IconMonitor,
          description: '查看数据爬虫的运行状态',
          color: 'var(--color-gradient-hero-warm)',
          order: 1,
          showInHome: true,
          isHeaderShow: true
        }
      },
      {
        path: 'bili-atari-ranking',
        name: RouteName.BILI_ATARI_RANKING,
        component: () => import('@/components/lottery_data/BiliAtariRanking.vue'),
        meta: {
          title: 'B站中奖名人堂',
          titleI18nKey: 'nav.biliAtariRanking',
          icon: IconTrophy,
          description: '查看B站中奖排行榜',
          color: 'var(--color-gradient-hero-elegant)',
          showInHome: true,
          order: 2,
          isHeaderShow: true
        }
      },
      {
        // 中奖查询：按 UID 查公开中奖记录。noindex 由 src/config/seo.ts 的 ROUTE_SEO 声明
        path: 'winner-query',
        name: RouteName.LOTTERY_WINNER_QUERY,
        component: () => import('@/views/WinnerQueryView.vue'),
        meta: {
          title: RouteName.LOTTERY_WINNER_QUERY,
          description: '按 B 站 UID 查询已收录抽奖中的公开中奖记录',
          showInHome: false,
          isHeaderShow: true
        }
      },
      {
        path: 'card-detail',
        name: RouteName.LOTTERY_CARD_DETAIL,
        component: () => import('@/views/LotteryCardDetailView.vue'),
        meta: {
          title: RouteName.LOTTERY_CARD_DETAIL,
          icon: IconChat,
          description: '抽奖卡片详情与评论区',
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        // 第三方抽奖动态详情：按 dynId 拉详情（互动 bizType=others_lot_dyn），
        // 不能复用 card-detail（那按 lotdata.lottery_id 拉详情）
        path: 'others-dyn-detail',
        name: RouteName.OTHERS_LOT_DYN_DETAIL,
        component: () => import('@/views/OthersLotDynDetailView.vue'),
        meta: {
          title: RouteName.OTHERS_LOT_DYN_DETAIL,
          icon: IconChat,
          description: '第三方抽奖动态详情与评论区',
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'bili-data',
        name: RouteName.BILI_DATA,
        redirect: {
          name: RouteName.LOTTERY_HOME
        },
        meta: {
          title: 'B站抽奖数据',
          titleI18nKey: 'nav.lotteryBiliData',
          icon: IconList,
          description: 'B站各类抽奖数据汇总',
          showInHome: false,
          isHeaderShow: true,
          color: 'var(--color-gradient-bili-data)'
        },
        children: [
          {
            path: 'official',
            name: RouteName.OFFICIAL_LOTTERY,
            component: () => import('@/components/lottery_data/bili_data/OfficialLottery.vue'),
            meta: {
              title: '官方抽奖',
              titleI18nKey: 'nav.officialLottery',
              icon: IconPromotion,
              description: 'B站官方活动抽奖数据',
              color: 'var(--color-gradient-lottery-item)',
              showInHome: true,
              order: 10,
              isHeaderShow: true
            }
          },
          {
            path: 'reserve',
            name: RouteName.RESERVE_LOTTERY,
            component: () => import('@/components/lottery_data/bili_data/ReserveLottery.vue'),
            meta: {
              title: '预约抽奖',
              titleI18nKey: 'nav.reserveLottery',
              icon: IconLightning,
              description: 'B站预约活动抽奖数据',
              color: 'var(--color-gradient-lottery-item)',
              showInHome: true,
              order: 11,
              isHeaderShow: true
            }
          },
          {
            path: 'charge',
            name: RouteName.CHARGE_LOTTERY,
            component: () => import('@/components/lottery_data/bili_data/ChargeLottery.vue'),
            meta: {
              title: '充电抽奖',
              titleI18nKey: 'nav.chargeLottery',
              icon: IconCreditCard,
              description: 'B站充电活动抽奖数据',
              color: 'var(--color-gradient-lottery-item)',
              showInHome: true,
              order: 12,
              isHeaderShow: true
            }
          },
          {
            path: 'topic',
            name: RouteName.TOPIC_LOTTERY,
            component: () => import('@/components/lottery_data/bili_data/TopicLottery.vue'),
            meta: {
              title: '话题抽奖',
              titleI18nKey: 'nav.topicLottery',
              icon: IconChat,
              description: 'B站话题活动抽奖数据',
              color: 'var(--color-gradient-lottery-item)',
              showInHome: true,
              order: 13,
              isHeaderShow: true
            }
          },
          {
            path: 'live',
            name: RouteName.LIVE_LOTTERY,
            component: () => import('@/components/lottery_data/bili_data/LiveLottery.vue'),
            meta: {
              title: '直播抽奖',
              titleI18nKey: 'nav.liveLottery',
              icon: IconVideoCamera,
              description: 'B站直播间金宝箱、天选时刻、红包与人气红包数据',
              color: 'var(--color-gradient-lottery-item)',
              showInHome: true,
              order: 14,
              isHeaderShow: true
            }
          },
          {
            path: 'others-dyn-list',
            name: RouteName.OTHERS_LOT_DYN_LIST,
            component: () => import('@/components/lottery_data/bili_data/OthersLotDynList.vue'),
            meta: {
              title: '第三方抽奖动态',
              titleI18nKey: 'nav.othersLotDynList',
              icon: IconShare2,
              description: 'B站第三方非官方号发布的抽奖动态列表',
              color: 'var(--color-gradient-lottery-item)',
              requiresLogin: true,
              showInHome: true,
              order: 15,
              isHeaderShow: true
            }
          },
          {
            // 数据报告：周报 / 月报由系统按抽奖数据自动生成（后端 DATA_REPORT），
            // 归在「B站抽奖数据」下；列表页参与预渲染，详情页按 reportId 客户端取数。
            path: 'report',
            name: RouteName.DATA_REPORT_LIST,
            component: () => import('@/views/DataReportListView.vue'),
            meta: {
              title: '数据报告',
              titleI18nKey: 'nav.dataReport',
              icon: IconDataAnalysis,
              description: '按周 / 月自动汇总的 B 站抽奖数据报告',
              color: 'var(--color-gradient-lottery-item)',
              requiresLogin: false,
              showInHome: true,
              order: 16,
              isHeaderShow: true
            }
          },
          {
            // 报告详情：后端下发的跳转目标是 route:数据报告详情?reportId=，name 必须与之一致
            path: 'report/detail',
            name: RouteName.DATA_REPORT_DETAIL,
            component: () => import('@/views/DataReportDetailView.vue'),
            meta: {
              title: RouteName.DATA_REPORT_DETAIL,
              icon: IconDataAnalysis,
              description: '数据报告详情与评论区',
              showInHome: false,
              isHeaderShow: false,
              // 报告是「一屏一板块」的年度总结式阅读：由 App.vue 给滚动容器加
              // app-section-scroll，页面内以 .app-section 标记的板块整块吸附；
              // proximity：板块可能高于一屏（表格/评论），允许用户自由停在中间
              sectionScroll: true,
              sectionScrollMode: 'proximity'
            }
          }
        ]
      }
    ]
  },
  {
    path: '/app/samsclub/info',
    name: RouteName.SAMSCLUB,
    component: () => import('@/views/SamsClubView.vue'),
    meta: {
      id: 'shopping',
      title: '山姆会员店',
      titleI18nKey: 'nav.samsClub',
      icon: IconShoppingCart,
      description: '山姆会员店信息查询',
      color: 'var(--color-gradient-shopping)',
      requiresLogin: false,
      showInHome: true,
      order: 4,
      isHeaderShow: true
    }
  },
  {
    path: '/app/changelog',
    name: RouteName.CHANGE_LOG,
    component: () => import('@/views/ChangelogView.vue'),
    meta: {
      title: '更新日志',
      titleI18nKey: 'nav.changelog',
      description: '查看项目更新日志',
      isHeaderShow: true,
      order: 6
    }
  },
  {
    path: '/app/privacy-policy',
    name: RouteName.PRIVACY_POLICY,
    component: () => import('@/views/PrivacyPolicyView.vue'),
    meta: {
      title: '隐私政策',
      description: '本应用隐私政策',
      isHeaderShow: false
    }
  },
  {
    path: '/app/disclaimer',
    name: RouteName.DISCLAIMER,
    component: () => import('@/views/DisclaimerView.vue'),
    meta: {
      title: '免责声明',
      description: '免责声明',
      isHeaderShow: false
    }
  },

  {
    path: '/app/casdoor-callback',
    name: 'CASDOOR_CALLBACK',
    component: () => import('@/views/CasdoorCallbackView.vue'),
    meta: {
      title: '第三方登录回调',
      isHeaderShow: false
    }
  },
  {
    path: '/app/user-center/',
    name: RouteName.USER_CENTER,
    component: () => import('@/views/UserCenterView.vue'),
    redirect: { name: RouteName.USER_CENTER_DASHBOARD },
    meta: {
      id: 'user-center',
      title: '用户中心',
      icon: IconUser,
      description: '管理浏览器指纹、插件配置和通知设置 - 辅助自动化测试控制台',
      color: 'var(--color-gradient-hero-cool)',
      requiresLogin: true,
      showInHome: true,
      order: 4,
      isHeaderShow: false
    },
    children: user_center_routes
  },
  {
    path: '/app/rpa-browser',
    name: RouteName.RPA_BROWSER,
    component: () => import('@/views/rpa-browser/RpaBrowserLayout.vue'),
    // 首次进入 / 直接粘贴地址 / 刷新：统一先落到欢迎页（介绍能力与上手路径），
    // 再由页面顶部按钮或侧边导航进入「工作流管理」「浏览器指纹列表」等具体页面。
    redirect: { name: RouteName.RPA_BROWSER_WELCOME },
    meta: {
      id: 'rpa-browser',
      title: 'RPA浏览器',
      titleI18nKey: 'nav.rpaBrowser',
      icon: IconConnection,
      description: '浏览器指纹管理和自动化控制',
      color: 'var(--color-gradient-hero-cool)',
      requiresLogin: true,
      showInHome: true,
      order: 5,
      isHeaderShow: true
    },
    children: [
      {
        // 欢迎 / 介绍页（父路由 redirect 的落点）：只读静态内容，不调后端接口
        path: 'welcome',
        name: RouteName.RPA_BROWSER_WELCOME,
        component: () => import('@/views/rpa-browser/RpaWelcome.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_WELCOME,
          icon: IconConnection,
          description: 'RPA 能做什么、能用在哪些场景、如何三步上手',
          order: 0,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        // 指纹列表改为显式路径：空路径会让「列表」与父级 redirect 抢同一个 URL，
        // 导致刷新 / 后退在欢迎页与列表之间来回弹。
        path: 'fingerprints',
        name: RouteName.RPA_BROWSER_FINGERPRINT_LIST,
        component: () => import('@/views/rpa-browser/BrowserFingerprintList.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_FINGERPRINT_LIST,
          titleI18nKey: 'nav.browserFingerprintList',
          icon: IconConnection,
          description: '浏览器指纹列表',
          order: 1,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'create',
        name: RouteName.RPA_BROWSER_CREATE,
        component: () => import('@/views/rpa-browser/FingerprintCreateEdit.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_CREATE,
          icon: IconConnection,
          description: '创建指纹',
          order: 2,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'edit/:browserId',
        name: 'RPA_BROWSER_EDIT',
        component: () => import('@/views/rpa-browser/FingerprintCreateEdit.vue'),
        meta: {
          title: '编辑指纹',
          icon: IconConnection,
          description: '编辑指纹',
          order: 3,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'detail/:browserId',
        name: RouteName.RPA_BROWSER_DETAIL,
        component: () => import('@/views/rpa-browser/BrowserDetail.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_DETAIL,
          icon: IconConnection,
          description: '浏览器指纹详情与关联工作流',
          order: 3,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'stream/:browserId',
        name: RouteName.RPA_BROWSER_STREAM,
        component: () => import('@/views/rpa-browser/BrowserStream.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_STREAM,
          icon: IconConnection,
          description: '浏览器Stream控制台',
          order: 4,
          showInHome: false,
          isHeaderShow: false,
          // Stream 控制台为沉浸式实时操控页，隐藏 RPA 布局的侧边导航（返回列表页进入）
          hideSideNav: true
        }
      },
      {
        path: 'community',
        name: RouteName.RPA_BROWSER_COMMUNITY,
        component: () => import('@/views/rpa-browser/CommunityPage.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_COMMUNITY,
          icon: IconShare2,
          description: '社区广场：浏览公开的自定义动作与工作流（游客可看）',
          order: 5,
          showInHome: false,
          isHeaderShow: false,
          // 游客可浏览公开内容：未登录时也允许直接进入，后端只返回 is_public 资源
          publicAccess: true
        }
      },
      {
        path: 'actions',
        name: RouteName.RPA_BROWSER_ACTION_MANAGEMENT,
        component: () => import('@/views/rpa-browser/ActionManagement.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_ACTION_MANAGEMENT,
          titleI18nKey: 'nav.actionManagement',
          icon: IconConnection,
          description: '管理自定义动作',
          order: 6,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'approval-center',
        name: 'RPA_BROWSER_APPROVAL_CENTER',
        component: () => import('@/views/admin/ApprovalCenter.vue'),
        meta: {
          title: '审批中心',
          icon: IconConnection,
          description: '提交公开审批申请并查看我的审批进度',
          order: 9,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'workflows/resources',
        name: RouteName.RPA_BROWSER_RESOURCE_RECORD,
        component: () => import('@/views/rpa-browser/WorkflowResourceRecordView.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_RESOURCE_RECORD,
          icon: IconDataAnalysis,
          description: '查看工作流已处理（去重）数据与业务主键',
          order: 8,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'workflows',
        name: RouteName.RPA_BROWSER_WORKFLOW_MANAGEMENT,
        component: () => import('@/views/rpa-browser/WorkflowManagement.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_WORKFLOW_MANAGEMENT,
          titleI18nKey: 'nav.workflowManagement',
          icon: IconConnection,
          description: '管理工作流配置与执行',
          order: 7,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'action-logs',
        name: RouteName.RPA_BROWSER_ACTION_LOG,
        component: () => import('@/views/rpa-browser/ActionLogView.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_ACTION_LOG,
          titleI18nKey: 'nav.actionLog',
          icon: IconDataAnalysis,
          description: '查看浏览器操作的执行日志',
          order: 8,
          showInHome: false,
          isHeaderShow: false
        }
      },
      {
        path: 'membership',
        name: RouteName.RPA_BROWSER_MEMBERSHIP,
        component: () => import('@/views/rpa-browser/MembershipView.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_MEMBERSHIP,
          icon: IconShoppingCart,
          description: '时长余额、每日签到、兑换码与使用统计',
          isHeaderShow: false,
          order: 10,
          showInHome: false
        }
      },
      {
        path: 'mcp-config',
        name: RouteName.RPA_BROWSER_MCP_CONFIG,
        component: () => import('@/views/rpa-browser/RpaMcpConfigView.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_MCP_CONFIG,
          icon: IconConnection,
          description: '生成 MCP 客户端配置，连接 RPA 调试能力',
          isHeaderShow: false,
          order: 11,
          showInHome: false
        }
      },
      {
        path: 'feedback',
        name: RouteName.RPA_BROWSER_FEEDBACK,
        component: () => import('@/views/rpa-browser/RpaFeedbackView.vue'),
        meta: {
          title: RouteName.RPA_BROWSER_FEEDBACK,
          icon: IconChat,
          description: '提交运行报错 / 反馈给服主（未登录也可提交）',
          isHeaderShow: false,
          order: 12,
          showInHome: false,
          // 出错了但还没登录是最常见的求助场景：游客也能提交反馈（后端可选登录）
          publicAccess: true
        }
      }
    ]
  },

  {
    path: '/app/message',
    name: 'MESSAGE',
    component: () => import('@/views/message/MessageLayout.vue'),
    redirect: { name: 'MESSAGE_WHISPER' },
    meta: {
      id: 'message',
      title: '消息中心',
      description: '系统通知、事件提醒与私信的统一消息中心',
      requiresLogin: true,
      // 入口不放在主页/顶部导航，统一收敛到头像下拉菜单（Bilibili 风格）
      showInHome: false,
      isHeaderShow: false
    },
    children: [
      {
        path: 'whisper',
        name: 'MESSAGE_WHISPER',
        component: () => import('@/views/message/DmWhisperLayout.vue'),
        redirect: { name: 'MESSAGE_WHISPER_HOME' },
        meta: { title: '我的消息' },
        children: [
          {
            path: '',
            name: 'MESSAGE_WHISPER_HOME',
            component: () => import('@/views/message/MessageEmptyView.vue'),
            meta: { title: '我的消息' }
          },
          {
            // 陌生人私信分类子页：与普通 DM 共用聊天视图，仅列表查询参数不同
            path: 'stranger',
            name: 'MESSAGE_WHISPER_STRANGER',
            component: () => import('@/views/message/DmStrangerListView.vue'),
            meta: { title: '陌生人私信' }
          },
          {
            path: ':talkerId',
            name: 'MESSAGE_WHISPER_CHAT',
            component: () => import('@/views/message/DmListView.vue'),
            meta: { title: '私信聊天', hidden: true }
          }
        ]
      },
      {
        path: 'replies',
        name: 'MESSAGE_REPLIES',
        component: () => import('@/views/message/ReplyListView.vue'),
        meta: { title: '回复我的' }
      },
      {
        path: 'ats',
        name: 'MESSAGE_ATS',
        component: () => import('@/views/message/AtListView.vue'),
        meta: { title: "@我的" }
      },
      {
        path: 'likes',
        name: 'MESSAGE_LIKES',
        component: () => import('@/views/message/LikeListView.vue'),
        meta: { title: '收到的赞' }
      },
      {
        path: 'notify',
        name: 'MESSAGE_NOTIFY',
        component: () => import('@/views/message/NotifyListView.vue'),
        meta: { title: '系统通知' }
      },
      {
        path: 'settings',
        name: 'MESSAGE_SETTINGS',
        component: () => import('@/views/message/MessageSettingsView.vue'),
        meta: { title: '消息设置' }
      },
      {
        path: 'push-settings',
        name: RouteName.MESSAGE_PUSH_SETTINGS,
        component: () => import('@/views/message/PushSettingsView.vue'),
        meta: { title: '推送设置' }
      }
    ]
  },
  {
    path: '/app/moment',
    name: 'MOMENT',
    component: () => import('@/views/moment/MomentLayout.vue'),
    redirect: { name: 'MOMENT_ALL_FEED' },
    meta: {
      id: 'moment',
      title: '动态',
      titleI18nKey: 'nav.moment',
      description: '动态广场、话题与个人空间',
      color: 'var(--color-gradient-hero-cool)',
      requiresLogin: true,
      showInHome: true,
      isHeaderShow: true,
      order: 2
    },
    children: [
      {
        path: '',
        name: 'MOMENT_ALL_FEED',
        component: () => import('@/views/moment/AllFeedView.vue'),
        meta: { title: '动态广场' }
      },
      {
        path: 'topics',
        name: 'MOMENT_TOPIC_SQUARE',
        component: () => import('@/views/moment/TopicSquareView.vue'),
        meta: { title: '话题广场' }
      },
      {
        path: 'topic/:topicId',
        name: 'MOMENT_TOPIC_FEED',
        component: () => import('@/views/moment/TopicFeedView.vue'),
        meta: { title: '话题动态', hidden: true }
      }
    ]
  },
  {
    path: '/app/moment-detail/:momentId',
    name: 'MOMENT_DETAIL',
    component: () => import('@/views/moment/MomentDetailView.vue'),
    meta: {
      title: '动态详情',
      requiresLogin: false,
      showInHome: false,
      isHeaderShow: false,
      hidden: true
    }
  },
  {
    path: '/app/space',
    name: 'MOMENT_MY_SPACE',
    component: () => import('@/views/moment/MomentSpaceView.vue'),
    meta: {
      title: '我的空间',
      requiresLogin: true,
      showInHome: false,
      isHeaderShow: false
    }
  },
  {
    path: '/app/space/:mid',
    name: 'MOMENT_USER_SPACE',
    component: () => import('@/views/moment/MomentSpaceView.vue'),
    meta: {
      title: '用户空间',
      requiresLogin: false,
      showInHome: false,
      isHeaderShow: false
    },
    children: [
      {
        path: '',
        name: 'MOMENT_USER_SPACE_HOME',
        component: () => import('@/views/moment/tabs/SpaceHomeOtherTab.vue'),
        meta: { title: '主页' }
      },
      {
        path: 'dynamic',
        name: 'MOMENT_USER_SPACE_DYNAMIC',
        component: () => import('@/views/moment/tabs/SpaceDynamicTab.vue'),
        meta: { title: '动态' }
      },
      {
        path: 'timeline',
        name: 'MOMENT_USER_SPACE_TIMELINE',
        component: () => import('@/views/moment/tabs/SpaceTimelineTab.vue'),
        meta: { title: '时间线' }
      },
      {
        path: 'favlist',
        name: 'MOMENT_USER_SPACE_FAVORITES',
        component: () => import('@/views/moment/tabs/SpaceFavoritesTab.vue'),
        meta: { title: '收藏' }
      },
      {
        path: 'settings',
        name: 'MOMENT_USER_SPACE_SETTINGS',
        component: () => import('@/views/moment/tabs/SpaceSettingsTab.vue'),
        meta: { title: '设置' }
      },
      {
        // 关注 / 粉丝关系详情：共用左侧分组导航布局壳，右侧按子路由切换
        path: 'relation',
        component: () => import('@/views/moment/SpaceRelationLayout.vue'),
        children: [
          {
            path: 'followings',
            name: 'MOMENT_USER_SPACE_FOLLOWINGS',
            component: () => import('@/views/moment/tabs/SpaceRelationTab.vue'),
            props: { relationType: 'followings' },
            meta: { title: '关注' }
          },
          {
            path: 'fans',
            name: 'MOMENT_USER_SPACE_FANS',
            component: () => import('@/views/moment/tabs/SpaceRelationTab.vue'),
            props: { relationType: 'fans' },
            meta: { title: '粉丝' }
          }
        ]
      }
    ]
  },
  {
    path: '/app/admin',
    name: 'ADMIN',
    component: () => import('@/views/admin/AdminLayout.vue'),
    redirect: { name: 'ADMIN_OVERVIEW' },
    meta: {
      id: 'admin',
      title: '管理后台',
      titleI18nKey: 'nav.admin',
      icon: IconSetting,
      description: 'RPA 与消息中心的管理员功能集中管理',
      requiresLogin: true,
      showInHome: false,
      isHeaderShow: true,
      adminOnly: true,
      order: 5
    },
    children: [
      {
        path: '',
        name: 'ADMIN_OVERVIEW',
        component: () => import('@/views/admin/AdminOverview.vue'),
        meta: { title: '管理后台', hidden: true }
      },
      {
        path: 'rpa',
        name: 'ADMIN_RPA',
        redirect: { name: 'ADMIN_RPA_APPROVAL' },
        meta: {
          title: 'RPA 管理后台',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'rpa/approval',
        name: 'ADMIN_RPA_APPROVAL',
        component: () => import('@/views/rpa-browser/admin/ApprovalAdmin.vue'),
        meta: { title: '操作审批', requiresAdmin: true, hidden: true }
      },
      {
        path: 'rpa/approval-center',
        name: 'ADMIN_APPROVAL_CENTER',
        component: () => import('@/views/admin/ApprovalCenter.vue'),
        meta: {
          title: '审批中心',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'rpa/audit',
        name: 'ADMIN_RPA_AUDIT',
        component: () => import('@/views/rpa-browser/admin/AuditLogAdmin.vue'),
        meta: { title: '操作审计', requiresAdmin: true, hidden: true }
      },
      {
        path: 'rpa/membership-codes',
        name: 'ADMIN_RPA_MEMBERSHIP_CODES',
        component: () => import('@/views/rpa-browser/admin/MembershipCodesAdmin.vue'),
        meta: { title: '兑换码管理', requiresAdmin: true, hidden: true }
      },
      {
        // 签到奖励配置（基础参数 + 累计档位，读写 app/data/sign_in_rewards.json）
        path: 'rpa/membership-sign-rewards',
        name: 'ADMIN_RPA_MEMBERSHIP_SIGN_REWARDS',
        component: () =>
          import('@/views/rpa-browser/admin/MembershipSignRewardAdmin.vue'),
        meta: { title: '签到奖励配置', requiresAdmin: true, hidden: true }
      },
      {
        // be-crawler 云端 LLM 实例池（经 be-message 代理读写 crawler 的 /llm/*）
        path: 'crawler-llm-config',
        name: 'ADMIN_CRAWLER_LLM_CONFIG',
        component: () =>
          import('@/views/rpa-browser/admin/CrawlerLlmConfigAdmin.vue'),
        meta: { title: 'LLM 配置', requiresAdmin: true, hidden: true }
      },
      {
        // 前端构建期配置（经 be-message 代理读写 crawler 的 /prerender/config）
        path: 'crawler-build-config',
        name: 'ADMIN_CRAWLER_BUILD_CONFIG',
        component: () =>
          import('@/views/rpa-browser/admin/CrawlerBuildConfigAdmin.vue'),
        meta: { title: '预渲染配置', requiresAdmin: true, hidden: true }
      },
      {
        path: 'rpa/cert',
        name: 'ADMIN_RPA_CERT',
        component: () => import('@/views/rpa-browser/admin/CertificationAdmin.vue'),
        meta: { title: '官方认证', requiresAdmin: true, hidden: true }
      },
      {
        path: 'rpa/tag',
        name: 'ADMIN_RPA_TAG',
        component: () => import('@/views/rpa-browser/admin/TagAdmin.vue'),
        meta: { title: '标签管理', requiresAdmin: true, hidden: true }
      },
      {
        path: 'rpa/browser-monitor',
        name: 'ADMIN_BROWSER_MONITOR',
        component: () => import('@/views/admin/AdminBrowserMonitorView.vue'),
        meta: { title: '浏览器监管', requiresAdmin: true, hidden: true }
      },
      {
        path: 'rpa/launch-queue',
        name: 'ADMIN_LAUNCH_QUEUE',
        component: () => import('@/views/admin/AdminLaunchQueueView.vue'),
        meta: { title: '启动队列', requiresAdmin: true, hidden: true }
      },
      {
        // 全量工作流管理（跨作者查看 / 启停 / 运行 / 删除）：仅消息管理端 root 可见
        path: 'rpa/workflow',
        name: 'ADMIN_RPA_WORKFLOW',
        component: () => import('@/views/rpa-browser/admin/WorkflowAdmin.vue'),
        meta: { title: '工作流管理', requiresMessageRoot: true, hidden: true }
      },
      {
        // 全量动作管理（跨作者查看 / 下架封禁 / 解封）：仅消息管理端 root 可见
        path: 'rpa/action',
        name: 'ADMIN_RPA_ACTION',
        component: () => import('@/views/rpa-browser/admin/ActionAdmin.vue'),
        meta: { title: '动作管理', requiresMessageRoot: true, hidden: true }
      },
      {
        // 旧地址兼容：反馈管理已迁到「消息管理端」，跳转到新路由
        path: 'rpa/feedback',
        redirect: { name: 'ADMIN_MESSAGE_FEEDBACK' },
        meta: { requiresAdmin: true, hidden: true }
      },
      {
        // 反馈管理（全站统一，含游客）：be-message `TUserFeedback`
        path: 'message-feedback',
        name: 'ADMIN_MESSAGE_FEEDBACK',
        component: () => import('@/views/message/FeedbackAdminView.vue'),
        meta: { title: '反馈管理', requiresAdmin: true, hidden: true }
      },
      {
        path: 'message-notify',
        name: 'ADMIN_MESSAGE_NOTIFY',
        component: () => import('@/views/message/NotifyAdminView.vue'),
        meta: {
          title: '通知管理',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'message-dm',
        name: 'ADMIN_MESSAGE_DM',
        component: () => import('@/views/message/DmAdminView.vue'),
        meta: {
          title: '私信审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'message-comment',
        name: 'ADMIN_MESSAGE_COMMENT',
        component: () => import('@/views/message/CommentAdminView.vue'),
        meta: {
          title: '评论审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'permission',
        name: 'ADMIN_PERMISSION',
        component: () => import('@/views/admin/AdminPermissionView.vue'),
        meta: {
          title: '管理端权限',
          requiresMessageRoot: true,
          hidden: true
        }
      },
      {
        path: 'report',
        name: 'ADMIN_REPORT',
        component: () => import('@/views/admin/ReportAdminView.vue'),
        meta: {
          title: '举报审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'moment-audit',
        name: 'ADMIN_MOMENT_AUDIT',
        component: () => import('@/views/admin/MomentAuditListView.vue'),
        meta: {
          title: '动态审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'moment-topic-audit',
        name: 'ADMIN_MOMENT_TOPIC_AUDIT',
        component: () => import('@/views/admin/TopicAuditListView.vue'),
        meta: {
          title: '话题审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'user-avatar-audit',
        name: 'ADMIN_USER_AVATAR_AUDIT',
        component: () => import('@/views/admin/AvatarAuditListView.vue'),
        meta: {
          title: '头像审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        path: 'user-folder-cover-audit',
        name: 'ADMIN_USER_FOLDER_COVER_AUDIT',
        component: () => import('@/views/admin/FolderCoverAuditListView.vue'),
        meta: {
          title: '封面审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        // 用户资料（昵称 / 个性签名）审核：先发后审，管理端只做事后处置与恢复
        path: 'user-profile-audit',
        name: 'ADMIN_USER_PROFILE_AUDIT',
        component: () => import('@/views/admin/UserProfileAuditView.vue'),
        meta: {
          title: '资料审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        // 申诉审核队列：仅消息管理端 root 可见
        path: 'appeal-audit',
        name: 'ADMIN_APPEAL_AUDIT',
        component: () => import('@/views/admin/AdminAppealAuditView.vue'),
        meta: {
          title: '申诉审核',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        // 运行时配置热更新（msg_sys_config）：仅消息管理端 root 可见
        path: 'sys-config',
        name: 'ADMIN_SYS_CONFIG',
        component: () => import('@/views/admin/SysConfigView.vue'),
        meta: {
          title: '系统配置',
          requiresMessageRoot: true,
          hidden: true
        }
      },
      {
        // 等级指纹配额（RPA app/data/permissions.json）：仅消息管理端 root 可见
        path: 'browser-quota',
        name: 'ADMIN_BROWSER_QUOTA',
        component: () => import('@/views/admin/BrowserQuotaView.vue'),
        meta: {
          title: '浏览器配额',
          requiresMessageRoot: true,
          hidden: true
        }
      },
      {
        // RPC 调试（真实 RabbitMQ 往返，回显原始信封）：仅消息管理端 root 可见
        path: 'rpc-debug',
        name: 'ADMIN_RPC_DEBUG',
        component: () => import('@/views/admin/RpcDebugView.vue'),
        meta: {
          title: 'RPC 调试',
          requiresMessageRoot: true,
          hidden: true
        }
      },
      {
        // bili-crawler 数据汇总：按抽奖类型统计未开奖/新增等，管理端可见
        path: 'bili-crawler-summary',
        name: 'ADMIN_BILI_CRAWLER_SUMMARY',
        component: () => import('@/views/admin/BiliCrawlerSummaryView.vue'),
        meta: {
          title: '数据汇总',
          requiresAdmin: true,
          hidden: true
        }
      },
      {
        // bili-crawler 爬虫「开始 / 结束」推送开关（本地文件持久化），管理端可见
        path: 'crawler-push-switch',
        name: 'ADMIN_CRAWLER_PUSH_SWITCH',
        component: () => import('@/views/admin/CrawlerPushSwitchView.vue'),
        meta: {
          title: '爬虫推送开关',
          requiresAdmin: true,
          hidden: true
        }
      }
    ]
  },
  {
    // 404页面路由配置
    path: '/:pathMatch(.*)*',
    name: RouteName.NOT_FOUND,
    component: () =>
      import('@/components/CommonCompo/Bili-Feedback-Compo/items/BiliNotFoundError.vue')
  }
]
/**
 * 创建 router 实例。
 *
 * - 客户端：`createWebHistory`（浏览器 URL）；
 * - SSR / 预渲染：调用方传入 `createMemoryHistory()`，且**每个页面一个实例**，
 *   避免多页共用一个 router 导致 `currentRoute` 串状态。
 *
 * 注意：SSR 环境下不能用 `createWebHistory()`——它会访问 `window.history` 直接崩溃，
 * 故 Node 环境自动退回 MemoryHistory（组件里优先用 `useRouter()` 而非单例）。
 */
export function createAppRouter(history?: RouterHistory) {
  return createRouter({
    history: history ?? createWebHistory(import.meta.env.BASE_URL),
    routes
  })
}

/**
 * 当前应用 router。
 *
 * Nuxt 启动时会通过 `setAppRouter()` 把它替换为 Nuxt 自己创建的实例（见
 * `src/plugins/router-guards.ts`）。为什么用可变绑定而不是逐个改写调用点：
 * 项目里有多处历史代码 `import router from '@/router'` 后直接 `router.push(...)`，
 * 而 Nuxt 的页面由它自己的 router 驱动 —— 若这里仍持有独立实例，那些跳转会「静默失效」
 * （实例内部状态变了，页面不动）。`export { router as default }` 是 **live binding**，
 * 替换后所有导入点读到的都是新实例，无需改调用点。
 *
 * 初始值是占位实例（SSR 下用 memory history），避免模块加载期就有代码调用它而崩溃。
 */
export let router: Router =
  typeof window === 'undefined' ? createAppRouter(createMemoryHistory()) : createAppRouter()

/** 由 Nuxt 插件注入真实 router 实例（live binding：所有导入点同步生效） */
export function setAppRouter(instance: Router) {
  router = instance
}

/**
 * 本次页面会话内最后打开的私信对象（talkerId）。
 * 仅存内存：刷新 / 重新打开页面即清空 —— 此时访问 `/app/message/whisper`
 * 仍落在空态首页（不指定任何用户私信）；页内切走再切回则自动回到该会话。
 */
let lastWhisperTalkerId = ''

/**
 * 注册全局路由守卫（原单例上的守卫抽成函数，供 Nuxt 的 router 实例复用）。
 *
 * 三段逻辑：私信会话记忆、管理员 / root 专属页面拦截、路由切换的全局 loading 遮罩。
 * 注意：Nuxt 下必须注册到 `useRouter()` 返回的实例上（`router.options` 只能配置 options）。
 */
export function registerRouterGuards(r: Router) {
  r.beforeEach(async (to, from) => {
  // 私信会话记忆：
  // - 进入某个会话 → 记住它；
  // - 回到 `/app/message/whisper`（我的消息首页）→ 本次会话内打开过会话时自动跳回该会话。
  if (to.name === 'MESSAGE_WHISPER_CHAT' && to.params.talkerId) {
    lastWhisperTalkerId = String(to.params.talkerId)
  } else if (to.name === 'MESSAGE_WHISPER_HOME' && lastWhisperTalkerId) {
    return { name: 'MESSAGE_WHISPER_CHAT', params: { talkerId: lastWhisperTalkerId } }
  }

  // 管理员专属页面（管理后台入口及其子页面）：未登录或非管理员时，
  // 不展示入口也不提示，直接假装页面不存在（前端仅做拦截，后端仍会强制校验）
  // 管理员身份统一由 be-message /me 裁决（RPA 旧 role/me 接口已下线）
  if (to.meta?.adminOnly || to.meta?.requiresAdmin) {
    const adminStore = useMessageAdminStore()
    if (!adminStore.loaded) {
      await adminStore.fetchStatus()
    }
    if (!adminStore.status.is_admin && !adminStore.status.is_root) {
      // 复用 404 页面：展示「页面不存在」提示并在 10 秒后自动返回首页
      return { name: RouteName.NOT_FOUND }
    }
  }

  // 消息管理端 root 专属页面（权限授予 / 撤销）
  if (to.meta?.requiresMessageRoot) {
    const messageAdminStore = useMessageAdminStore()
    if (!messageAdminStore.loaded) {
      await messageAdminStore.fetchStatus()
    }
    if (!messageAdminStore.status.is_root) {
      // 非 root 身份：同样伪装为页面不存在
      return { name: RouteName.NOT_FOUND }
    }
  }

  if (!from.name) return true

  // 同一父路由下的子路由切换（如控制台面板内 tab 切换），不显示 loading
  const isChildRouteSwitch =
    from.matched.length > 1 && to.matched.length > 1 && from.matched[0] === to.matched[0]

  if (isChildRouteSwitch) return true

  emitter.emit('loading', { isLoading: true, loadingText: `正在前往：【${to.meta.title}】中` })
  return true
})

  r.afterEach(() => {
    // 路由切换完成后隐藏加载遮罩
    emitter.emit('loading', { isLoading: false, loadingText: '' })
  })
}


export { router as default }
export { routes, user_center_routes }
