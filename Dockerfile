# syntax=docker/dockerfile:1
#
# 前端 SSR 镜像（Nuxt 混合渲染）：
# - 构建期：预渲染 15 个列表页（nitro.prerender），生成 sitemap 分片；
# - 运行期：Nitro 常驻，提供列表页静态 HTML、详情页 SSR+SWR、/og/lottery/** 分享图。
#
# 注意：`PRERENDER_API_TARGET` 会被静态注入进服务端 bundle（`__SSR_API_TARGET__`），
# 运行期详情页 SSR 取数也用它；因此默认指向公网网关。OG 路由另有 runtimeConfig
# `ssrApiTarget`，运行期可用 `NUXT_SSR_API_TARGET` 改指编排内只读查询容器。
#
# action-icons/（~581MB）不进镜像：运行时挂到 /app/dist/client/action-icons。

ARG NODE_IMAGE=node:22-bookworm-slim
ARG NPM_REGISTRY=https://registry.npmmirror.com

FROM ${NODE_IMAGE} AS build
WORKDIR /app

ARG NPM_REGISTRY
ARG PRERENDER_API_TARGET=https://serena.dynv6.net
ARG SEO_QUERY_API=http://host.docker.internal:23336
ARG SEO_DETAIL_LIMIT=2000
# 镜像构建不连后端生成 SDK，直接复用仓库已提交的生成结果（需更新 SDK 时在宿主机生成后提交）
ARG SKIP_SDK_GEN=1
ARG SKIP_LINK_CHECK=1

ENV NODE_ENV=production \
    PRERENDER_API_TARGET=${PRERENDER_API_TARGET} \
    SEO_QUERY_API=${SEO_QUERY_API} \
    SEO_DETAIL_LIMIT=${SEO_DETAIL_LIMIT} \
    SKIP_SDK_GEN=${SKIP_SDK_GEN} \
    SKIP_LINK_CHECK=${SKIP_LINK_CHECK}

RUN npm config set registry ${NPM_REGISTRY}

# 依赖层缓存：仅 package.json / lock 变化时才重新安装
COPY package.json package-lock.json ./
# --ignore-scripts：postinstall 的 `nuxt prepare` 需要源码，此时还没 COPY 进来
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force

COPY . .

# 不走 package.json 的 prebuild：它依赖 581MB 的 action-icons 生成图标清单；
# 镜像构建直接沿用仓库里已提交的 actionIconManifest.ts，图标目录改为运行期挂载。
RUN node scripts/prepare-build.mjs \
    && node scripts/generate-seo-details.mjs \
    && npx nuxt build

FROM ${NODE_IMAGE} AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NITRO_HOST=0.0.0.0 \
    NITRO_PORT=3000

# Nitro node-server 产物是自包含的（dist/server 内含自己的 node_modules）
COPY --from=build /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/server/index.mjs"]
