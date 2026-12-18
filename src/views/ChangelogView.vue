<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElTimeline, ElTimelineItem, ElCard } from 'element-plus'

const { t } = useI18n()

interface ChangelogEntry {
  version: string
  date: string
  changes: {
    added?: string[]
    improved?: string[]
    fixed?: string[]
  }
}

const changelogData = ref<ChangelogEntry[]>([])

// 数据是本地常量：必须直接在 setup 阶段赋值（原来放在 onMounted，
// SSR / 预渲染时读到的是空数组，更新日志页就成了空壳）
  changelogData.value = [
    {
      version: '0.0.4',
      date: '2026-12-17',
      changes: {
        added: [
          '新增「直播抽奖」页面与首页入口：展示 B 站直播间金宝箱、天选时刻、红包与人气红包数据，支持卡片 / 列表 / 表格视图切换与开奖倒计时',
          '新增「数据报告」列表与详情页：按周 / 月汇总抽奖数据，展示分类型占比、近 14 天新增与开奖趋势、报告评论区，首页同步展示最近报告',
          '新增工作流 Cron 定时配置可视化编辑器与表达式解析工具，工作流卡片可展示定时规则',
          '新增浏览器登录态（Cookie）单条 / 批量导入、导出与批量清理能力及对应指纹字段',
          '浏览器指纹新增屏幕分辨率与页面视口尺寸配置及范围校验',
          '管理端新增爬虫后台服务启停 / 重启管理、预渲染配置页、用户资料审核页与独立动作管理页面',
          'LLM 配置支持获取上游模型列表、按模型展开保存与导入导出，并按模型展示健康状态、移除原因与自动恢复时间',
          '反馈页支持游客提交，新增管理端反馈管理页（筛选、详情、编辑、补录、单条与批量删除）',
          '新增独立 RPA 功能介绍页；首页改版，新增数据报告板块、RPA 浏览器介绍与直播抽奖入口',
          '站点访问统计改用计数器图片，动作图标支持自动分配与选择'
        ],
        improved: [
          'SEO 迁移至 @nuxtjs/seo 全家桶，统一输出 title / description / canonical / OG / sitemap / robots 与 JSON-LD 结构化数据，新增 IndexNow 提交脚本',
          '构建流程支持从后台预渲染配置同步 API 目标；开发环境 API 代理按路径分流',
          '弹窗统一挂载到页面缩放容器并增加 max-width 兜底，窄屏下随页面整体缩放不再溢出',
          'RPA 交互体验优化：操作反馈截图直接渲染为图片、运行中任务列表滚动展示、日志采集改为折叠配置、LLM 配置说明改为悬浮弹窗',
          'RPA 调试面板支持移动端通过「添加」按钮追加动作，拖拽与点击添加共用同一套动作构造逻辑',
          '热门榜单支持多口径切换；工作流与复合动作响应新增 mid 字段，用于区分本人 / 他人资源',
          '反馈管理接口与路由统一迁移到消息服务端，管理入口移至消息管理端',
          '雪花 ID 统一字符串化处理，避免 JS Number 精度丢失；收藏状态同步抽离为工具类',
          '站点名称统一为 BiliExplosion，完善空间页等页面 SEO 信息与可索引路由配置',
          '新增 Vitest 单元测试（cron、运行结果展示、LLM 配置载荷、动作图标、收藏同步等），补充 BiliPagination 通用分页组件并升级项目依赖'
        ],
        fixed: [
          '修复签到奖励配置接口 5xx 错误处理，保存失败时可展示后端返回的真实原因',
          '修复浏览器启动排队在 launching 阶段仍显示内存不足文案、排队倒计时未归零重计的问题',
          '修复截图操作返回数据错误生成图片地址的问题',
          '修复多处组件与接口类型问题，以及状态持久化在 SSR 下的 localStorage 告警'
        ]
      }
    },
    {
      version: '0.0.3',
      date: '2026-09-22',
      changes: {
        added: [
          '迁移到 Nuxt 4 + nuxt generate（SSG）：收录页在构建期渲染出带真实数据的静态 HTML，不再依赖无头浏览器预渲染',
          '新增 5 语言国际化（简体中文 / English / 繁體中文 / 日本語 / 한국어），表头可切换并记忆选择，Element Plus 组件文案同步联动',
          'SEO 能力升级：按路由输出 title / description / canonical / OG / Twitter / robots，并注入 JSON-LD 结构化数据（WebSite / BreadcrumbList / ItemList / SocialMediaPosting）',
          '新增 sitemap.xml 与 robots.txt 构建产物，收录清单与站内配置同源',
          '抽奖列表页（官方 / 充电 / 预约 / 话题）支持服务端取数，首屏 HTML 即包含列表数据与实时收录条数',
          '更新日志页改为服务端取数，静态 HTML 即包含版本记录',
          '新增页脚不蒜子访问统计（全站 PV / UV）展示'
        ],
        improved: [
          '部署产物由 589MB / 4665 个文件瘦身到约 6.6MB / 260 个文件；action-icons 素材移出产物目录单独同步',
          '首屏数据改在 setup 阶段获取并随 HTML 下发，客户端 hydration 直接复用，不再重复请求接口',
          '页面时间展示统一使用固定时区与 locale，避免构建机与用户浏览器渲染出不同文本',
          'API 层统一为 hey-api 自动生成的 SDK，按业务域拆分调用入口',
          '站外跳转统一 no-referrer 策略，避免通过 Referer 泄露当前页地址',
          '消息中心、管理端审核队列与动态模块持续重构，弹窗滚动与响应式布局优化'
        ],
        fixed: [
          '修复首页、消息中心、动态广场、话题广场、RPA 浏览器、第三方抽奖等页面因登录态来自 localStorage 导致的两端首帧结构不一致（hydration 告警）',
          '修复英文浏览器下首页文案与静态 HTML 不一致的水合告警（挂载后再按浏览器语言切换）',
          '修复时间文本在服务端与客户端渲染不一致的水合告警',
          '修复列表 / 排行榜在客户端水合后渲染为空的问题',
          '修复抽奖列表接口请求失败时清空已有列表的问题'
        ]
      }
    },
    {
      version: '0.0.2',
      date: '2026-04-24',
      changes: {
        added: [
          '添加更新日志页面，支持版本历史查看',
          '集成 Element Plus Timeline 组件展示更新记录',
          '支持新增功能、优化改进、问题修复分类显示'
        ],
        improved: [
          '更新日志页面响应式设计优化',
          '深色/浅色主题适配完善'
        ]
      }
    },
    {
      version: '0.0.1',
      date: '2025-08-21',
      changes: {
        added: [
          '添加网站站点地图(Sitemap)支持',
          '完善山姆会员店数据过滤条件',
          '实现排行榜按抽奖类型、中奖等级、开奖日期的分类显示',
          '添加全局加载遮罩系统，支持路由切换自动显示',
          '添加主题切换功能，支持深色/浅色/自动三种模式'
        ],
        improved: [
          '登录界面背景改为透明，去掉紫色渐变',
          '替换为Element Plus UI组件，提升一致性和性能',
          '移动端适配改进，特别是登录页面',
          '代码结构和组织优化',
          '响应式设计优化，适配多种设备',
          '文档系统完善，包括使用说明和开发指南'
        ],
        fixed: [
          '修复了部分UI组件的兼容性问题',
          '解决了深色模式下的显示问题',
          '修复评论区超长评论显示问题',
          '修复Feedback区组件名称和变量相同的错误'
        ]
      }
    },
    {
      version: '0.0.0',
      date: '2025-08-19',
      changes: {
        added: [
          '全局加载遮罩系统，支持路由切换自动显示',
          '主题切换功能，支持深色/浅色/自动三种模式',
          '响应式设计优化，适配多种设备',
          '文档系统完善，包括使用说明和开发指南'
        ],
        improved: [
          '登录界面背景改为透明，去掉紫色渐变',
          '替换为Element Plus UI组件，提升一致性和性能',
          '移动端适配改进，特别是登录页面',
          '代码结构和组织优化'
        ],
        fixed: [
          '修复了部分UI组件的兼容性问题',
          '解决了深色模式下的显示问题'
        ]
      }
    },
    {
      version: '0.0.0',
      date: '2025-08-10',
      changes: {
        added: [
          '项目基础框架搭建',
          '核心功能实现',
          '基本UI组件开发'
        ]
      }
    }
  ]
