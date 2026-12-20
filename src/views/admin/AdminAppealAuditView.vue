<script setup lang="ts">
/** 管理端申诉审核队列（RootUser）：统计卡 + 筛选 + 表格 + 通过/驳回弹窗。 */
import { onMounted, ref } from 'vue'
import {
  AppealService,
  AppealStatusEnum,
  InteractionBizTypeEnum
} from '@/api/community/hey-api'
import type { AppealItem } from '@/api/community/hey-api'
import BiliPageHeader from '@/components/CommonCompo/Bili-Container-Compo/BiliPageHeader.vue'
import BiliEmpty from '@/components/CommonCompo/Bili-Feedback-Compo/BiliEmpty.vue'
import BiliError from '@/components/CommonCompo/Bili-Feedback-Compo/BiliError.vue'
import BiliPagination from '@/components/CommonCompo/BiliPagination.vue'
import biliMessage from '@/utils/message'

const STATUS_LABELS: Record<number, string> = {
  [AppealStatusEnum.PENDING]: '待审核',
  [AppealStatusEnum.APPROVED]: '已通过',
  [AppealStatusEnum.REJECTED]: '已驳回'
}
const BIZ_LABELS: Record<number, string> = {
  [InteractionBizTypeEnum.DYNAMIC]: '动态',
  [InteractionBizTypeEnum.COMMENT]: '评论',
  [InteractionBizTypeEnum.TOPIC]: '话题',
  [InteractionBizTypeEnum.DM]: '私信',
  [InteractionBizTypeEnum.USER_PROFILE]: '用户资料',
  [InteractionBizTypeEnum.AVATAR]: '头像',
  [InteractionBizTypeEnum.FOLDER_COVER]: '收藏夹封面'
}

const stats = ref({ pending: 0, approved: 0, rejected: 0 })
const items = ref<AppealItem[]>([])
const total = ref(0)
const loading = ref(false)
const error = ref(false)
const statusFilter = ref<number | null>(AppealStatusEnum.PENDING)
const bizFilter = ref<number | null>(null)
const currentPage = ref(1)
const limit = ref(10)

const reviewVisible = ref(false)
const reviewTarget = ref<AppealItem | null>(null)
const reviewApprove = ref(true)
const reviewRemark = ref('')
const reviewing = ref(false)

const statusText = (value: number) => STATUS_LABELS[value] ?? '未知'
const bizText = (value: number) => BIZ_LABELS[value] ?? String(value)
const timeText = (seconds?: number | null) =>
  seconds ? new Date(seconds * 1000).toLocaleString('zh-CN', { hour12: false }) : '—'

