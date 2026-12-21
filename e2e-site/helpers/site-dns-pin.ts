import { promises as fs, readFileSync } from 'node:fs'
import path from 'node:path'
import https from 'node:https'
import dns from 'node:dns/promises'

/**
 * 站点访问与本地 DNS 固定工具。
 *
 * 策略：先直连探测 https://serena.dynv6.net/；不可达时把 DNS 在本地固定为局域网开发机
 * 192.168.81.172（写入 /etc/hosts）。若无权限写 hosts，则退化为仅对 Playwright Chromium
 * 生效的 --host-resolver-rules，保证测试仍可跑通。
 */

export const SITE_HOST = 'serena.dynv6.net'
export const SITE_ORIGIN = `https://${SITE_HOST}`
export const FALLBACK_IP = '192.168.81.172'

export type SiteDnsMode = 'direct' | 'hosts' | 'browser-resolver'
export type HostsEntryResult = 'not-needed' | 'already-present' | 'added' | 'host-conflict' | 'permission-denied' | 'error'

export interface SiteAccessState {
  host: string
  origin: string
  fallbackIp: string
  mode: SiteDnsMode
  resolvedIps: string[]
  hostsEntry: HostsEntryResult
  launchArgs: string[]
  note: string
  checkedAt: string
}

const STATE_DIR = path.resolve(process.cwd(), 'test-results')
const STATE_FILE = path.join(STATE_DIR, 'site-access-state.json')
const PROBE_TIMEOUT_MS = 8000

interface ProbeResult {
  ok: boolean
  status?: number
  error?: string
}

function hostsFilePath(): string {
  if (process.platform === 'win32') {
    return path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'drivers', 'etc', 'hosts')
  }
  return '/etc/hosts'
}

/** 直连 HTTPS 探测（不走 HTTP_PROXY，确保测的是真实连接能力） */
function probeHttps(host: string, options: { connectHost?: string } = {}): Promise<ProbeResult> {
  return new Promise((resolve) => {
    const req = https.request(
      {
        host: options.connectHost ?? host,
        servername: host,
        port: 443,
        path: '/',
        method: 'GET',
        timeout: PROBE_TIMEOUT_MS,
        headers: {
          Host: host,
          'User-Agent': 'bilibili-explosion-site-access-check',
          Accept: 'text/html',
        },
      },
      (res) => {
        res.resume()
        const status = res.statusCode ?? 0
        resolve({ ok: status > 0 && status < 500, status })
      }
    )
    req.on('timeout', () => req.destroy(new Error(`timeout after ${PROBE_TIMEOUT_MS}ms`)))
    req.on('error', (err) => resolve({ ok: false, error: err.message }))
    req.end()
  })
}

async function resolveIps(host: string): Promise<string[]> {
  try {
    const records = await dns.lookup(host, { all: true })
    return records.map((record) => record.address)
  } catch {
    return []
  }
}

/** 确保 hosts 中存在 `ip host`；已存在则不重复写入 */
async function ensureHostsEntry(
  host: string,
  ip: string
): Promise<{ result: HostsEntryResult; detail: string }> {
  const file = hostsFilePath()
  try {
    const content = await fs.readFile(file, 'utf8')
    const mappings = content
      .split(/\r?\n/)
      .map((raw) => raw.split('#')[0]?.trim() ?? '')
      .filter(Boolean)
      .map((line) => {
        const [lineIp, ...names] = line.split(/\s+/)
        return { ip: lineIp, names }
      })
      .filter((entry) => entry.names.includes(host))

    if (mappings.some((entry) => entry.ip === ip)) {
      return { result: 'already-present', detail: `${file} 已包含 ${ip} ${host}` }
    }
    if (mappings.length > 0) {
      const existing = mappings.map((entry) => `${entry.ip} ${host}`).join(' / ')
      return { result: 'host-conflict', detail: `${file} 中已存在其它映射：${existing}` }
    }

    const prefix = content.endsWith('\n') ? '' : '\n'
    await fs.appendFile(file, `${prefix}${ip}\t${host}\n`, 'utf8')
    return { result: 'added', detail: `已写入 ${file}: ${ip} ${host}` }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
      return { result: 'permission-denied', detail: `无权限修改 ${file} (${code})` }
    }
    return { result: 'error', detail: `修改 ${file} 失败：${(err as Error).message}` }
  }
}

