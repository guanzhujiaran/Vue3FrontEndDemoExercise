<template>
  <div class="about-view mx-auto w-full max-w-4xl px-5 pb-16 pt-8 lg:px-8">
    <header class="about-view__header mb-8">
      <el-text class="about-view__eyebrow mb-2 block text-sm font-semibold text-primary" tag="span">
        关于本站
      </el-text>
      <el-text class="about-view__title m-0 block text-3xl font-bold text-text-primary" tag="h1">
        关于 BiliExplosion
      </el-text>
      <el-text class="about-view__lead mt-3 block text-base leading-8 text-text-regular" tag="p">
        BiliExplosion 是一个由个人独立开发并运营的非官方第三方数据整理工具。我们把哔哩哔哩上公开可见的抽奖活动信息整理成便于检索、筛选与回顾的结构化数据，并在此之上提供周期性的数据报告与浏览器自动化工具。本站与哔哩哔哩及其关联公司没有隶属、授权或合作关系。
      </el-text>
    </header>

    <section class="about-view__section mb-8">
      <el-text class="about-view__section-title mb-3 block text-xl font-semibold text-text-primary" tag="h2">
        我们做什么，不做什么
      </el-text>
      <el-text class="about-view__text mb-3 block text-sm leading-8 text-text-regular" tag="p">
        我们做的是「公开信息的整理与解释」：定时读取公开可访问的抽奖动态、活动页面与直播间公开信息，提取开奖时间、奖品档位、参与条件、发起者 UID 与互动数据，再按官方抽奖、预约抽奖、充电抽奖、话题抽奖、直播抽奖等类型归档。所有条目都保留指向原动态的链接，方便你回到来源页核对。
      </el-text>
      <el-text class="about-view__text mb-3 block text-sm leading-8 text-text-regular" tag="p">
        我们不做的是「代办、代抽或索取凭据」：本站不代你参与任何抽奖，不代你登录或操作 B 站账号，不索取 B 站账号、密码、短信验证码或 SESSDATA、bili_jct 等 Cookie。本站的登录体系是独立自建的，用于保存你在本站的收藏、反馈与工作流配置，与 B 站账号完全无关。
      </el-text>
      <el-text class="about-view__text block text-sm leading-8 text-text-regular" tag="p">
        站点内展示的「B 站」「哔哩哔哩」「官方抽奖」等字样，仅用于说明数据来源和活动类别；「官方抽奖」指的是由 B 站官方账号发起的活动，并不表示本站是官方服务。完整边界见
        <el-link class="about-view__inline-link text-sm!" href="/app/disclaimer"
          @click="onSpaLinkClick($event, () => goTo('/app/disclaimer'))">免责声明</el-link>。
      </el-text>
    </section>

    <section class="about-view__section mb-8">
      <el-text class="about-view__section-title mb-3 block text-xl font-semibold text-text-primary" tag="h2">
        数据来源与更新方式
      </el-text>
      <el-text class="about-view__text mb-3 block text-sm leading-8 text-text-regular" tag="p">
        抽奖条目来自公开页面与公开接口的只读采集。采集任务按类型周期执行，把原始动态解析成统一字段后写入本站数据库；开奖结果、中奖信息则依赖后续的结果抓取，因此同一条活动在刚开奖时可能仍显示「待抓结果」。页面上的倒计时与参与人数是抓取时刻的快照，不等于当前实时值，实际参与条件与中奖名单请以 B 站原页面为准。
      </el-text>
      <el-text class="about-view__text mb-3 block text-sm leading-8 text-text-regular" tag="p">
        抽奖活动存在被发起人删除、提前结束或规则变更的情况，本站已收录的条目可能暂时取不到原动态。我们保留原记录以便回溯统计，并在取数失败时给出提示，而不静默伪造数据。
      </el-text>
      <el-text class="about-view__text block text-sm leading-8 text-text-regular" tag="p">
        除抽奖数据外，本站还整理山姆会员商店的公开商品信息，并提供 RPA 浏览器这一独立工具：它把重复性的网页操作编排成可复用的工作流，支持可视化编排、真实浏览器执行与实时画面观测。RPA 功能是本站的原创产品能力，与抽奖数据整理是两个独立模块，详见
        <el-link class="about-view__inline-link text-sm!" href="/app/rpa-intro"
          @click="onSpaLinkClick($event, () => goTo('/app/rpa-intro'))">RPA 功能介绍</el-link>。
      </el-text>
    </section>

    <section class="about-view__section mb-8">
      <el-text class="about-view__section-title mb-3 block text-xl font-semibold text-text-primary" tag="h2">
        统计口径怎么读
      </el-text>
      <el-text class="about-view__text mb-3 block text-sm leading-8 text-text-regular" tag="p">
        「累计总量」指本站数据库收录的该类型活动条数，不含重复抓取；「未开奖」是截止时间尚未到达且尚未记录开奖结果的条目；「24h 内开奖」按当前时间向后 24 小时的开奖窗口计算；「待抓结果」是已过开奖时间但结果尚未抓取完成的条目，数字偏高通常意味着结果采集存在积压，而非中奖人数增加。
      </el-text>
      <el-text class="about-view__text mb-3 block text-sm leading-8 text-text-regular" tag="p">
        「参与人次」来自活动页面公开显示的参与数量，是对不同活动参与数的加总，同一用户参加多场活动会被重复计入，因此不是独立人数。「大奖」是本站按奖品价值与稀缺度做的启发式标记，仅作筛选参考，不构成任何中奖概率或价值承诺。
      </el-text>
      <el-text class="about-view__text block text-sm leading-8 text-text-regular" tag="p">
        周报、月报与年报由系统在固定周期对上述数据做汇总后生成文字解读，说明本期收录量、开奖场次、参与人次与类型分布的变化。这些内容属于本站基于自有数据库产出的原创分析，可在
        <el-link class="about-view__inline-link text-sm!" href="/app/lot-data/bili-data/report"
          @click="onSpaLinkClick($event, () => goTo('/app/lot-data/bili-data/report'))">数据报告</el-link>
        查看；关于报告指标的定义也可在报告页的「统计口径说明」中读到。
      </el-text>
    </section>

    <section class="about-view__section mb-8">
      <el-text class="about-view__section-title mb-3 block text-xl font-semibold text-text-primary" tag="h2">
        常见问题
      </el-text>
      <div class="about-view__faq flex flex-col gap-3">
        <el-card v-for="item in faqs" :key="item.question" class="about-view__faq-card" shadow="never">
          <el-text class="about-view__faq-question m-0 block text-base font-semibold text-text-primary" tag="h3">
            {{ item.question }}
          </el-text>
          <el-text class="about-view__faq-answer mt-2 block text-sm leading-7 text-text-regular" tag="p">
            {{ item.answer }}
          </el-text>
        </el-card>
      </div>
    </section>

    <section class="about-view__section mb-8">
      <el-text class="about-view__section-title mb-3 block text-xl font-semibold text-text-primary" tag="h2">
        联系我们与反馈
      </el-text>
      <el-text class="about-view__text mb-3 block text-sm leading-8 text-text-regular" tag="p">
        如果你发现某条活动信息有误、页面功能异常，或对数据口径有疑问，欢迎通过邮件联系
        <el-link class="about-view__inline-link text-sm!" href="mailto:guanzhujiaran2022@163.com"
          :rel="LINK_REL" :referrerpolicy="LINK_REFERRER_POLICY">guanzhujiaran2022@163.com</el-link>
        。来信时建议附上对应页面链接、活动 ID 或截图，方便定位问题。也可以登录后在站内「提交反馈」入口直接提交，反馈会进入同一处理流程。
      </el-text>
      <el-text class="about-view__text block text-sm leading-8 text-text-regular" tag="p">
        本站由个人在业余时间维护，不提供商业客服，也不以保证每日逐条回复，但会按「数据错误 &gt; 功能故障 &gt; 使用建议」的优先级处理。关于个人信息收集与第三方服务的完整说明，请阅读
        <el-link class="about-view__inline-link text-sm!" href="/app/privacy-policy"
          @click="onSpaLinkClick($event, () => goTo('/app/privacy-policy'))">隐私政策</el-link>。
      </el-text>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { LINK_REL, LINK_REFERRER_POLICY } from '@/utils/PageOpen/linkPolicy'
