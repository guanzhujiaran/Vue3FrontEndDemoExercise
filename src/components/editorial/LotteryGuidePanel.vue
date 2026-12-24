<template>
  <section class="lottery-guide-panel rounded-2xl border border-border-light bg-bg-secondary px-5 py-6 lg:px-8">
    <div class="lottery-guide-panel__head mb-4 flex flex-wrap items-center justify-between gap-2">
      <el-text class="lottery-guide-panel__title m-0 block text-lg font-semibold text-text-primary" tag="h2">
        {{ guide.title }}
      </el-text>
      <el-tag class="lottery-guide-panel__tag" type="info" effect="plain" round>数据说明</el-tag>
    </div>

    <el-text class="lottery-guide-panel__intro m-0 block text-sm leading-8 text-text-regular" tag="p">
      {{ guide.intro }}
    </el-text>

    <div class="lottery-guide-panel__grid mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
      <div
        v-for="item in guide.points"
        :key="item.title"
        class="lottery-guide-panel__item rounded-xl border border-border-light bg-bg p-4"
      >
        <el-text class="lottery-guide-panel__item-title m-0 block text-sm font-semibold text-text-primary" tag="h3">
          {{ item.title }}
        </el-text>
        <el-text class="lottery-guide-panel__item-desc mt-2 block text-sm leading-7 text-text-secondary" tag="p">
          {{ item.desc }}
        </el-text>
      </div>
    </div>

    <div class="lottery-guide-panel__footer mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border-lighter pt-4">
      <el-text class="lottery-guide-panel__caveat text-xs leading-6 text-text-secondary" tag="p">
        所有条目均为公开信息的结构化快照，开奖时间、奖品与参与条件请以 B 站原动态为准；本站不代为参与抽奖，也不索取 B 站账号凭据。
      </el-text>
      <el-link class="lottery-guide-panel__link text-sm!" href="/app/about"
        @click="onSpaLinkClick($event, () => goTo('/app/about'))">
        了解站点与统计口径
      </el-link>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { onSpaLinkClick } from '@/utils/PageOpen/spaLink.ts'

type GuideCategory = 'home' | 'official' | 'reserve' | 'charge' | 'topic' | 'live'

interface GuidePoint {
  title: string
  desc: string
}

interface GuideContent {
  title: string
  intro: string
  points: GuidePoint[]
}

const props = withDefaults(defineProps<{ category?: GuideCategory }>(), { category: 'home' })

const router = useRouter()
const goTo = (path: string) => router.push(path)

