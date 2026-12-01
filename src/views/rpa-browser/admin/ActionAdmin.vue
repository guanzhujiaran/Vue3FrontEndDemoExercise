<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessageBox } from 'element-plus'
import { TableV2FixedDir, type Column } from 'element-plus'
import { Refresh, Search, Document, Lock, Unlock } from '@element-plus/icons-vue'
import { useMessageAdminStore } from '@/stores/message_admin'
import { businessHandler } from '@/utils/businessHandler'
import { formatDateTime } from '@/utils/dateFormat'
import LoadingWrap from '@/components/message/LoadingWrap.vue'
import EmptyState from '@/components/message/EmptyState.vue'
import PaginationBar from '@/components/message/PaginationBar.vue'
import {
  listActionsAdmin,
  getActionAdmin,
  banActionAdmin,
  unbanActionAdmin,
  type AdminActionItem,
  type AdminActionListParams,
  type AdminActionDetail,
} from './actionAdminApi'

/**
 * 动作管理端（root 专属）
 *
 * root 对**全部用户**的动作拥有监督与治理权限：跨作者查看、下架封禁 / 解封。
 * 封禁 = 社区下架 + 停止执行，作者不可自行恢复；封禁 / 解封都会通知作者。
 * 非 root 一律伪装 404（路由 meta.requiresMessageRoot），页面内再做一层兜底。
 */
const adminStore = useMessageAdminStore()
const isRoot = computed(() => Boolean(adminStore.status?.is_root))

// ── 筛选 ─────────────────────────────────────────────
const filterName = ref('')
const filterMid = ref('')
const filterPublic = ref<'' | 'public' | 'private'>('')
const filterEnabled = ref<'' | 'enabled' | 'disabled'>('')
const filterBanned = ref<'' | 'banned' | 'normal'>('')

// ── 列表 ─────────────────────────────────────────────
const loading = ref(false)
const items = ref<AdminActionItem[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)

function buildBody(pageNum: number): AdminActionListParams {
  const body: AdminActionListParams = { page: pageNum, per_page: pageSize.value }
  const name = filterName.value.trim()
  if (name) body.name = name
  const mid = Number(filterMid.value.trim())
  if (filterMid.value.trim() && Number.isFinite(mid)) body.mid = mid
  if (filterPublic.value) body.is_public = filterPublic.value === 'public'
  if (filterEnabled.value) body.is_enabled = filterEnabled.value === 'enabled'
  if (filterBanned.value) body.is_banned = filterBanned.value === 'banned'
  return body
}

async function load(pageNum = 1) {
  if (!isRoot.value) return
  loading.value = true
  const res = await businessHandler(listActionsAdmin(buildBody(pageNum)), {
    showSuccessToast: false,
    errorMessage: '获取动作列表失败',
  })
  if (res.success && res.data) {
    items.value = res.data.items || []
    total.value = res.data.total || 0
    page.value = pageNum
  } else {
    items.value = []
    total.value = 0
  }
  loading.value = false
}

function handleSearch() {
  load(1)
}

function handleReset() {
  filterName.value = ''
  filterMid.value = ''
  filterPublic.value = ''
  filterEnabled.value = ''
  filterBanned.value = ''
  load(1)
}

function handleRefresh() {
  load(page.value)
}

function onPageChange(p: number) {
  load(p)
}

function onPageSizeChange(size: number) {
  pageSize.value = size
  load(1)
}

// ── 表格列 ───────────────────────────────────────────
const TABLE_HEADER_H = 44
const TABLE_ROW_H = 56
const TABLE_FOOTER_H = 64
function fitTableHeight(avail: number): number {
  const footerH = total.value > pageSize.value ? TABLE_FOOTER_H : 0
  const contentH = TABLE_HEADER_H + items.value.length * TABLE_ROW_H + footerH
  return Math.min(avail, Math.max(contentH, TABLE_HEADER_H + TABLE_ROW_H + footerH))
}

