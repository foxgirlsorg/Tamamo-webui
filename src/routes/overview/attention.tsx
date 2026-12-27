import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Power, ShieldOff, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useAppState } from '@/lib/auth'
import { canVerify, ruleAgents } from '@/lib/crawlers'
import { useDraft } from '@/lib/draft-context'
import { formatNumber } from '@/lib/i18n'

interface Item {
  key: string
  icon: LucideIcon
  title: string
  desc: string
  to: string
  action: string
  primary?: boolean
}

/** Things the admin should act on; nothing is shown when there are none. */
export function NeedsAttention() {
  const { t } = useTranslation()
  const { server } = useDraft()
  const state = useAppState().data
  const config = server.effective
  const { data } = useQuery({ queryKey: ['crawlers'], queryFn: api.getCrawlers })

  const lists = (data?.lists ?? []).filter((l) => !l.disabled)
  // Allow rules that let a crawler in on its name although it could be verified.
  const open = config.rules.filter(
    (r) =>
      r.enabled && r.action === 'allow' && !r.verify && ruleAgents(r).some((a) => canVerify(a, lists, config.crawlers.dns_off)),
  )
  const agents = open.flatMap(ruleAgents)
  const failed = data?.in_use ? lists.filter((l) => l.error) : []
  const items: Item[] = []

  if (!config.protection.enabled)
    items.push({ key: 'off', icon: ShieldOff, title: t('overview.offTitle'), desc: t('overview.offDesc', { target: config.server.target || t('common.notSet') }), to: '/protection', action: t('overview.turnOn'), primary: true })
  if (open.length)
    items.push({
      key: 'unverified',
      icon: AlertTriangle,
      title: t('attention.unverified', { count: open.length, n: formatNumber(open.length) }),
      desc: t('attention.unverifiedDesc', {
        verifiable: formatNumber(agents.filter((a) => canVerify(a, lists, config.crawlers.dns_off)).length),
        total: formatNumber(agents.length),
      }),
      to: '/rules?tab=crawlers',
      action: t('attention.verify'),
      primary: true,
    })
  if (failed.length)
    items.push({ key: 'lists', icon: AlertTriangle, title: t('attention.lists'), desc: t('attention.listsDesc', { lists: failed.map((l) => l.name).join(', ') }), to: '/rules?tab=crawlers', action: t('attention.openRules') })
  if (state?.restart_required)
    items.push({ key: 'restart', icon: Power, title: t('shell.restartTitle'), desc: t('shell.restartDesc', { proxy: state.listen, admin: state.admin_listen }), to: '/server', action: t('attention.openServer') })
  if (!items.length) return null

  return (
    <section className="rounded-lg border">
      <h2 className="border-b px-5 py-3.5 text-sm font-semibold">{t('attention.title')}</h2>
      <div className="divide-y">
        {items.map((item) => (
          <div key={item.key} className="flex flex-wrap items-center gap-3.5 px-5 py-4">
            <item.icon aria-hidden className="size-[18px] shrink-0 text-[#fcd34d]" />
            <div className="min-w-0 flex-1 basis-72">
              <p className="font-medium">{item.title}</p>
              <p className="mt-0.5 text-muted-foreground">{item.desc}</p>
            </div>
            <Button asChild variant={item.primary ? 'default' : 'outline'} className="w-full sm:w-auto">
              <Link to={item.to}>{item.action}</Link>
            </Button>
          </div>
        ))}
      </div>
    </section>
  )
}
