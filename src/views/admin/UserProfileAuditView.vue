<template>
  <div class="user-profile-audit flex flex-col gap-4">
    <!-- 审核总览：资料是「先发后审」，这里统计的是历史单据（已通过 / 已驳回 / 已下架） -->
    <AuditOverviewCard
      class="user-profile-audit__overview"
      :statistics="statistics"
      :status-labels="STATUS_LABELS"
      total-label="资料变更单据总数"
    />

    <AdminAuditTabs
      v-model="activeTab"
      class="user-profile-audit__tabs"
      title="资料审核（昵称 / 个性签名，先发后审）"
      :tabs="AUDIT_TABS"
      :loading="loading"
      @refresh="refresh"
    />

    <LoadingWrap :loading="loading" :rows="6">
      <EmptyState v-if="!loading && items.length === 0" text="暂无资料变更记录" />
      <div v-else class="user-profile-audit__table h-[calc(100vh-320px)] min-h-105">
        <el-auto-resizer>
          <template #default="{ height, width }">
            <el-table-v2
              :columns="auditColumns"
              :data="items"
              :width="width"
              :height="fitTableHeight(height)"
              :row-height="72"
              :header-height="44"
              :footer-height="total > pageSize ? 64 : 0"
              row-key="pk"
              fixed
            >
              <template #header-cell="{ column }">
                <span class="user-profile-audit__th">{{ column.title }}</span>
              </template>

              <template #cell="{ column, rowData }">
                <!-- 用户：头像 + 当前昵称 + mid -->
                <template v-if="column.key === 'user'">
                  <div class="user-profile-audit__user flex items-center gap-2">
                    <el-avatar :size="28" :src="rowData.authorAvatar || BiliImg.face.noface" />
                    <div class="flex min-w-0 flex-col">
                      <el-text class="user-profile-audit__user-name truncate text-sm" truncated>
                        {{ rowData.authorName || '未知用户' }}
                      </el-text>
                      <el-text class="user-profile-audit__user-mid text-xs" type="info" truncated>
                        mid:{{ rowData.midStr }}
                      </el-text>
                    </div>
                  </div>
                </template>

                <!-- 字段：昵称 / 个性签名 -->
                <template v-else-if="column.key === 'field'">
                  <el-tag
                    class="user-profile-audit__field-tag"
                    size="default"
                    effect="light"
                    :type="rowData.field === 'uname' ? 'primary' : 'success'"
                  >
                    {{ rowData.fieldLabel }}
                  </el-tag>
                </template>

                <!-- 当前生效值（可能含违规内容，纯文本渲染，不做 HTML 解析） -->
                <template v-else-if="column.key === 'value'">
                  <el-text
                    class="user-profile-audit__value block truncate"
                    :title="rowData.value || ''"
                  >
                    {{ rowData.value || '—' }}
                  </el-text>
                </template>

                <!-- 变更前值：处置后回滚到它 -->
                <template v-else-if="column.key === 'fallbackValue'">
                  <el-text
                    class="user-profile-audit__fallback block truncate"
                    type="info"
                    :title="rowData.fallbackValue || ''"
                  >
                    {{ rowData.fallbackValue || '（空）' }}
                  </el-text>
                </template>

                <!-- 状态 -->
                <template v-else-if="column.key === 'state'">
                  <el-tag
                    class="user-profile-audit__state-tag"
                    size="default"
                    effect="light"
                    :type="stateMeta(rowData.auditStatus).type"
                  >
                    {{ stateMeta(rowData.auditStatus).text }}
                  </el-tag>
                </template>

                <!-- 处置信息：处置人 + 时间 -->
                <template v-else-if="column.key === 'audited'">
                  <div class="user-profile-audit__audited flex flex-col">
                    <el-text class="text-xs" type="info" truncated>
                      处置人：{{ rowData.auditOperatorMidStr || '—' }}
                    </el-text>
                    <TimeText class="user-profile-audit__audited-at" :time="rowData.auditedAt" />
                  </div>
                </template>

                <!-- 操作：已通过 → 驳回（回滚公开值）；已驳回 / 已下架 → 恢复 -->
                <template v-else-if="column.key === 'action'">
                  <div class="user-profile-audit__actions flex flex-wrap gap-2">
                    <el-button
                      v-if="canRestore(rowData.auditStatus)"
                      class="user-profile-audit__restore-btn"
                      size="default"
                      type="primary"
                      :loading="submittingPk === rowData.pk"
                      @click="handleRestore(rowData)"
                    >
                      恢复
                    </el-button>
                    <el-button
                      v-if="canPunish(rowData.auditStatus)"
                      class="user-profile-audit__reject-btn"
                      size="default"
                      type="danger"
                      :loading="submittingPk === rowData.pk"
                      @click="handleReject(rowData)"
                    >
                      驳回
                    </el-button>
                  </div>
                </template>

                <template v-else>
                  <el-text class="text-sm">{{ rowData.pk }}</el-text>
                </template>
              </template>

              <template #empty>
                <div class="flex h-full items-center justify-center">
                  <el-empty description="暂无数据" :image-size="80" />
                </div>
              </template>

              <template #footer>
                <PaginationBar
                  class="user-profile-audit__pagination"
                  :total="total"
                  :page-size="pageSize"
                  :current-page="page"
                  @update:current-page="onPageChange"
                  @update:page-size="onPageSizeChange"
                />
              </template>
            </el-table-v2>
          </template>
        </el-auto-resizer>
      </div>
    </LoadingWrap>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessageBox, TableV2FixedDir, type Column } from 'element-plus'