const GUIDES: Record<GuideCategory, GuideContent> = {
  home: {
    title: '如何读懂本站的抽奖数据',
    intro:
      '本站按活动类型把 B 站公开抽奖动态整理成统一结构，方便按开奖时间、奖品与发起者检索。数据来自公开页面的周期性采集，目的是省去手动翻找大量动态的时间，而不是替代原活动页面。',
    points: [
      {
        title: '分类与来源',
        desc: '官方抽奖来自 B 站官方账号发布的转发活动；预约、充电、话题与直播抽奖分别对应不同的参与入口。每条卡片都附带原动态链接，可以随时回到来源核对。'
      },
      {
        title: '时间口径',
        desc: '「距开奖」与「24h 内开奖」依据活动页面标注的开奖时间计算。活动可能延期或提前结束，临近开奖时建议直接打开原动态确认。'
      },
      {
        title: '结果补录',
        desc: '开奖之后，中奖结果由独立任务后续抓取并回填。已开奖但显示「待抓结果」，说明结果尚未采集完成，不代表没有中奖者。'
      },
      {
        title: '数据解读',
        desc: '首页概览与周期报告基于本站自有数据库汇总，说明收录量、参与人次与类型分布的变化趋势；参与人次为各活动公开数字之和，不代表独立用户数。'
      }
    ]
  },
  official: {
    title: '官方抽奖：数据范围与参与提示',
    intro:
      '这一页汇总由 B 站官方账号发起的转发抽奖活动。官方活动通常有明确的截止时间、奖品档位与参与条件，但也常伴随较多的参与人数与复杂的分层规则，因此核对原文尤为重要。',
    points: [
      {
        title: '「官方」指发起者身份',
        desc: '此处「官方」指由 B 站官方账号或品牌认证账号发起活动，仅描述数据来源类别，不表示本站与哔哩哔哩存在隶属或授权关系。'
      },
      {
        title: '参与条件以原动态为准',
        desc: '除转发外，部分活动还会要求关注、评论、点赞或完成预约、充电等额外步骤。本站只记录页面上公开可见的条件摘要，完整规则请点击「查看源动态」。'
      },
      {
        title: '奖品与名额',
        desc: '一等奖、二等奖等档位信息按抓取时的页面结构整理，实物奖品可能受库存、地区或兑换期限限制；中奖后的兑奖流程由活动发起方负责。'
      },
      {
        title: '结果回填有延迟',
        desc: '开奖时间到达后，中奖名单不会立刻出现在页面里。待结果抓取任务完成后，对应条目才会补上中奖信息与原开奖动态。'
      }
    ]
  },
  reserve: {
    title: '预约抽奖：先看截止时间再看开奖时间',
    intro:
      '预约抽奖通常包含「预约截止」和「开奖」两个时间点，有些活动要求先完成预约、再等待开奖。这一页把两类时间分开呈现，减少把预约截止误当成开奖时间的情况。',
    points: [
      {
        title: '两个时间不要混淆',
        desc: '预约截止意味着参与资格关闭，不等于马上开奖；开奖时间才是抽取结果的时点。列表与卡片会尽量同时展示这两个字段。'
      },
      {
        title: '订阅与提醒',
        desc: '预约类活动往往与作品上线或直播档期绑定，建议以原活动页的预约状态为准，本站不会替你完成预约操作。'
      },
      {
        title: '名额与奖品',
        desc: '同一场预约活动可能设置多档奖品，参与人数在截止前会持续变化，本站记录的是采集时刻的快照。'
      },
      {
        title: '异常状态',
        desc: '若活动被取消或提前结束，原页面可能已无法访问；本站保留历史记录用于回顾，具体结果仍以发起方公告为准。'
      }
    ]
  },
  charge: {
    title: '充电抽奖：参与门槛与数据口径',
    intro:
      '充电抽奖面向 UP 主的充电用户，通常把充电档位或时长作为参与条件。这一页整理公开可访问的充电活动信息，方便对照不同 UP 主的活动时间与奖品设置。',
    points: [
      {
        title: '充电不等于自动中奖',
        desc: '充电是内容支持行为，相关抽奖只是部分 UP 主设置的回馈方式。是否具备参与资格、如何抽取，均按活动作者在原动态中的说明执行。'
      },
      {
        title: '档位与时间',
        desc: '部分活动按充电档位划分奖品或抽取机会，本站会在可见范围内保留档位信息；页面未披露的规则不做推测。'
      },
      {
        title: '不收集支付信息',
        desc: '本站不接入任何支付或充电流程，也不记录你的付费行为；参与充电请只在 B 站官方客户端或网页完成。'
      },
      {
        title: '结果来源',
        desc: '开奖结果由公开动态补录，若作者只在充电专属内容里公布名单，本站可能无法抓到完整结果并会标注为待补录。'
      }
    ]
  },
  topic: {
    title: '话题抽奖：按话题聚合的公开活动',
    intro:
      '话题抽奖围绕特定话题标签展开，发起人既可能是官方账号，也可能是普通 UP 主。这一页按话题维度整理相关动态，便于观察同一话题下活动的集中程度与时间分布。',
    points: [
      {
        title: '话题与转发条件',
        desc: '参与这类活动通常需要带指定话题发布动态或转发原动态。话题名称与附加条件以活动原文为准，本站仅做归类展示。'
      },
      {
        title: '发起者差异较大',
        desc: '话题活动的组织方式、奖品来源与开奖公信力差异较大，建议在参与前查看发起者过往开奖记录与原动态评论区的公开讨论。'
      },
      {
        title: '聚合口径',
        desc: '同一话题下的多条活动会分别收录，不按发起者合并；若同一动态带有多个话题，可能被归入不同话题的检索结果。'
      },
      {
        title: '风险提示',
        desc: '任何要求提供账号密码、验证码或站外转账的「抽奖」都不属于正常活动，本站也不会以抽奖名义发起此类要求。'
      }
    ]
  },
  live: {
    title: '直播抽奖：金宝箱、天选时刻与直播间红包',
    intro:
      '直播间内的抽奖形式与动态转发不同，常见有金宝箱、天选时刻、红包与人气红包等。这类活动时效短、与主播开播时段强相关，本站按直播间公开信息整理，方便回顾与查找。',
    points: [
      {
        title: '时效短、状态变化快',
        desc: '直播间抽奖往往在几分钟内结束，页面上的状态与参与人数是采集时刻的快照，回头查看时可能已显示结束。'
      },
      {
        title: '参与入口在直播间',
        desc: '本站只做信息展示，不提供直播间内的参与能力。是否可领取、是否满足条件，需进入对应直播间实时确认。'
      },
      {
        title: '多种玩法分开标注',
        desc: '金宝箱、天选时刻、红包与人气红包的触发条件和奖品形式各不相同，列表会尽量保留玩法类型，便于区分统计。'
      },
      {
        title: '中奖记录',
        desc: '直播间中奖信息依赖公开可访问的记录补录，未公开或仅站内可见的结果不会出现在统计中，因此该类型的结果覆盖率低于动态抽奖。'
      }
    ]
  }
}

const guide = computed(() => GUIDES[props.category])
</script>
