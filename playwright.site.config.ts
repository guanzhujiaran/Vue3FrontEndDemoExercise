import { defineConfig } from '@playwright/test'

/**
 * 线上站点可用性测试配置（不依赖本地 dev server / 后端调试服务）。
 *
 * 运行：npm run test:site
 * 前置：e2e-site/global-setup.ts 会探测 serena.dynv6.net 直连，
 * 不可达时自动把 DNS 固定到局域网开发机 192.168.81.172。
 */
export default defineConfig({
  testDir: './e2e-site',
  globalSetup: './e2e-site/global-setup.ts',
  fullyParallel: false,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: 'https://serena.dynv6.net',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
})
