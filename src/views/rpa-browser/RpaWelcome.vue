<template>
  <FlexContainer class="rpa-welcome flex flex-col gap-4 pb-2">
    <!-- 顶层路由组件：保持单根（App.vue / RpaBrowserLayout 内层 transition 依赖唯一根 DOM） -->
    <BiliPageHeader class="rpa-welcome__header" title="RPA 浏览器 · 快速上手" hide-title tag-text="快速上手"
      description="在真实浏览器里，把重复操作变成可复用的工作流。下面是它现在已经支持的能力、可以落地的场景，以及三步上手的路径。" />

    <!-- Hero：一句话定位 + 主 CTA（随时可离开本页，不困住用户） -->
    <section
      class="rpa-welcome__hero relative flex flex-col gap-6 overflow-hidden rounded-2xl bg-gradient-module-primary px-6 py-8 text-white md:px-10 md:py-12">
      <div class="rpa-welcome__hero-decor absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10"
        aria-hidden="true" />
      <div class="rpa-welcome__hero-body relative z-10 flex max-w-3xl flex-col gap-3">
        <span class="rpa-welcome__hero-eyebrow text-xs font-bold tracking-widest text-white/80">RPA BROWSER</span>
        <h2 class="rpa-welcome__hero-title text-2xl font-bold leading-tight md:text-3xl">
          在真实浏览器里，把重复操作变成可复用的工作流
        </h2>
        <el-text class="rpa-welcome__hero-desc block self-stretch text-sm leading-relaxed text-white/90 md:text-base">
          工作流执行时不调用大模型：同一个流程跑第 1 次和第 100 次，token 消耗都是 0；只有你显式加入的 LLM
          动作才会真的请求模型。可视化拖拽编排 + 真实浏览器执行 + 实时视频流观测 + 定时调度与运行记录。
        </el-text>
        <div class="rpa-welcome__hero-actions mt-2 flex flex-wrap items-center gap-3">
          <!-- 渐变底色上主按钮反白、次按钮描边，保证两种主题下都看得清 -->
          <el-button class="rpa-welcome__hero-primary bg-white font-bold text-primary hover:bg-white/90" type="primary"
            size="large" @click="goWorkflowManagement">
            开始使用
          </el-button>
          <el-button
            class="rpa-welcome__hero-secondary border-white/70 bg-transparent text-white hover:bg-white/10 hover:text-white"
            size="large" @click="goActionManagement">
            浏览动作库
          </el-button>
        </div>
      </div>
      <div class="rpa-welcome__hero-pillars relative z-10 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div v-for="pillar in heroPillars" :key="pillar.key"
          class="rpa-welcome__pillar rounded-xl bg-white/10 px-4 py-3 text-sm font-medium text-white">
          {{ pillar.label }}
        </div>
      </div>
    </section>

    <!-- 核心卖点：重复执行不烧 token（大模型只负责「想一次」，工作流负责「做很多次」） -->
    <section class="rpa-welcome__token flex flex-col gap-3">
      <div class="rpa-welcome__section-head flex flex-col gap-1">
        <h3 class="rpa-welcome__section-title text-xl font-bold text-text-primary">为什么不让大模型直接干这些活</h3>
        <el-text class="rpa-welcome__section-desc block self-stretch text-sm text-text-secondary">
          一个流程重复跑，只有 token 会随次数线性增长；工作流的执行引擎全程不请求模型。
        </el-text>
      </div>
      <div class="rpa-welcome__token-grid grid grid-cols-1 gap-4 md:grid-cols-2">
        <el-card class="rpa-welcome__token-card rpa-welcome__token-card--llm" shadow="never">
          <div class="rpa-welcome__token-head flex flex-wrap items-center gap-2">
            <el-tag class="rpa-welcome__token-badge" type="danger" effect="light" size="large">每次都花</el-tag>
            <h4 class="rpa-welcome__token-title text-base font-bold text-text-primary">让大模型直接执行</h4>
          </div>
          <ul class="rpa-welcome__token-list mt-3 flex flex-col gap-2">
            <el-text v-for="pain in tokenPains" :key="pain" tag="li"
              class="rpa-welcome__token-item block self-stretch text-sm leading-relaxed text-text-secondary">
              {{ pain }}
            </el-text>
          </ul>
        </el-card>
        <el-card class="rpa-welcome__token-card rpa-welcome__token-card--workflow" shadow="never">
          <div class="rpa-welcome__token-head flex flex-wrap items-center gap-2">
            <el-tag class="rpa-welcome__token-badge" type="success" effect="light" size="large">跑一次是 0</el-tag>
            <h4 class="rpa-welcome__token-title text-base font-bold text-text-primary">交给工作流</h4>
          </div>
          <ul class="rpa-welcome__token-list mt-3 flex flex-col gap-2">
            <el-text v-for="gain in tokenGains" :key="gain" tag="li"
              class="rpa-welcome__token-item block self-stretch text-sm leading-relaxed text-text-secondary">
              {{ gain }}
            </el-text>
          </ul>
        </el-card>
      </div>
      <el-text class="rpa-welcome__token-conclusion block self-stretch text-sm font-medium text-text-primary">
        一句话：大模型负责「想一次」，工作流负责「做很多次」。
      </el-text>
    </section>

    <!-- 为什么用它 -->
    <section class="rpa-welcome__features flex flex-col gap-3">
      <div class="rpa-welcome__section-head flex flex-col gap-1">
        <h3 class="rpa-welcome__section-title text-xl font-bold text-text-primary">为什么用它</h3>
        <el-text class="rpa-welcome__section-desc block self-stretch text-sm text-text-secondary">
          这些能力都是当前版本已经具备的，不包含规划中的功能。
        </el-text>
      </div>
      <div class="rpa-welcome__feature-grid grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <el-card v-for="feature in features" :key="feature.key" class="rpa-welcome__feature-card" shadow="hover">
          <h4 class="rpa-welcome__feature-title text-lg font-bold text-text-primary">{{ feature.title }}</h4>
          <el-text class="rpa-welcome__feature-desc mt-2 block self-stretch text-sm leading-relaxed text-text-secondary">
            {{ feature.description }}
          </el-text>
        </el-card>
      </div>
    </section>

    <!-- 能用来干嘛 -->
    <section class="rpa-welcome__scenes flex flex-col gap-3">
      <div class="rpa-welcome__section-head flex flex-col gap-1">
        <h3 class="rpa-welcome__section-title text-xl font-bold text-text-primary">能用来干嘛</h3>
        <el-text class="rpa-welcome__section-desc block self-stretch text-sm text-text-secondary">
          这些场景都是通用形态：具体站点怎么点，由你自己用动作库拼出来。
        </el-text>
      </div>
      <div class="rpa-welcome__scene-grid grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <el-card v-for="scene in scenes" :key="scene.key" class="rpa-welcome__scene-card" shadow="hover">
          <h4 class="rpa-welcome__scene-title text-base font-bold text-text-primary">{{ scene.title }}</h4>
          <el-text class="rpa-welcome__scene-desc mt-2 block self-stretch text-sm leading-relaxed text-text-secondary">
            {{ scene.description }}
          </el-text>
        </el-card>
      </div>
    </section>

    <!-- 三步上手 -->
    <section class="rpa-welcome__steps flex flex-col gap-3">
      <div class="rpa-welcome__section-head flex flex-col gap-1">
        <h3 class="rpa-welcome__section-title text-xl font-bold text-text-primary">三步上手</h3>
        <el-text class="rpa-welcome__section-desc block self-stretch text-sm text-text-secondary">
          从零到跑通一条工作流，只需要下面三步。
        </el-text>
      </div>
      <div class="rpa-welcome__step-grid grid grid-cols-1 gap-4 md:grid-cols-3">
        <el-card v-for="(step, index) in steps" :key="step.key" class="rpa-welcome__step-card" shadow="hover">
          <div class="rpa-welcome__step-head flex items-center gap-3">
            <el-tag class="rpa-welcome__step-index" type="primary" effect="dark" round size="large">
              {{ index + 1 }}
            </el-tag>
            <h4 class="rpa-welcome__step-title text-base font-bold text-text-primary">{{ step.title }}</h4>
          </div>
          <el-text class="rpa-welcome__step-desc mt-3 block self-stretch text-sm leading-relaxed text-text-secondary">
            {{ step.description }}
          </el-text>
        </el-card>
      </div>
    </section>

    <!-- 动作库概览（按内置动作归类，不逐条罗列） -->
    <section class="rpa-welcome__actions flex flex-col gap-3">
      <div class="rpa-welcome__section-head flex flex-col gap-1">
        <h3 class="rpa-welcome__section-title text-xl font-bold text-text-primary">动作库概览</h3>
        <el-text class="rpa-welcome__section-desc block self-stretch text-sm text-text-secondary">
          工作流由动作拼成。动作库按用途分成下面几类，动作参数、分支条件与循环都能在画布上直接配。
        </el-text>
      </div>
      <div class="rpa-welcome__action-grid grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div v-for="category in actionCategories" :key="category.key"
          class="rpa-welcome__action-item flex flex-col gap-1 rounded-xl border border-border-light bg-bg-overlay p-4">
          <span class="rpa-welcome__action-title text-base font-bold text-text-primary">{{ category.title }}</span>
          <el-text class="rpa-welcome__action-desc block self-stretch text-sm text-text-secondary">{{ category.items }}</el-text>
        </div>
      </div>
    </section>

    <!-- 上手前先知道 -->
    <section class="rpa-welcome__tips flex flex-col gap-3">
      <div class="rpa-welcome__section-head flex flex-col gap-1">
        <h3 class="rpa-welcome__section-title text-xl font-bold text-text-primary">上手前先知道</h3>
        <el-text class="rpa-welcome__section-desc block self-stretch text-sm text-text-secondary">
          几条容易踩到的限制与成本口径，提前知道能少走弯路。
        </el-text>
      </div>
      <div class="rpa-welcome__tip-list flex flex-col gap-2">
        <el-alert v-for="tip in tips" :key="tip.key" class="rpa-welcome__tip" type="info" :closable="false" show-icon
          :title="tip.title" :description="tip.description" />
      </div>
    </section>

    <!-- 常见问题：原创使用说明，帮助读者判断工作流是否适合自己 -->
    <section class="rpa-welcome__faq flex flex-col gap-3">
      <div class="rpa-welcome__section-head flex flex-col gap-1">
        <h3 class="rpa-welcome__section-title text-xl font-bold text-text-primary">常见问题</h3>
        <el-text class="rpa-welcome__section-desc block self-stretch text-sm text-text-secondary">
          关于成本、安全边界与运行方式的几处常见疑问。
        </el-text>
      </div>
      <div class="rpa-welcome__faq-list flex flex-col gap-3">
        <el-card v-for="faq in rpaFaqs" :key="faq.question" class="rpa-welcome__faq-card" shadow="never">
          <h4 class="rpa-welcome__faq-question m-0 text-base font-bold text-text-primary">{{ faq.question }}</h4>
          <el-text class="rpa-welcome__faq-answer mt-2 block text-sm leading-7 text-text-regular">
            {{ faq.answer }}
          </el-text>
        </el-card>
      </div>
    </section>

    <!-- 底部主 CTA -->
    <section
      class="rpa-welcome__cta flex flex-col gap-4 rounded-2xl border border-primary-light-8 bg-primary-light-9 p-6 md:flex-row md:items-center md:justify-between">
      <div class="rpa-welcome__cta-text flex min-w-0 flex-col gap-1 md:max-w-2xl">
        <h3 class="rpa-welcome__cta-title text-xl font-bold text-text-primary">现在就动手：跑通第一条工作流</h3>
        <el-text class="rpa-welcome__cta-desc block self-stretch text-sm text-text-secondary">
          进入工作流管理新建一条工作流，选好浏览器与动作后点「立即运行」，运行记录里能看到每一步的结果与失败分类。
        </el-text>
      </div>
      <div class="rpa-welcome__cta-actions flex flex-wrap items-center gap-3 md:shrink-0">
        <el-button class="rpa-welcome__cta-primary" type="primary" size="large" @click="goWorkflowManagement">
          开始使用
        </el-button>
        <el-button class="rpa-welcome__cta-browser" size="large" @click="goFingerprintList">
          创建 / 选择浏览器
        </el-button>
        <el-button class="rpa-welcome__cta-actions-link" size="large" text @click="goActionManagement">
          浏览动作库
        </el-button>
      </div>
    </section>
  </FlexContainer>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import FlexContainer from '@/components/CommonCompo/Bili-Container-Compo/FlexContainer.vue'
