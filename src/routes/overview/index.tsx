import './i18n'

import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AlertCircle } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { PageHeader } from '@/components/page-header'
import { Pill, type Tone } from '@/components/pill'
import { TopBar } from '@/components/top-bar'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useIsMobile } from '@/hooks/use-mobile'
import { useDraft } from '@/lib/draft-context'
import { formatNumber, formatRelativeTime } from '@/lib/i18n'
import type { Config, Counters, Event, StatsSnapshot } from '@/lib/types'
import { cn } from '@/lib/utils'

import { NeedsAttention } from './attention'
import { ALL_SITES, DEFAULT_SITE, bucketDate, formatCompact, formatPercent, siteLabel, siteName, useStats } from './stats'
import { StatsOffState } from './stats-controls'

const letThrough = (c: Counters) => (c.passed || 0) + (c.allowed || 0)
const solveRate = (c: Counters) => (c.challenged ? formatPercent(Math.round((c.solved / c.challenged) * 100)) : '—')

/** Overview: what needs attention, what happened to requests, latest events, sites. */
export function OverviewPage() {
  const { t } = useTranslation()
  const { server } = useDraft()
  const config = server.config
  const sites = config.sites
  const [picked, setPicked] = useState(ALL_SITES)

  // A site that was deleted or renamed in another session falls back to all sites.
  const known = picked === ALL_SITES || picked === DEFAULT_SITE || sites.some((s) => s.id === picked)
  const scope = known ? picked : ALL_SITES
  const stats = useStats(scope === ALL_SITES ? '' : scope)
  const st = stats.data
  const isMobile = useIsMobile()
  // On a phone the site picker sits beside the title.
  const picker = (
    <Select value={scope} onValueChange={setPicked}>
      <SelectTrigger aria-label={t('overview.show')} className="w-auto text-foreground">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_SITES}>{t('overview.allSites')}</SelectItem>
        <SelectItem value={DEFAULT_SITE}>{t('common.defaultSite')}</SelectItem>
        {sites.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {siteName(s)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  return (
    <div className="space-y-6">
      <TopBar
        left={
          sites.length && !isMobile ? (
            <>
              <span>{t('overview.show')}</span>
              {picker}
            </>
          ) : null
        }
        right={st?.enabled ? t('overview.updates') : null}
      />

      <PageHeader
        title={t('nav.overview')}
        description={isMobile ? undefined : <Summary config={server.effective} />}
        actions={isMobile && sites.length ? picker : undefined}
        className="max-md:items-center"
      />

      <NeedsAttention />

      {stats.isError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden />
          <AlertTitle>{t('overview.statsError')}</AlertTitle>
          <AlertDescription>{stats.error instanceof Error ? stats.error.message : null}</AlertDescription>
        </Alert>
      ) : null}

      {!st && !stats.isError ? <Skeleton className="h-72" /> : null}
      {st && !st.enabled ? <StatsOffState description={t('statsOff.hint')} /> : null}

      {st && st.enabled ? (
        <>
          <div className="flex flex-wrap items-stretch gap-6">
            <Traffic st={st} />
            <LatestEvents events={st.events ?? []} />
          </div>
          {scope === ALL_SITES && sites.length ? <SitesTable st={st} config={config} /> : null}
        </>
      ) : null}
    </div>
  )
}

function Summary({ config }: { config: Config }) {
  const { t } = useTranslation()
  if (!config.protection.enabled) return <>{t('overview.summaryOff')}</>
  const rules = config.rules.filter((r) => r.enabled).length
  const sites = config.sites.length + 1
  return (
    <>
      {t('overview.summary', { count: sites, sites: formatNumber(sites), rules: formatNumber(rules) })}{' '}
      {t(`overview.fallback.${config.protection.default_action}`)}
    </>
  )
}

function Stat({ label, value, swatch, big }: { label: string; value: number; swatch?: string; big?: boolean }) {
  return (
    <div className="flex min-w-[130px] flex-1 flex-col gap-1">
      <span className="flex items-center gap-[7px] text-[13px] text-muted-foreground">
        {swatch ? <span aria-hidden className={cn('size-2 rounded-[2px]', swatch)} /> : null}
        {label}
      </span>
      <span className={cn('leading-[34px] font-semibold tabular-nums', big ? 'text-[30px]' : 'text-[22px]')}>
        {formatNumber(value || 0)}
      </span>
    </div>
  )
}

function Traffic({ st }: { st: StatsSnapshot }) {
  const { t, i18n } = useTranslation()
  const last = st.last24h
  const data = (st.hours ?? []).map((b) => ({
    label: bucketDate(b.t).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }),
    pass: letThrough(b),
    challenge: b.challenged || 0,
    block: b.blocked || 0,
  }))
  const config = {
    pass: { label: t('overview.letThrough'), color: '#52525b' },
    challenge: { label: t('stat.challenged'), color: 'var(--primary)' },
    block: { label: t('stat.blocked'), color: '#e4e4e7' },
  }

  return (
    <section className="flex min-w-0 flex-[2_1_34rem] flex-col gap-6 rounded-lg border p-5">
      <div className="flex justify-between gap-3">
        <h2 className="text-sm font-semibold">{t('overview.happened')}</h2>
        <span className="text-[13px] text-muted-foreground">{t('overview.last24')}</span>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Stat big label={t('stat.requests')} value={last.requests} />
        <Stat label={config.pass.label} value={letThrough(last)} swatch="bg-[#52525b]" />
        <Stat label={config.challenge.label} value={last.challenged} swatch="bg-primary" />
        <Stat label={config.block.label} value={last.blocked} swatch="bg-[#e4e4e7]" />
      </div>
      <ChartContainer config={config} className="h-[260px] w-full">
        <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32} />
          <YAxis width={40} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(v: number) => formatCompact(v)} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="pass" stackId="a" fill="var(--color-pass)" isAnimationActive={false} />
          <Bar dataKey="challenge" stackId="a" fill="var(--color-challenge)" isAnimationActive={false} />
          <Bar dataKey="block" stackId="a" fill="var(--color-block)" isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    </section>
  )
}