import { onSpaLinkClick } from '@/utils/PageOpen/spaLink.ts'

interface FaqItem {
  question: string
  answer: string
}

const router = useRouter()
const goTo = (path: string) => router.push(path)

const faqs: FaqItem[] = [
  {
    question: '本站和哔哩哔哩是什么关系？',
    answer:
      '没有任何官方关系。本站是个人独立运营的第三方数据整理工具，只读取公开信息，不接收 B 站授权，也不代表哔哩哔哩发表任何意见。'
  },
  {
    question: '为什么页面上的参与人数和原动态不一致？',
    answer:
      '页面展示的是采集任务最后一次抓到原页面时的快照。原动态在两次采集之间持续增长，因此本站数字通常滞后于原页面；参与抽奖请以 B 站原动态的实时规则与人数为准。'
  },
  {
    question: '在本站登录需要填 B 站密码或扫码吗？',
    answer:
      '不需要，也请不要填写。本站登录使用自建账号体系或 Gitee 授权，任何以本站名义索取 B 站账号、密码、验证码或 Cookie 的页面都不是本站提供的。'
  },
  {
    question: '为什么某条已开奖的活动还显示「待抓结果」？',
    answer:
      '开奖结果由独立的后续任务抓取，受原页面可见性与采集节奏影响，可能晚于开奖时间。等结果抓取完成后，对应条目会自动补上中奖信息并计入数据报告。'
  },
  {
    question: '本站会帮我自动参与抽奖吗？',
    answer:
      '不会。本站只做信息查询与整理，不代为转发、评论、预约或执行任何账号操作。站点内的 RPA 浏览器是通用的网页自动化编排工具，需要由使用者自行创建工作流并明确每一步动作。'
  },
  {
    question: '如何更正一条错误的数据？',
    answer:
      '把活动链接或页面上的 ID 通过邮件发给我们，并说明哪几个字段有误。核实来源后我们会修正或移除该条目，并在下一次数据报告中采用修正后的口径。'
  }
]
</script>