import BiliPageHeader from '@/components/CommonCompo/Bili-Container-Compo/BiliPageHeader.vue'
import { RouteName } from '@/models/router'

defineOptions({ name: 'RpaWelcome' })

/** Hero 下方四个能力柱 */
interface WelcomePillar {
  key: string
  label: string
}

/** 「为什么用它」卡片 */
interface WelcomeFeature {
  key: string
  title: string
  description: string
}

/** 「能用来干嘛」场景卡 */
interface WelcomeScene {
  key: string
  title: string
  description: string
}

/** 「三步上手」步骤 */
interface WelcomeStep {
  key: string
  title: string
  description: string
}

/** 动作库分类（只按用途归类，不列具体动作清单） */
interface WelcomeActionCategory {
  key: string
  title: string
  items: string
}

/** 提示区条目 */
interface WelcomeTip {
  key: string
  title: string
  description: string
}

const router = useRouter()

const heroPillars: WelcomePillar[] = [
  { key: 'token', label: '重复执行 0 token' },
  { key: 'editor', label: '可视化编排' },
  { key: 'browser', label: '真实浏览器执行' },
  { key: 'stream', label: '实时视频流' }
]

/** 「让大模型直接执行」的代价（成本对比左栏） */
const tokenPains: string[] = [
  '每跑一次都要重新读页面、重新推理、逐步决策，token 按「步骤数 × 执行次数」累积。',
  '同一件事跑第 100 次，就是第 100 次付费。',
  '每次结果还可能有细微差异，出问题只能回头猜。'
]