</script>

<template>
  <div class="p-5 mx-auto">
    <div class="text-center mb-8">
      <el-text class="text-[2rem] mb-2.5" tag="h1">{{ t('changelog.title') }}</el-text>
      <el-text class="text-text-secondary" tag="p">{{ t('changelog.subtitle') }}</el-text>
    </div>
    
    <div class="bg-[var(--el-bg-color-page)] rounded-lg p-5">
      <el-timeline>
        <el-timeline-item
          v-for="(entry, index) in changelogData"
          :key="index"
          :timestamp="entry.date"
          placement="top"
        >
          <el-card>
            <el-text class="text-lg font-medium text-[var(--el-text-color-primary)] mb-4" tag="h3">版本 {{ entry.version }}</el-text>
            <div v-if="entry.changes.added && entry.changes.added.length > 0" class="my-4">
              <el-text class="mt-4 mb-2.5 text-[var(--el-text-color-primary)] font-medium" tag="h4">{{ t('changelog.added') }}</el-text>
              <ul class="pl-5">
                <li v-for="(item, i) in entry.changes.added" :key="i" class="mb-1.5 leading-relaxed text-text-regular">{{ item }}</li>
              </ul>
            </div>
            
            <div v-if="entry.changes.improved && entry.changes.improved.length > 0" class="my-4">
              <el-text class="mt-4 mb-2.5 text-[var(--el-text-color-primary)] font-medium" tag="h4">{{ t('changelog.improved') }}</el-text>
              <ul class="pl-5">
                <li v-for="(item, i) in entry.changes.improved" :key="i" class="mb-1.5 leading-relaxed text-text-regular">{{ item }}</li>
              </ul>
            </div>
            
            <div v-if="entry.changes.fixed && entry.changes.fixed.length > 0" class="my-4">
              <el-text class="mt-4 mb-2.5 text-[var(--el-text-color-primary)] font-medium" tag="h4">{{ t('changelog.fixed') }}</el-text>
              <ul class="pl-5">
                <li v-for="(item, i) in entry.changes.fixed" :key="i" class="mb-1.5 leading-relaxed text-text-regular">{{ item }}</li>
              </ul>
            </div>
          </el-card>
        </el-timeline-item>
      </el-timeline>
    </div>
  </div>
</template>

