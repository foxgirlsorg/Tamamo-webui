import './i18n'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Plus } from 'lucide-react'

import { LockedBadge } from '@/components/fields'
import { PageHeader } from '@/components/page-header'
import { TopBar } from '@/components/top-bar'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useDraft } from '@/lib/draft-context'
import { formatNumber } from '@/lib/i18n'
import type { Counters } from '@/lib/types'
import { cn } from '@/lib/utils'

import { DefaultSitePanel, SitePanel } from './site-panel'

/** Random temporary ID for a new site. The real ID is derived from the name on save. */
function newId(): string {
  const b = new Uint8Array(6)
  crypto.getRandomValues(b)
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
}

/** Sites screen: a table of sites and the selected one's settings beside it. */
export function SitesPage() {
  const { t } = useTranslation()
  const { draft, setDraft, effective, locked } = useDraft()
  /** Index in draft.sites of the site in the panel; -1 is the default site, null none. */
  const [selected, setSelected] = useState<number | null>(-1)
  const [freshId, setFreshId] = useState<string | null>(null)

  // Counters are optional: the screen works without them. Polls while the tab is visible.
  const stats = useQuery({
    queryKey: ['stats', 'sites'],
    queryFn: () => api.getStats(),
    refetchInterval: 10_000,
  })

  const counterFor = (id: string): Counters | null | undefined => {
    if (!stats.data) return undefined
    return (stats.data.sites ?? []).find((x) => x.site === id)?.last24h ?? null
  }

  const sites = draft.sites

  // Inline checks as the legacy screen did. The server still validates on save.
  const nameCount = new Map<string, number>()
  for (const s of sites) {
    const key = s.name.trim().toLowerCase()
    if (key) nameCount.set(key, (nameCount.get(key) ?? 0) + 1)
  }
  const hostOwner = new Map<string, number>()
  sites.forEach((s, i) => {
    for (const h of s.hosts) {
      const key = h.trim().toLowerCase()
      if (!hostOwner.has(key)) hostOwner.set(key, i)
    }
  })
  const errorsFor = (i: number): { name?: string; hosts?: string } => {
    const s = sites[i]
    const e: { name?: string; hosts?: string } = {}
    const key = s.name.trim().toLowerCase()
    if (key && (nameCount.get(key) ?? 0) > 1) e.name = t('sites.errDuplicateName')
    if (s.hosts.length === 0) {
      e.hosts = t('sites.errNoHosts')
    } else {
      const taken = s.hosts.find((h) => hostOwner.get(h.trim().toLowerCase()) !== i)
      if (taken) e.hosts = t('sites.errHostTaken', { host: taken })
    }
    return e
  }

  const addSite = () => {
    const id = newId()
    setDraft((d) => {
      d.sites.push({
        id,
        name: t('sites.newName', { n: d.sites.length + 1 }),
        hosts: [],
        target: '',
        own_protection: false,
        protection: structuredClone(d.protection),
        own_rules: false,
        rules: structuredClone(d.rules),
        own_page: false,
        page: structuredClone(d.page),
      })
    })
    setSelected(sites.length)
    setFreshId(id)
  }

  // A deleted or discarded site falls back to the default one.
  const index = selected === null || selected < sites.length ? selected : -1
  const site = index !== null && index >= 0 ? sites[index] : null
  const count = (id: string, key: 'requests' | 'blocked') => {
    const c = counterFor(id)
    return c ? formatNumber(c[key] || 0) : '—'
  }
  const own = (value: boolean) => (value ? <span className="font-semibold">{t('sites.own_')}</span> : <span className="text-muted-foreground">{t('sites.global_')}</span>)
  const defaultTarget = effective.server.target || t('common.notSet')
  const rows = [
    { i: -1, id: 'default', name: t('common.defaultSite'), hosts: t('sites.anyHost'), bad: false, target: defaultTarget, sections: [false, false, false] },
    ...sites.map((s, i) => ({
      i,
      id: s.id,
      name: s.name.trim() || t('sites.unnamed'),
      hosts: s.hosts.join(', ') || '—',
      bad: Object.keys(errorsFor(i)).length > 0,
      target: s.target || effective.server.target || t('common.notSet'),
      sections: [s.own_protection, s.own_rules, s.own_page],
    })),
  ]
  const head = 'px-4 text-xs font-normal text-muted-foreground'

  return (
    <div className="space-y-6">
      <TopBar left={<span className="text-[13px]">{t('sites.count', { count: sites.length, n: formatNumber(sites.length) })}</span>} />
      <PageHeader
        title={t('nav.sites')}
        description={t('sites.desc')}
        actions={
          <Button onClick={addSite}>
            <Plus aria-hidden />
            {t('sites.add')}
          </Button>
        }
      />

      <div className="flex flex-wrap items-start gap-5">
        <section className="min-w-0 flex-[999_1_32rem] rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={head}>{t('overview.col.site')}</TableHead>
                <TableHead className={cn(head, 'hidden md:table-cell')}>{t('sites.sendsTo')}</TableHead>
                {(['protection', 'rules', 'page'] as const).map((section) => (
                  <TableHead key={section} className={cn(head, 'hidden lg:table-cell')}>
                    {t(`sites.col.${section}`)}
                  </TableHead>
                ))}
                <TableHead className={cn(head, 'text-right')}>{t('sites.col.requests')}</TableHead>
                <TableHead className={cn(head, 'text-right')}>{t('stat.blocked')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.i} data-state={row.i === index ? 'selected' : undefined} className="cursor-pointer" onClick={() => setSelected(row.i)}>
                  <TableCell className="px-4 py-3">
                    <button type="button" aria-current={row.i === index} className="block rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      <span className="flex items-center gap-1.5 font-medium">
                        {row.name}
                        {row.bad ? <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-destructive" /> : null}
                      </span>
                      <span className="block text-[13px] whitespace-normal text-muted-foreground">{row.hosts}</span>
                    </button>
                  </TableCell>
                  <TableCell className="hidden px-4 font-mono text-xs md:table-cell">
                    {row.target}
                    {row.i === -1 && locked['server.target'] ? <LockedBadge env={locked['server.target']} className="mt-1 flex w-fit" /> : null}
                  </TableCell>
                  {row.sections.map((value, i) => (
                    <TableCell key={i} className="hidden px-4 lg:table-cell">
                      {own(value)}
                    </TableCell>
                  ))}
                  <TableCell className="px-4 text-right tabular-nums">{count(row.id, 'requests')}</TableCell>
                  <TableCell className="px-4 text-right tabular-nums">{count(row.id, 'blocked')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="border-t px-4 py-3 text-[13px] text-muted-foreground">{t('sites.footer')}</p>
        </section>

        {index !== null ? (
          <div className="min-w-0 flex-[1_1_20rem]">
            {site ? (
              <SitePanel
                key={`${index}-${site.id}`}
                index={index}
                site={site}
                autoFocusName={site.id === freshId}
                nameError={errorsFor(index).name}
                hostsError={errorsFor(index).hosts}
                onClose={() => setSelected(null)}
              />
            ) : (
              <DefaultSitePanel />
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
