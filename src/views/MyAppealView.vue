<script setup lang="ts">
/** 我的申诉：列表 + 状态 + 详情 + 提交入口（用户中心，noindex）。 */
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { AppealService, AppealStatusEnum, InteractionBizTypeEnum } from '@/api/community/hey-api'
import type { AppealItem } from '@/api/community/hey-api'
import BiliPageHeader from '@/components/CommonCompo/Bili-Container-Compo/BiliPageHeader.vue'
import BiliEmpty from '@/components/CommonCompo/Bili-Feedback-Compo/BiliEmpty.vue'
import BiliError from '@/components/CommonCompo/Bili-Feedback-Compo/BiliError.vue'
import BiliPagination from '@/components/CommonCompo/BiliPagination.vue'
import biliMessage from '@/utils/message'

const route = useRoute()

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

const items = ref<AppealItem[]>([])
const total = ref(0)
const loading = ref(false)
const error = ref(false)
const statusFilter = ref<number | null>(null)
const currentPage = ref(1)
const limit = ref(10)

const detailVisible = ref(false)
const detail = ref<AppealItem | null>(null)
const submitVisible = ref(false)
const submitBizType = ref<number>(InteractionBizTypeEnum.DYNAMIC)
const submitBizId = ref(String(route.query.bizId ?? ''))
const submitReason = ref('')
const submitting = ref(false)

const statusText = (value: number) => STATUS_LABELS[value] ?? '未知'
const bizText = (value: number) => BIZ_LABELS[value] ?? String(value)
const timeText = (seconds?: number | null) =>
  seconds ? new Date(seconds * 1000).toLocaleString('zh-CN', { hour12: false }) : '—'

async function load() {
  loading.value = true
  error.value = false
  try {
    const res = await AppealService.myAppealsApiV1AuditAppealMineGet({
      query: {
        status: statusFilter.value ?? undefined,
        offset: (currentPage.value - 1) * limit.value,
        limit: limit.value
      }
    })
    if (res?.code) {
      biliMessage.error(res.msg || '申诉列表加载失败')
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

async function submit() {
  if (!/^\d{1,20}$/.test(submitBizId.value.trim())) {
    biliMessage.warning('资源 ID 需为纯数字')
    return
  }
  if (submitReason.value.trim().length < 1 || submitReason.value.trim().length > 500) {
    biliMessage.warning('申诉理由需为 1~500 字')
    return
  }
  submitting.value = true
  try {
    const res = await AppealService.submitAppealApiV1AuditAppealPost({
      body: {
        bizType: submitBizType.value as InteractionBizTypeEnum,
        bizId: submitBizId.value.trim(),
        reason: submitReason.value.trim()
      }
    })
    if (res?.code) {
      biliMessage.error(res.msg || '申诉提交失败')
      return
    }
    biliMessage.success('申诉已提交')
    submitVisible.value = false
    submitReason.value = ''
    await load()
  } finally {
    submitting.value = false
  }
}

watch(statusFilter, () => {
  currentPage.value = 1
  void load()
})
if (route.query.bizId) submitVisible.value = true
void load()
</script>

<template>
  <FlexContainer class="my-appeal-view bg-bg p-4">
    <BiliPageHeader title="我的申诉" description="查看内容申诉进度，或对已驳回/下架的内容发起申诉" />

    <div class="my-appeal-view__toolbar mb-4 flex flex-wrap items-center gap-3">
      <el-select v-model="statusFilter" class="my-appeal-view__status" placeholder="全部状态" clearable>
        <el-option label="待审核" :value="AppealStatusEnum.PENDING" />
        <el-option label="已通过" :value="AppealStatusEnum.APPROVED" />
        <el-option label="已驳回" :value="AppealStatusEnum.REJECTED" />
      </el-select>
      <el-button type="primary" @click="submitVisible = true">发起申诉</el-button>
    </div>

    <BiliError v-if="error" txt="申诉列表加载失败" @click-retry="load" />
    <BiliEmpty v-else-if="!loading && items.length === 0" txt="暂无申诉记录" />
    <template v-else>
      <el-table v-loading="loading" :data="items" class="my-appeal-view__table" border stripe>
        <el-table-column label="申诉单" width="140">
          <template #default="{ row }">#{{ row.id }}</template>
        </el-table-column>
        <el-table-column label="资源" width="180">
          <template #default="{ row }">{{ bizText(row.bizType) }} #{{ row.bizId }}</template>
        </el-table-column>
        <el-table-column label="申诉理由" min-width="220" prop="reason" show-overflow-tooltip />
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
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="detail = row; detailVisible = true">详情</el-button>
          </template>
        </el-table-column>
      </el-table>
      <BiliPagination
        v-if="total > 0"
        class="my-appeal-view__pagination mt-4"
        background
        layout="prev, pager, next, total"
        :total="total"
        :page-size="limit"
        v-model:current-page="currentPage"
        @current-change="load"
      />
    </template>

    <el-dialog v-model="detailVisible" title="申诉详情" width="600px">
      <el-descriptions v-if="detail" :column="1" border>
        <el-descriptions-item label="资源">{{ bizText(detail.bizType) }} #{{ detail.bizId }}</el-descriptions-item>
        <el-descriptions-item label="资源摘要">{{ detail.resourceSummary || '—' }}</el-descriptions-item>
        <el-descriptions-item label="原审核原因">{{ detail.originalReason || '—' }}</el-descriptions-item>
        <el-descriptions-item label="申诉理由">{{ detail.reason }}</el-descriptions-item>
        <el-descriptions-item label="审核状态">{{ statusText(detail.status) }}</el-descriptions-item>
        <el-descriptions-item label="审核备注">{{ detail.reviewRemark || '—' }}</el-descriptions-item>
      </el-descriptions>
    </el-dialog>

    <el-dialog v-model="submitVisible" title="发起申诉" width="600px">
      <el-form label-width="100px">
        <el-form-item label="资源类型">
          <el-select v-model="submitBizType" class="my-appeal-view__submit-type">
            <el-option v-for="(label, value) in BIZ_LABELS" :key="value" :label="label" :value="Number(value)" />
          </el-select>
        </el-form-item>
        <el-form-item label="资源 ID">
          <el-input v-model="submitBizId" placeholder="被驳回内容的 ID" />
        </el-form-item>
        <el-form-item label="申诉理由">
          <el-input v-model="submitReason" type="textarea" :rows="5" maxlength="500" show-word-limit placeholder="请说明申诉理由（1~500 字）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="submitVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">提交</el-button>
      </template>
    </el-dialog>
  </FlexContainer>
</template>