/** 「交给工作流」的收益（成本对比右栏） */
const tokenGains: string[] = [
  '执行的是确定性的动作序列，引擎全程不请求模型 —— 重复跑多少次 token 都是 0。',
  '需要理解 / 生成的那一步再挂 LLM 动作，钱只花在真正需要判断的地方。',
  '同一份工作流可复用到多个浏览器实例，边际成本只剩机器时间。'
]

const features: WelcomeFeature[] = [
  {
    key: 'token',
    title: '重复执行不烧 token',
    description:
      '执行引擎本身不做任何模型调用：同一流程跑 1 次还是 100 次，token 消耗都是 0；只有你显式加入的 LLM 动作才会请求模型。'
  },
  {
    key: 'editor',
    title: '可视化编排',
    description:
      '把动作从动作库拖到画布上填参数即可；支持 if/else 分支与循环，参数可校验、可单步执行，确认无误再整条运行。'
  },
  {
    key: 'browser',
    title: '真实浏览器执行',
    description:
      '工作流跑在真实浏览器实例里：先创建浏览器指纹、再启动实例；多实例可分别配置代理与平台版本，彼此独立。'
  },
  {
    key: 'stream',
    title: '有画面可观测',
    description:
      '执行过程通过 WebRTC 实时视频流回传，可切换清晰度档位；卡在哪一步直接看画面，不用靠猜。'
  },
  {
    key: 'records',
    title: '跑完有据可查',
    description:
      '每次运行都有运行记录与操作日志（失败带失败分类），处理过的资源会标记结果，不会重复处理同一份数据。'
  },
  {
    key: 'trigger',
    title: '手动或定时触发',
    description:
      '想跑就点「立即运行」，也可以配 cron 表达式按周期自动跑；两种触发共用同一份工作流与同一套记录。'
  }
]