const columns: Column<AdminActionItem>[] = [
  { key: 'mid', title: '作者', width: 110 },
  { key: 'name', title: '名称', width: 220, minWidth: 160, flexGrow: 1 },
  { key: 'version', title: '版本', width: 100 },
  { key: 'steps_count', title: '步骤', width: 80 },
  { key: 'is_public', title: '可见性', width: 90 },
  { key: 'is_enabled', title: '启用', width: 90 },
  { key: 'is_banned', title: '封禁', width: 170 },
  { key: 'updated_at', title: '更新时间', width: 170 },
  { key: 'op', title: '操作', width: 190, fixed: TableV2FixedDir.RIGHT },
]

// ── 封禁 / 解封 ──────────────────────────────────────
const banVisible = ref(false)
const banSubmitting = ref(false)
const banTarget = ref<AdminActionItem | null>(null)
const banReason = ref('')
const banNotify = ref(true)

const banTitle = computed(() =>
  banTarget.value ? `封禁动作：${banTarget.value.name}` : '封禁动作'
)

function openBan(item: AdminActionItem) {
  banTarget.value = item
  banReason.value = ''
  banNotify.value = true
  banVisible.value = true
}

async function submitBan() {
  const target = banTarget.value
  if (!target) return
  const reason = banReason.value.trim()
  if (!reason) return
  banSubmitting.value = true
  const res = await businessHandler(
    banActionAdmin(target.action_id, reason, banNotify.value),
    { successMessage: '动作已下架封禁', errorMessage: '封禁失败' }
  )
  banSubmitting.value = false
  if (res.success) {
    banVisible.value = false
    load(page.value)
  }
}

async function handleUnban(item: AdminActionItem) {
  try {
    await ElMessageBox.confirm(
      `确定解除「${item.name || item.action_id}」的封禁？解封后恢复启用，公开需作者重新申请。`,
      '解除封禁',
      { confirmButtonText: '解封', cancelButtonText: '取消', type: 'warning', lockScroll: false }
    )
  } catch {
    return
  }
  const res = await businessHandler(unbanActionAdmin(item.action_id), {
    successMessage: '动作已解除封禁',
    errorMessage: '解封失败',
  })
  if (res.success) load(page.value)
}

// ── 详情（巡检 steps） ───────────────────────────────
const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<AdminActionDetail | null>(null)

const detailStepsText = computed(() =>
  detail.value ? JSON.stringify(detail.value.steps ?? [], null, 2) : ''
)

async function openDetail(item: AdminActionItem) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null
  const res = await businessHandler(getActionAdmin(item.action_id), {
    showSuccessToast: false,
    errorMessage: '获取动作详情失败',
  })
  if (res.success && res.data) detail.value = res.data
  detailLoading.value = false
}

onMounted(async () => {
  if (!adminStore.loaded) await adminStore.fetchStatus()
  if (isRoot.value) load(1)
})
</script>