async function writeSiteState(state: SiteAccessState): Promise<void> {
  await fs.mkdir(STATE_DIR, { recursive: true })
  await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2), 'utf8')
}

/** 读取全局前置探测结果；缺失时按直连处理，保证单跑用例也有合理行为 */
export function readSiteState(): SiteAccessState {
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf8')) as SiteAccessState
  } catch {
    return {
      host: SITE_HOST,
      origin: SITE_ORIGIN,
      fallbackIp: FALLBACK_IP,
      mode: 'direct',
      resolvedIps: [],
      hostsEntry: 'not-needed',
      launchArgs: [],
      note: '未找到全局前置探测结果，按直连处理',
      checkedAt: new Date().toISOString(),
    }
  }
}

/**
 * 站点可达性前置处理：
 * 1. 直连可达 → direct；
 * 2. 不可达 → 固定本地 DNS 到 FALLBACK_IP 后再探测 → hosts；
 * 3. 仍不可达但 FALLBACK_IP 直连可达 → 浏览器 host-resolver-rules 兜底 → browser-resolver；
 * 4. 都不通 → 抛错，提示检查开发机服务。
 */
export async function runSiteDnsSetup(): Promise<SiteAccessState> {
  const resolvedIps = await resolveIps(SITE_HOST)
  const direct = await probeHttps(SITE_HOST)
  const base = {
    host: SITE_HOST,
    origin: SITE_ORIGIN,
    fallbackIp: FALLBACK_IP,
    resolvedIps,
    checkedAt: new Date().toISOString(),
  }

  if (direct.ok) {
    const state: SiteAccessState = {
      ...base,
      mode: 'direct',
      hostsEntry: 'not-needed',
      launchArgs: [],
      note: `直连可访问（HTTP ${direct.status}，解析到 ${resolvedIps.join(', ') || '未知'}）`,
    }
    await writeSiteState(state)
    return state
  }

  const directFailure = direct.error ?? `HTTP ${direct.status}`
  const hosts = await ensureHostsEntry(SITE_HOST, FALLBACK_IP)
  const afterHosts = await probeHttps(SITE_HOST)
  if (afterHosts.ok) {
    const state: SiteAccessState = {
      ...base,
      resolvedIps: await resolveIps(SITE_HOST),
      mode: 'hosts',
      hostsEntry: hosts.result,
      launchArgs: [],
      note: `直连失败（${directFailure}），固定本地 DNS 到 ${FALLBACK_IP} 后恢复（${hosts.detail}，HTTP ${afterHosts.status}）`,
    }
    await writeSiteState(state)
    return state
  }

  const pinned = await probeHttps(SITE_HOST, { connectHost: FALLBACK_IP })
  if (pinned.ok) {
    const state: SiteAccessState = {
      ...base,
      mode: 'browser-resolver',
      hostsEntry: hosts.result,
      launchArgs: [`--host-resolver-rules=MAP ${SITE_HOST} ${FALLBACK_IP}`],
      note: `直连失败（${directFailure}），本地 DNS 固定结果：${hosts.detail}；改由浏览器 host-resolver-rules 指向 ${FALLBACK_IP}（HTTP ${pinned.status}）`,
    }
    await writeSiteState(state)
    return state
  }

  const pinnedFailure = pinned.error ?? `HTTP ${pinned.status}`
  throw new Error(
    `站点 ${SITE_ORIGIN} 无法访问：直连失败（${directFailure}），固定 DNS 到 ${FALLBACK_IP} 后仍失败（${pinnedFailure}）。` +
      `请确认开发机 ${FALLBACK_IP} 上的站点服务正在运行，或检查 /etc/hosts 权限。`
  )
}