const scenes: WelcomeScene[] = [
  {
    key: 'llm-once',
    title: '把大模型的一次性推理固化下来',
    description:
      '需要模型判断的那一步用 LLM 动作跑通（结果写入变量），确定性步骤固化成动作；之后重复执行不再花 token。'
  },
  {
    key: 'routine',
    title: '周期性互动 / 活动参与',
    description: '每天或每周固定要做的签到、互动、活动参与类操作，交给定时触发，不用守着时间点。'
  },
  {
    key: 'inspect',
    title: '定时巡检与状态确认',
    description: '按 cron 周期打开页面核对状态，发现异常时用通知动作提醒。'
  },
  {
    key: 'collect',
    title: '页面数据采集与结果落库',
    description: '在页面上取数后写入业务库，并用资源结果标记避免同一份数据被重复处理。'
  },
  {
    key: 'multi',
    title: '多账号 / 多实例批量执行',
    description: '一个浏览器指纹对应一个账号，同一份工作流可以在多个实例上批量跑。'
  },
  {
    key: 'branch',
    title: '跨系统取数后按条件分支',
    description: '先通过外部数据获取（RPC / HTTP）拿到数据，再按条件走不同分支分别处理。'
  }
]

const steps: WelcomeStep[] = [
  {
    key: 'prepare',
    title: '准备浏览器',
    description: '创建或选择一个浏览器指纹，启动浏览器实例；代理、平台与版本都在指纹里配好。'
  },
  {
    key: 'compose',
    title: '编排工作流',
    description: '新建工作流 → 从动作库拖拽动作 → 填参数 → 用分支 / 循环串成流程 → 单步调试通过。'
  },
  {
    key: 'run',
    title: '上线运行',
    description: '设置手动或 cron 定时触发 → 在运行记录与操作日志里看结果，异常按失败分类定位。'
  }
]

