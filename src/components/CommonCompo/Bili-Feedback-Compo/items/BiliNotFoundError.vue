<template>
  <BiliErrorRouteTo :detail="BiliErrorRouteToTxt.not_found"></BiliErrorRouteTo>
</template>

<script setup lang="ts">
import { setResponseStatus, useRequestEvent } from '#imports'
import { BiliErrorRouteToTxt } from '@/assets/text/BiliErrorTxt.js'

// SSR 命中 404 路由时返回真正的 404 状态码，避免搜索引擎/审核抓取把不存在的地址
// 当作 200 的软 404 页面（前端拦截跳转仍复用本组件，客户端无 request event，自动跳过）。
const event = useRequestEvent()
if (event) setResponseStatus(event, 404)
</script>