async function loadStats() {
  const statuses = [AppealStatusEnum.PENDING, AppealStatusEnum.APPROVED, AppealStatusEnum.REJECTED]
  const counts = await Promise.all(
    statuses.map(async (status) => {
      const res = await AppealService.adminAppealsApiV1AuditAppealAdminListGet({
        query: { status, offset: 0, limit: 1 }
      })
      return Number(res?.data?.total ?? 0)
    })
  )
  stats.value = { pending: counts[0] ?? 0, approved: counts[1] ?? 0, rejected: counts[2] ?? 0 }
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const res = await AppealService.adminAppealsApiV1AuditAppealAdminListGet({
      query: {
        status: statusFilter.value ?? undefined,
        bizType: bizFilter.value ?? undefined,
        offset: (currentPage.value - 1) * limit.value,
        limit: limit.value
      }
    })
    if (res?.code) {
      biliMessage.error(res.msg || '申诉队列加载失败')
      error.value = true
      return
    }
    items.value = res?.data?.items ?? []
    total.value = Number(res?.data?.total ?? 0)
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

async function refresh() {
  await Promise.all([load(), loadStats()])
}

function openReview(row: AppealItem, approve: boolean) {
  reviewTarget.value = row
  reviewApprove.value = approve
  reviewRemark.value = ''
  reviewVisible.value = true
}

async function submitReview() {
  if (!reviewTarget.value) return
  if (!reviewApprove.value && !reviewRemark.value.trim()) {
    biliMessage.warning('驳回申诉必须填写原因')
    return
  }
  reviewing.value = true
  try {
    const res = await AppealService.adminReviewApiV1AuditAppealAdminReviewPost({
      body: {
        appealId: Number(reviewTarget.value.id),
        approve: reviewApprove.value,
        remark: reviewRemark.value.trim() || null
      }
    })
    if (res?.code) {
      biliMessage.error(res.msg || '审核失败')
      return
    }
    biliMessage.success(reviewApprove.value ? '申诉已通过' : '申诉已驳回')
    reviewVisible.value = false
    await refresh()
  } finally {
    reviewing.value = false
  }
}

const resetFilters = () => {
  statusFilter.value = null
  bizFilter.value = null
  currentPage.value = 1
  void load()
}

onMounted(() => void refresh())
</script>

<template>
  <FlexContainer class="admin-appeal-audit bg-bg p-4">
    <BiliPageHeader title="申诉审核" description="审核用户对被驳回/下架内容提交的申诉（仅 RootUser）" />

    <div class="admin-appeal-audit__stats mb-4 grid grid-cols-3 gap-4">
      <el-card class="admin-appeal-audit__stat" shadow="never">
        <el-statistic title="待审核" :value="stats.pending" />
      </el-card>
      <el-card class="admin-appeal-audit__stat" shadow="never">
        <el-statistic title="已通过" :value="stats.approved" />
      </el-card>
      <el-card class="admin-appeal-audit__stat" shadow="never">
        <el-statistic title="已驳回" :value="stats.rejected" />
      </el-card>
    </div>

    <div class="admin-appeal-audit__filters mb-4 flex flex-wrap items-center gap-3">
      <el-select v-model="statusFilter" class="admin-appeal-audit__status" placeholder="全部状态" clearable>
        <el-option label="待审核" :value="AppealStatusEnum.PENDING" />
        <el-option label="已通过" :value="AppealStatusEnum.APPROVED" />
        <el-option label="已驳回" :value="AppealStatusEnum.REJECTED" />
      </el-select>
      <el-select v-model="bizFilter" class="admin-appeal-audit__biz" placeholder="全部资源类型" clearable>
        <el-option v-for="(label, value) in BIZ_LABELS" :key="value" :label="label" :value="Number(value)" />
      </el-select>
      <el-button @click="resetFilters">重置</el-button>
      <el-button type="primary" @click="refresh">刷新</el-button>
    </div>

    <BiliError v-if="error" txt="申诉队列加载失败" @click-retry="refresh" />
    <BiliEmpty v-else-if="!loading && items.length === 0" txt="暂无符合条件的申诉" />
    <template v-else>
      <el-table v-loading="loading" :data="items" class="admin-appeal-audit__table" border stripe>
        <el-table-column label="申诉单" width="120">
          <template #default="{ row }">#{{ row.id }}</template>
        </el-table-column>
        <el-table-column label="资源" width="180">
          <template #default="{ row }">{{ bizText(row.bizType) }} #{{ row.bizId }}</template>
        </el-table-column>
        <el-table-column label="资源摘要" min-width="200">
          <template #default="{ row }">{{ row.resourceSummary || '—' }}</template>
        </el-table-column>
        <el-table-column label="申诉人" width="160">
          <template #default="{ row }">{{ row.mid_str || row.mid }}</template>
        </el-table-column>
        <el-table-column label="申诉理由" min-width="220" prop="reason" show-overflow-tooltip />
        <el-table-column label="原审核原因" min-width="180">
          <template #default="{ row }">{{ row.originalReason || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="row.status === AppealStatusEnum.PENDING ? 'warning' : row.status === AppealStatusEnum.APPROVED ? 'success' : 'danger'">
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="提交时间" width="180">
          <template #default="{ row }">{{ timeText(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === AppealStatusEnum.PENDING" link type="primary" @click="openReview(row, true)">通过</el-button>
            <el-button v-if="row.status === AppealStatusEnum.PENDING" link type="danger" @click="openReview(row, false)">驳回</el-button>
            <el-text v-else type="info">{{ statusText(row.status) }}</el-text>
          </template>
        </el-table-column>
      </el-table>
      <BiliPagination
        v-if="total > 0"
        class="admin-appeal-audit__pagination mt-4"
        background
        layout="prev, pager, next, total"
        :total="total"
        :page-size="limit"
        v-model:current-page="currentPage"
        @current-change="load"
      />
    </template>

    <el-dialog v-model="reviewVisible" title="审核申诉" width="600px">
      <template v-if="reviewTarget">
        <el-descriptions :column="1" border class="mb-4">
          <el-descriptions-item label="资源">{{ bizText(reviewTarget.bizType) }} #{{ reviewTarget.bizId }}</el-descriptions-item>
          <el-descriptions-item label="申诉理由">{{ reviewTarget.reason }}</el-descriptions-item>
          <el-descriptions-item label="原审核原因">{{ reviewTarget.originalReason || '—' }}</el-descriptions-item>
        </el-descriptions>
      </template>
      <el-form label-width="100px">
        <el-form-item label="审核结论">
          <el-radio-group v-model="reviewApprove">
            <el-radio :value="true">通过（恢复内容）</el-radio>
            <el-radio :value="false">驳回（维持原状）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="审核备注">
          <el-input v-model="reviewRemark" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="驳回时必填，将通知申诉人" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewing" @click="submitReview">确认</el-button>
      </template>
    </el-dialog>
  </FlexContainer>
</template>