const EVENT_TONE: Record<string, Tone> = { challenge: 'grey', solve: 'green', fail: 'amber', block: 'red' }

function LatestEvents({ events }: { events: Event[] }) {
  const { t } = useTranslation()
  const shown = events.slice(0, 6)
  return (
    <section className="min-w-0 flex-[1_1_20rem] rounded-lg border p-5 max-md:hidden">
      <div className="flex justify-between gap-3">
        <h2 className="text-sm font-semibold">{t('overview.latest')}</h2>
        <Link to="/activity" className="text-[13px] text-[#f0a0a0] underline underline-offset-2">
          {t('overview.openActivity')}
        </Link>
      </div>
      {shown.length ? (
        <ul className="mt-2.5 divide-y">
          {shown.map((e, i) => (
            <li key={i} className="flex items-center gap-3 py-2.5">
              <span className="w-[76px] shrink-0">
                <Pill tone={EVENT_TONE[e.kind] ?? 'grey'}>{t(`overview.kind.${e.kind}`, { defaultValue: e.kind })}</Pill>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-[13px]">{e.host + e.path}</span>
                <span className="block text-xs text-muted-foreground">{e.ip}</span>
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{formatRelativeTime(e.time)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">{t('overview.noEvents')}</p>
      )}
    </section>
  )
}

function SitesTable({ st, config }: { st: StatsSnapshot; config: Config }) {
  const { t } = useTranslation()
  const rows = [...(st.sites ?? [])].sort((a, b) => (b.last24h.requests || 0) - (a.last24h.requests || 0))
  const columns: [string, (c: Counters) => string, boolean][] = [
    [t('stat.requests'), (c) => formatNumber(c.requests || 0), false],
    [t('stat.challenged'), (c) => formatNumber(c.challenged || 0), true],
    [t('stat.solved'), (c) => formatNumber(c.solved || 0), true],
    [t('stat.blocked'), (c) => formatNumber(c.blocked || 0), true],
    [t('overview.kpi.rate'), solveRate, true],
  ]
  const cell = (hide: boolean) => cn('px-5 text-right tabular-nums', hide && 'hidden sm:table-cell')
  const small = (c: Counters) => (
    <span className="block text-xs font-normal text-muted-foreground sm:hidden">
      {t('overview.siteLine', { checked: formatNumber(c.challenged || 0), blocked: formatNumber(c.blocked || 0) })}
    </span>
  )

  return (
    <section className="rounded-lg border">
      <div className="flex justify-between gap-3 px-5 pt-4 pb-1.5">
        <h2 className="text-sm font-semibold">{t('overview.sitesTitle')}</h2>
        <Link to="/sites" className="text-[13px] text-[#f0a0a0] underline underline-offset-2">
          {t('overview.manageSites')}
        </Link>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-5 text-xs font-normal text-muted-foreground">{t('overview.col.site')}</TableHead>
            {columns.map(([label, , hide]) => (
              <TableHead key={label} className={cn(cell(hide), 'text-xs font-normal text-muted-foreground')}>
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.site}>
              <TableCell className="px-5 py-3 font-medium">
                {siteLabel(row.site, config)}
                {small(row.last24h)}
              </TableCell>
              {columns.map(([label, value, hide]) => (
                <TableCell key={label} className={cell(hide)}>
                  {value(row.last24h)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="bg-transparent">
          <TableRow>
            <TableCell className="px-5 py-3">{t('overview.allSites')}</TableCell>
            {columns.map(([label, value, hide]) => (
              <TableCell key={label} className={cell(hide)}>
                {value(st.last24h)}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      </Table>
    </section>
  )
}