const actionCategories: WelcomeActionCategory[] = [
  { key: 'page', title: '页面操作', items: '导航、点击、输入、滚动' },
  { key: 'wait', title: '等待与响应捕获', items: '等元素出现、等接口响应' },
  { key: 'fetch', title: '数据取数与外部取数', items: '页面取数、RPC / HTTP 取外部数据' },
  { key: 'flow', title: '条件与循环', items: 'if/else 分支、循环遍历' },
  { key: 'screenshot', title: '截图', items: '关键时刻留证' },
  { key: 'notify', title: '通知', items: '站内系统通知 + 外部推送' },
  { key: 'resource', title: '资源结果标记', items: '记录业务主键，避免重复处理' },
  { key: 'llm', title: 'LLM 相关动作', items: '调用大模型处理文本' }
]

interface WelcomeFaq {
  question: string
  answer: string
}

const rpaFaqs: WelcomeFaq[] = [
  {
    question: '工作流执行会消耗大模型 token 吗？',
    answer:
      '执行引擎本身不调用任何大模型，只按编排好的动作序列驱动浏览器。只有你在画布里显式加入了 LLM 动作，且运行流程走到该节点时，才会产生模型请求与 token 消耗。'
  },
  {
    question: '为什么一定要先创建浏览器指纹？',
    answer:
      '浏览器指纹决定了一个独立的执行环境：代理、平台版本、窗口参数都随指纹保存，每个实例同一时刻只跑一条工作流。把不同账号放在不同实例里，可以避免互相抢占登录态与运行队列。'
  },
  {
    question: '执行过程中卡住了怎么排查？',
    answer:
      '可以先看实时视频流确认页面停在哪一步，再到运行记录与操作日志里定位失败动作及失败分类。条件分支与循环支持单步调试，建议先用小批量数据跑通再定时上线。'
  },
  {
    question: '一次编排能复用给多个账号吗？',
    answer:
      '可以。同一份工作流可以绑定到不同的浏览器实例上分别运行；如果动作或工作流被设为公开，还能在社区广场被他人 Fork，并在上游更新后同步改动。'
  },
  {
    question: '定时触发和手动运行共用记录吗？',
    answer:
      '共用。无论点「立即运行」还是由 cron 表达式触发，走的都是同一份工作流定义，运行记录、操作日志与资源结果标记也统一归集，方便按时间线回溯。'
  }
]

const tips: WelcomeTip[] = [
  {
    key: 'token-cost',
    title: 'token 只花在 LLM 动作上',
    description:
      '执行引擎本身不调用模型；要压成本，先看工作流里挂了几个 LLM 动作、每次执行是否一定会走到它们。'
  },
  {
    key: 'exclusive',
    title: '浏览器实例有占用互斥',
    description: '同一个浏览器实例同一时刻只能跑一条工作流；要切换实例或调试，先停止当前运行。'
  },
  {
    key: 'retention',
    title: '日志与资源有容量上限',
    description: '操作日志按保留天数 + 固定行数上限清理，资源记录也按行数上限从旧到新清理，超限的旧记录会被删掉。'
  },
  {
    key: 'share',
    title: '动作与工作流可公开复用',
    description: '把动作或工作流设为公开后会出现在社区广场，其他人可以 Fork 复用；Fork 副本还能同步上游更新。'
  }
]

function goWorkflowManagement() {
  void router.push({ name: RouteName.RPA_BROWSER_WORKFLOW_MANAGEMENT })
}

function goFingerprintList() {
  void router.push({ name: RouteName.RPA_BROWSER_FINGERPRINT_LIST })
}

function goActionManagement() {
  void router.push({ name: RouteName.RPA_BROWSER_ACTION_MANAGEMENT })
}
</script>
