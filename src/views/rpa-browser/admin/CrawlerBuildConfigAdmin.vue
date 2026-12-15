<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  fetchCrawlerPrerenderConfig,
  saveCrawlerPrerenderConfig,
} from '@/api/notify/crawler_build_api'

const apiTarget = ref('')
const loading = ref(false)
const saving = ref(false)

async function loadConfig() {
  loading.value = true
  try {
    const config = await fetchCrawlerPrerenderConfig()
    if (config) apiTarget.value = config.api_target ?? ''
  } finally {
    loading.value = false
  }
}

async function saveConfig() {
  saving.value = true
  try {
    const ok = await saveCrawlerPrerenderConfig(apiTarget.value.trim())
    if (ok) await loadConfig()
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadConfig()
})
</script>

<template>
  <div class="crawler-build-config-view mx-auto w-full max-w-4xl px-5 pb-16 pt-8 lg:px-8">
    <header class="crawler-build-config-view__header mb-8">
      <el-text tag="h1" size="large" class="block text-3xl font-bold text-text-primary">
        预渲染配置
      </el-text>
      <el-text tag="p" class="mt-3 block text-base leading-relaxed text-text-regular">
        配置 crawler 的构建参数。值与 LLM 配置、爬虫推送开关一样保存在 crawler 的 runtime 目录，
        由管理端代理读写，crawler 重启后仍然生效。
      </el-text>
    </header>

    <el-card class="crawler-build-config-view__card" v-loading="loading" shadow="never">
      <template #header>
        <div class="crawler-build-config-view__card-header flex flex-wrap items-center justify-between gap-3">
          <span class="text-lg font-semibold text-text-primary">前端预渲染 API 目标</span>
          <el-tag class="crawler-build-config-view__tag" type="info" effect="light">
            PRERENDER_API_TARGET
          </el-tag>
        </div>
      </template>

      <el-text tag="p" class="crawler-build-config-view__desc mb-5 block text-sm leading-relaxed text-text-secondary">
        `nuxt generate` 时把 SSR 取数指向这个地址，让报告列表等页面的静态 HTML 直接带上真实数据，
        而不是只有空壳等浏览器再拉接口。留空则回退到构建默认值。
        保存后需要重新构建前端才会生效。
      </el-text>

      <div class="crawler-build-config-view__form flex flex-col gap-3">
        <el-input
          v-model="apiTarget"
          class="crawler-build-config-view__input"
          placeholder="https://example.com"
          clearable
        />
        <div class="crawler-build-config-view__actions flex flex-wrap items-center gap-3">
          <el-button
            class="crawler-build-config-view__save"
            type="primary"
            :loading="saving"
            @click="saveConfig"
          >
            保存配置
          </el-button>
          <el-button class="crawler-build-config-view__reload" @click="loadConfig">重新读取</el-button>
          <el-text class="crawler-build-config-view__hint text-sm text-text-placeholder">
            存储位置：crawler runtime/prerender_config.json
          </el-text>
        </div>
      </div>
    </el-card>
  </div>
</template>
