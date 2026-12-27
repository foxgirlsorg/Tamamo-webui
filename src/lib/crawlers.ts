// What can be verified, mirrored from tamamo/internal/checks.

import type { CrawlerList, Rule } from '@/lib/types'

/** Crawlers confirmed by reverse DNS (internal/checks/verifiedbots.go). */
export const DNS_BOTS = [
  { name: 'Googlebot', agents: ['googlebot', 'adsbot-google', 'mediapartners-google', 'google-inspectiontool', 'googleother', 'storebot-google'], domains: 'googlebot.com, google.com' },
  { name: 'AdIdxBot', agents: ['adidxbot'], domains: 'search.msn.com' },
  { name: 'Bingbot', agents: ['bingbot', 'msnbot'], domains: 'search.msn.com' },
  { name: 'Yandex', agents: ['yandex.com/bots', 'yandex'], domains: 'yandex.ru, yandex.net, yandex.com' },
  { name: 'Baiduspider', agents: ['baiduspider'], domains: 'baidu.com, baidu.jp' },
  { name: 'Applebot', agents: ['applebot'], domains: 'applebot.apple.com' },
  { name: 'PetalBot', agents: ['petalbot'], domains: 'petalsearch.com' },
  { name: 'MojeekBot', agents: ['mojeekbot'], domains: 'mojeek.com' },
]

/** The crawler names a rule matches by user agent, without wildcards. */
export function ruleAgents(rule: Rule): string[] {
  return rule.match.user_agents.filter((p) => !p.startsWith('re:')).map((p) => p.replace(/\*/g, '').toLowerCase())
}

/** Whether a list or reverse DNS can check a visitor calling itself this. */
export function canVerify(agent: string, lists: CrawlerList[], dnsOff: string[]): boolean {
  return (
    lists.some((l) => !l.disabled && l.agents.some((a) => a && agent.includes(a.toLowerCase()))) ||
    DNS_BOTS.some((b) => !dnsOff.includes(b.name) && b.agents.some((a) => agent.includes(a)))
  )
}
