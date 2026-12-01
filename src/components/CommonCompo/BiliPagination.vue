<template>
  <!-- 统一分页组件：默认「只有一页时隐藏」，其余能力全部透传给 el-pagination；
       只有一页也要显示分页器时（例如同时提供每页条数选择）传 :hide-on-single-page="false" -->
  <el-pagination
    v-bind="$attrs"
    :hide-on-single-page="hideOnSinglePage"
    class="bili-pagination"
  />
</template>

<script setup lang="ts">
// 其余属性（total / current-page / page-size / layout / size / page-sizes / pager-count /
// background / 事件等）通过 $attrs 原样传递给 el-pagination，调用方无需改动参数。
// 只有 hide-on-single-page 单独声明为 props：声明后它不再进入 $attrs，
// 调用方传 false 即可覆盖默认值，不会被组件内的默认值反向覆盖。
withDefaults(defineProps<{ hideOnSinglePage?: boolean }>(), {
  hideOnSinglePage: true
})
defineOptions({ inheritAttrs: false })
</script>
