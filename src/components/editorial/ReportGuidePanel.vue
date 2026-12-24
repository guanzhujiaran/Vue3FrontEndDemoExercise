<template>
  <section class="report-guide-panel rounded-2xl border border-border-light bg-bg-secondary px-5 py-6 lg:px-8">
    <el-text class="report-guide-panel__title m-0 block text-lg font-semibold text-text-primary" tag="h2">
      数据报告是怎么生成的
    </el-text>
    <el-text class="report-guide-panel__intro mt-2 block text-sm leading-8 text-text-regular" tag="p">
      周报、月报与年报不是手工撰写的文章，而是本站基于自有抽奖数据库按固定周期自动汇总后生成的文字解读。了解下面的口径，可以更准确地比较不同期次之间的变化。
    </el-text>

    <div class="report-guide-panel__grid mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
      <div
        v-for="item in items"
        :key="item.title"
        class="report-guide-panel__item rounded-xl border border-border-light bg-bg p-4"
      >
        <el-text class="report-guide-panel__item-title m-0 block text-sm font-semibold text-text-primary" tag="h3">
          {{ item.title }}
        </el-text>
        <el-text class="report-guide-panel__item-desc mt-2 block text-sm leading-7 text-text-secondary" tag="p">
          {{ item.desc }}
        </el-text>
      </div>
    </div>

    <div class="report-guide-panel__footer mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border-lighter pt-4">
      <el-text class="report-guide-panel__caveat text-xs leading-6 text-text-secondary" tag="p">
        报告生成后，历史活动仍可能因原动态删除或结果补录而发生变化；跨期对比读的是各自生成时刻的快照，不等同于对实时库的重新计算。
      </el-text>
      <el-link class="report-guide-panel__link text-sm!" href="/app/about"
        @click="onSpaLinkClick($event, () => goTo('/app/about'))">
        阅读完整数据说明
      </el-link>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { onSpaLinkClick } from '@/utils/PageOpen/spaLink.ts'

interface GuideItem {
  title: string
  desc: string
}

const router = useRouter()
const goTo = (path: string) => router.push(path)

const items: GuideItem[] = [
  {
    title: '统计窗口',
    desc: '周报按自然周（周一至周日）汇总，月报按自然月汇总，年报按自然年汇总。报告生成于窗口结束后的固定时间，因此最新一期通常不包含尚未结束的当天数据。'
  },
  {
    title: '收录量与开奖场次',
    desc: '收录量是窗口内首次写入本站数据库的去重活动条数；开奖场次统计的是开奖时间落在窗口内的活动。两者口径不同，收录量可能高于当期开奖场次。'
  },
  {
    title: '参与人次与中奖记录',
    desc: '参与人次来自活动页面公开显示的参与数加总，同一用户参加多场活动会重复计入；中奖记录来自后续补录的公开开奖结果，结果采集有延迟时，当期数字可能低于实际开奖数。'
  },
  {
    title: '大奖判定',
    desc: '「大奖」是本站依据奖品描述与稀缺度做的启发式标记，用于快速筛选值得关注的活动，并非官方评级，也不代表任何中奖概率或市场价值。'
  },
  {
    title: '类型分布与趋势',
    desc: '按官方、预约、充电、话题、直播等分类分别统计新增与开奖趋势，用来观察活动结构随时间的变化；某一类型占比上升，也可能只是采集覆盖率变化所致。'
  },
  {
    title: '数据边界',
    desc: '本站只读取公开可访问的信息，不抓取需要登录或权限才能看到的名单。原动态被删除、开奖结果仅在站外公布时，相应条目会保留在数据库里但可能缺少结果字段。'
  }
]
</script>