import {
  InteractionBizTypeEnum,
  ResourceAuditStatusEnum,
  AuditBizType,
  auditApproveByBiz,
  auditRejectByBiz,
  fetchAuditStatisticsByBiz,
  fetchUserProfileAuditList,
  type AuditStatisticsData,
  type UserProfileAuditItem
} from '@/api/notify/moment-api'
import { useAuditTabCache } from '@/composables/useAuditTabCache'
import AdminAuditTabs from '@/components/admin/AdminAuditTabs.vue'
import AuditOverviewCard from '@/components/admin/AuditOverviewCard.vue'
import LoadingWrap from '@/components/message/LoadingWrap.vue'
import EmptyState from '@/components/message/EmptyState.vue'
import PaginationBar from '@/components/message/PaginationBar.vue'
import TimeText from '@/components/message/TimeText.vue'
import { BiliImg } from '@/assets/img/BiliImg'
import biliMessage from '@/utils/message'

/**
 * 状态 Tab：资料是**先发后审**，没有「待审核」队列——
 * 单据以「已通过」为起点落库，管理端只做**事后处置**与恢复，故默认「全部」。
 */
const AUDIT_TABS: Array<{
  name: string
  label: string
  status?: ResourceAuditStatusEnum
}> = [
  { name: 'ALL', label: '全部' },
  { name: 'NORMAL', label: '已通过', status: ResourceAuditStatusEnum.NORMAL },
  { name: 'REJECTED', label: '已驳回', status: ResourceAuditStatusEnum.REJECTED },
  { name: 'HIDDEN', label: '已下架', status: ResourceAuditStatusEnum.HIDDEN }
]

/** 状态 → 展示文案 / 标签色（语义与后端 UserProfileAuditMachine 对齐） */
const STATE_META: Record<string, { text: string; type: 'success' | 'danger' | 'warning' | 'info' }> = {
  NORMAL: { text: '已通过', type: 'success' },
  REJECTED: { text: '已驳回', type: 'danger' },
  HIDDEN: { text: '已下架', type: 'info' },
  AUDITING: { text: '待处理', type: 'warning' }
}

/** 统计卡状态标签（键为后端 byStatus 的小写状态名） */
const STATUS_LABELS: Record<string, string> = {
  normal: '已通过',
  rejected: '已驳回',
  hidden: '已下架',
  auditing: '待处理'
}

const stateMeta = (status: string) => STATE_META[status] ?? { text: status, type: 'info' as const }

/** 状态允许的动作：已通过 → 驳回 / 下架；已驳回、已下架 → 恢复（与后端迁移表一致） */
const canPunish = (status: string) => status === 'NORMAL'
const canRestore = (status: string) => status === 'REJECTED' || status === 'HIDDEN'

