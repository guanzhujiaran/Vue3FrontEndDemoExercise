/**
 * 动作图标静态资源（`/action-icons/**`）。
 *
 * 为什么需要这个中间件：`action-icons/` 约 581MB / 4087 张图，刻意不打进镜像；
 * 但 Nitro node-server 只按**构建期清单**提供 `dist/client` 下的静态文件，
 * 运行时再挂载进 `dist/client` 的文件不在清单里，会落到 SPA fallback（返回 HTML）。
 * 这里直接从运行时挂载目录（默认 `<cwd>/action-icons`，Docker 里挂到 `/app/action-icons`）
 * 流式读取文件，带长缓存 + 路径穿越防护。
 */
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const PREFIX = '/action-icons/'

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif'
}

export default defineEventHandler(async (event) => {
  const url = getRequestURL(event)
  if (!url.pathname.startsWith(PREFIX)) return

  const config = useRuntimeConfig(event)
  const root = resolve(String((config as { actionIconsDir?: string }).actionIconsDir ?? 'action-icons'))

  let rel: string
  try {
    rel = decodeURIComponent(url.pathname.slice(PREFIX.length))
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid path' })
  }
  const filePath = resolve(root, rel)
  // 防路径穿越：解析后的绝对路径必须仍在资源根目录内
  if (filePath !== root && !filePath.startsWith(root + sep)) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  let info
  try {
    info = await stat(filePath)
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }
  if (!info.isFile()) throw createError({ statusCode: 404, statusMessage: 'Not Found' })

  setHeader(event, 'Content-Type', MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream')
  setHeader(event, 'Content-Length', String(info.size))
  setHeader(event, 'Cache-Control', 'public, max-age=2592000, immutable')
  return sendStream(event, createReadStream(filePath))
})