<template>
  <div class="rpa-action-admin flex flex-col gap-4">
    <el-empty v-if="!isRoot" description="无权限访问，需要 root 权限" />

    <template v-else>
      <!-- 筛选工具栏 -->
      <div class="rpa-action-admin__toolbar flex flex-wrap items-center gap-3">
        <el-input
          id="action-admin-filter-name"
          v-model="filterName"
          placeholder="按名称搜索"
          clearable
          class="w-52"
          @keyup.enter="handleSearch"
        />
        <el-input
          id="action-admin-filter-mid"
          v-model="filterMid"
          placeholder="按作者 mid"
          clearable
          class="w-44"
          @keyup.enter="handleSearch"
        />
        <el-select
          id="action-admin-filter-public"
          v-model="filterPublic"
          placeholder="可见性"
          clearable
          class="w-36"
        >
          <el-option label="公开" value="public" />
          <el-option label="私有" value="private" />
        </el-select>
        <el-select
          id="action-admin-filter-enabled"
          v-model="filterEnabled"
          placeholder="启用状态"
          clearable
          class="w-36"
        >
          <el-option label="启用" value="enabled" />
          <el-option label="停用" value="disabled" />
        </el-select>
        <el-select
          id="action-admin-filter-banned"
          v-model="filterBanned"
          placeholder="封禁状态"
          clearable
          class="w-36"
        >
          <el-option label="已封禁" value="banned" />
          <el-option label="正常" value="normal" />
        </el-select>
        <el-button id="action-admin-search" type="primary" :icon="Search" @click="handleSearch">
          查询
        </el-button>
        <el-button id="action-admin-reset" :icon="Refresh" @click="handleReset">重置</el-button>
        <div class="flex-1" />
        <el-button
          id="action-admin-refresh"
          :icon="Refresh"
          circle
          :loading="loading"
          @click="handleRefresh"
        />
      </div>

      <LoadingWrap :loading="loading" :rows="6">
        <EmptyState v-if="!loading && items.length === 0" text="暂无动作" />
        <div v-else class="rpa-action-admin__table h-[calc(100vh-360px)] min-h-105">
          <el-auto-resizer>
            <template #default="{ height, width }">
              <el-table-v2
                :columns="columns"
                :data="items"
                :width="width"
                :height="fitTableHeight(height)"
                :row-height="TABLE_ROW_H"
                :header-height="TABLE_HEADER_H"
                :footer-height="total > pageSize ? TABLE_FOOTER_H : 0"
                row-key="id"
                fixed
              >
                <template #header-cell="{ column }">
                  <span class="text-sm font-medium text-text-secondary">{{ column.title }}</span>
                </template>

                <template #cell="{ column, rowData }">
                  <!-- 作者 -->
                  <template v-if="column.key === 'mid'">
                    <span class="text-sm text-text-primary">{{ rowData.mid || '-' }}</span>
                  </template>

                  <!-- 名称 -->
                  <template v-else-if="column.key === 'name'">
                    <span class="block truncate text-sm text-text-primary" :title="rowData.name">
                      {{ rowData.name || '-' }}
                    </span>
                  </template>

                  <!-- 版本 -->
                  <template v-else-if="column.key === 'version'">
                    <span class="text-sm text-text-placeholder">{{ rowData.version || '-' }}</span>
                  </template>

                  <!-- 步骤数 -->
                  <template v-else-if="column.key === 'steps_count'">
                    <span class="text-sm text-text-primary">{{ rowData.steps_count }}</span>
                  </template>

                  <!-- 可见性 -->
                  <template v-else-if="column.key === 'is_public'">
                    <el-tag :type="rowData.is_public ? 'success' : 'info'" effect="plain">
                      {{ rowData.is_public ? '公开' : '私有' }}
                    </el-tag>
                  </template>

                  <!-- 启用 -->
                  <template v-else-if="column.key === 'is_enabled'">
                    <el-tag :type="rowData.is_enabled ? 'success' : 'info'" effect="light">
                      {{ rowData.is_enabled ? '启用' : '停用' }}
                    </el-tag>
                  </template>

                  <!-- 封禁 -->
                  <template v-else-if="column.key === 'is_banned'">
                    <el-tooltip
                      v-if="rowData.is_banned"
                      :content="rowData.ban_reason || '未提供原因'"
                      placement="top"
                    >
                      <el-tag type="danger" effect="dark">已封禁</el-tag>
                    </el-tooltip>
                    <span v-else class="text-sm text-text-placeholder">-</span>
                  </template>

                  <!-- 更新时间 -->
                  <template v-else-if="column.key === 'updated_at'">
                    <span class="text-sm text-text-placeholder">
                      {{ formatDateTime(rowData.updated_at) || '-' }}
                    </span>
                  </template>

                  <!-- 操作 -->
                  <template v-else-if="column.key === 'op'">
                    <div class="flex items-center gap-1">
                      <el-button link :icon="Document" @click="openDetail(rowData as AdminActionItem)">
                        详情
                      </el-button>
                      <el-button
                        v-if="rowData.is_banned"
                        :id="`action-unban-${rowData.action_id}`"
                        link
                        type="success"
                        :icon="Unlock"
                        @click="handleUnban(rowData as AdminActionItem)"
                      >
                        解封
                      </el-button>
                      <el-button
                        v-else
                        :id="`action-ban-${rowData.action_id}`"
                        link
                        type="danger"
                        :icon="Lock"
                        @click="openBan(rowData as AdminActionItem)"
                      >
                        封禁
                      </el-button>
                    </div>
                  </template>

                  <!-- 默认列 -->
                  <template v-else>
                    <span class="text-sm text-text-primary">
                      {{ rowData[column.key as keyof AdminActionItem] }}
                    </span>
                  </template>
                </template>

                <template #empty>
                  <div class="flex h-full items-center justify-center">
                    <el-empty description="暂无数据" :image-size="80" />
                  </div>
                </template>

                <template #footer>
                  <PaginationBar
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
    </template>

    <!-- 封禁弹窗 -->
    <el-dialog v-model="banVisible" :title="banTitle" width="560px" destroy-on-close>
      <div class="content-ban-dialog flex flex-col gap-4">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="动作 ID">{{ banTarget?.action_id }}</el-descriptions-item>
          <el-descriptions-item label="作者">{{ banTarget?.mid }}</el-descriptions-item>
          <el-descriptions-item label="名称">{{ banTarget?.name }}</el-descriptions-item>
          <el-descriptions-item label="当前可见性">
            {{ banTarget?.is_public ? '公开' : '私有' }}
          </el-descriptions-item>
        </el-descriptions>

        <el-alert
          type="warning"
          :closable="false"
          show-icon
          title="封禁后动作将从社区下架并停止执行，作者无法自行恢复"
          description="引用该动作的工作流运行会被拒绝；作者需联系管理员解封。"
        />

        <el-input
          id="content-ban-reason"
          v-model="banReason"
          type="textarea"
          :rows="4"
          maxlength="500"
          show-word-limit
          placeholder="请填写封禁原因（必填，会随站内通知发给作者）"
        />

        <el-checkbox v-model="banNotify">站内通知作者</el-checkbox>
      </div>

      <template #footer>
        <el-button @click="banVisible = false">取消</el-button>
        <el-button
          id="content-ban-submit"
          type="danger"
          :disabled="!banReason.trim()"
          :loading="banSubmitting"
          @click="submitBan"
        >
          确认封禁
        </el-button>
      </template>
    </el-dialog>

    <!-- 详情弹窗（巡检 steps） -->
    <el-dialog v-model="detailVisible" title="动作详情" width="860px" top="8vh" destroy-on-close>
      <div v-loading="detailLoading" class="action-detail flex flex-col gap-4">
        <template v-if="detail">
          <el-descriptions :column="2" border>
            <el-descriptions-item label="动作 ID">{{ detail.action_id }}</el-descriptions-item>
            <el-descriptions-item label="作者">{{ detail.mid }}</el-descriptions-item>
            <el-descriptions-item label="名称">{{ detail.name }}</el-descriptions-item>
            <el-descriptions-item label="版本">{{ detail.version }}</el-descriptions-item>
            <el-descriptions-item label="类型">{{ detail.action_type }}</el-descriptions-item>
            <el-descriptions-item label="步骤数">{{ detail.steps.length }}</el-descriptions-item>
            <el-descriptions-item label="可见性">
              {{ detail.is_public ? '公开' : '私有' }}
            </el-descriptions-item>
            <el-descriptions-item label="启用">
              {{ detail.is_enabled ? '启用' : '停用' }}
            </el-descriptions-item>
            <el-descriptions-item label="封禁">
              <el-tag v-if="detail.is_banned" type="danger" effect="dark">已封禁</el-tag>
              <span v-else>正常</span>
            </el-descriptions-item>
            <el-descriptions-item label="封禁原因">
              {{ detail.ban_reason || '-' }}
            </el-descriptions-item>
          </el-descriptions>

          <div class="action-detail__steps flex flex-col gap-2">
            <span class="text-sm font-medium text-text-secondary">步骤内容（只读）</span>
            <pre
              class="action-detail__steps-json max-h-80 overflow-auto rounded bg-fill-light p-3 text-xs text-text-primary"
            >{{ detailStepsText }}</pre>
          </div>
        </template>
        <el-empty v-else-if="!detailLoading" description="未获取到详情" />
      </div>
    </el-dialog>
  </div>
</template>
