import { runSiteDnsSetup } from './helpers/site-dns-pin'

/** 站点可用性测试的全局前置：先探测直连，不通则把 DNS 固定到 192.168.81.172 */
export default async function globalSetup(): Promise<void> {
  const state = await runSiteDnsSetup()
  console.log(`[site-access] mode=${state.mode} origin=${state.origin} fallbackIp=${state.fallbackIp}`)
  console.log(`[site-access] ${state.note}`)
}