const statistics = ref<AuditStatisticsData | null>(null)

async function loadStatistics() {
  statistics.value = await fetchAuditStatisticsByBiz(AuditBizType.USER_PROFILE)
}

const statusOf = (name: string) => AUDIT_TABS.find((t) => t.name === name)?.status

const {
  activeTab,
  items,
  total,
  page,
  pageSize,
  loading,
  load,
  onPageChange,
  onPageSizeChange,
  invalidateOthers
} = useAuditTabCache<UserProfileAuditItem>(
  async (tab, pageNum, size) => {
    const res = await fetchUserProfileAuditList({
      auditStatus: statusOf(tab),
      page_num: pageNum,
      page_size: size
    })
    return { items: res.items || [], total: res.total || 0 }
  },
  { tabs: AUDIT_TABS, defaultTab: 'ALL' }
)

const submittingPk = ref<number | null>(null)

const auditColumns: Column<UserProfileAuditItem>[] = [
  { key: 'pk', title: 'ID', width: 90 },
  { key: 'user', title: '用户', width: 210 },
  { key: 'field', title: '字段', width: 120 },
  { key: 'value', title: '当前生效值', width: 260 },
  { key: 'fallbackValue', title: '变更前值', width: 260 },
  { key: 'state', title: '状态', width: 110 },
  { key: 'audited', title: '处置信息', width: 190 },
  { key: 'action', title: '操作', width: 140, fixed: TableV2FixedDir.RIGHT }
]

onMounted(() => {
  load()
  loadStatistics()
})

/** 刷新：当前 Tab 强制重载 + 统计同步 + 其它 Tab 缓存失效（处置会改状态分布） */
async function refresh() {
  await load(true)
  invalidateOthers()
  await loadStatistics()
}

// 表格高度自适应：数据不满一屏时收缩到内容实际高度
const TABLE_HEADER_H = 44
const TABLE_ROW_H = 72
const TABLE_FOOTER_H = 64
function fitTableHeight(avail: number): number {
  const footerH = total.value > pageSize.value ? TABLE_FOOTER_H : 0
  const contentH = TABLE_HEADER_H + items.value.length * TABLE_ROW_H + footerH
  return Math.min(avail, Math.max(contentH, TABLE_HEADER_H + TABLE_ROW_H + footerH))
}

/** 驳回 / 下架共用的原因输入框（必填，≤500 字） */
async function promptReason(title: string, tip: string): Promise<string | null> {
  try {
    const { value } = await ElMessageBox.prompt(tip, title, {
      inputType: 'textarea',
      lockScroll: false,
      inputValidator: (val: string) =>
        (val && val.trim() ? true : '请填写原因') as boolean | string
    })
    const reason = (value || '').trim()
    return reason ? reason.slice(0, 500) : null
  } catch {
    return null
  }
}

async function handleReject(item: UserProfileAuditItem) {
  const reason = await promptReason(
    `确认驳回该${item.fieldLabel}？`,
    '驳回后该字段会回滚为变更前的值，并站内通知用户。请填写驳回原因：'
  )
  if (!reason) return
  submittingPk.value = item.pk
  const res = await auditRejectByBiz(
    InteractionBizTypeEnum.USER_PROFILE,
    item.pk,
    reason,
    '驳回资料变更'
  )
  submittingPk.value = null
  if (res) {
    biliMessage.success('已驳回，公开资料已回滚')
    await refresh()
  }
}

async function handleRestore(item: UserProfileAuditItem) {
  try {
    await ElMessageBox.confirm(
      `恢复后「${item.value || '空值'}」会重新写回用户公开资料，并站内通知用户。`,
      `确认恢复该${item.fieldLabel}？`,
      { type: 'warning', lockScroll: false }
    )
  } catch {
    return
  }
  submittingPk.value = item.pk
  const res = await auditApproveByBiz(
    InteractionBizTypeEnum.USER_PROFILE,
    item.pk,
    '恢复资料展示'
  )
  submittingPk.value = null
  if (res) {
    biliMessage.success('已恢复展示')
    await refresh()
  }
}
</script>
