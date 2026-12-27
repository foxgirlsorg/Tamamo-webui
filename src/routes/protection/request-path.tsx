import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Pill, type Tone } from '@/components/pill'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useDraft, useScope } from '@/lib/draft-context'
import { formatNumber } from '@/lib/i18n'
import type { Action, Protection, Rule } from '@/lib/types'
import { cn } from '@/lib/utils'

import { BypassFields, HoneypotFields, RateFields, UnprotectedFields, WebhookList } from './checks'

interface Step {
  key: string
  summary: string
  status: string
  tone: Tone
  enabled?: boolean
  onEnabled?: (on: boolean) => void
  body?: ReactNode
  action?: ReactNode
}

/** The checks a request goes through, in the server's order, each edited in place. */
export function RequestPath({ p, edit }: { p: Protection; edit: (fn: (p: Protection) => void) => void }) {
  const { t } = useTranslation()
  const { draft } = useDraft()
  const { site, isOwn } = useScope()
  const [open, setOpen] = useState<string | null>(null)

  const rules: Rule[] = site && isOwn('rules') ? site.rules : draft.rules
  const enabledRules = rules.filter((r) => r.enabled)
  const verifying = enabledRules.filter((r) => r.verify).length
  const hooks = p.webhooks.filter((w) => w.enabled).length
  const modules = draft.modules.filter((m) => m.enabled).length

  const on = (yes: boolean, text?: string): { status: string; tone: Tone } => ({
    status: yes ? (text ?? t('path.on')) : t('path.off'),
    tone: yes ? 'green' : 'outline',
  })
  const n = (value: number) => ({ n: formatNumber(value) })
  const linkButton = (to: string, label: string) => (
    <Button asChild variant="outline" size="sm">
      <Link to={to}>{label}</Link>
    </Button>
  )

  // Same order as internal/server.
  const steps: Step[] = [
    {
      key: 'honeypot',
      summary: p.honeypot.paths.length
        ? t('path.sum.honeypot', { ...n(p.honeypot.paths.length), hours: formatNumber(p.honeypot.ban_hours) })
        : t('path.sum.honeypotEmpty'),
      ...on(p.honeypot.enabled),
      enabled: p.honeypot.enabled,
      onEnabled: (v) => edit((x) => void (x.honeypot.enabled = v)),
      body: <HoneypotFields protection={p} edit={edit} />,
    },
    {
      key: 'unprotected',
      summary: p.unprotected_paths.join(', ') || t('path.sum.noPaths'),
      ...on(p.unprotected_paths.length > 0, t('path.count', n(p.unprotected_paths.length))),
      body: <UnprotectedFields protection={p} edit={edit} />,
    },
    {
      key: 'bypass',
      summary: t('path.sum.bypass'),
      ...on(p.bypass_headers.length > 0, t('path.count', n(p.bypass_headers.length))),
      body: <BypassFields headers={p.bypass_headers} edit={edit} />,
    },
    {
      key: 'verified',
      summary: t('path.sum.verified'),
      ...on(verifying > 0 || p.verified_bots.enabled),
      action: (
        <Link to="/rules?tab=crawlers" className="text-[13px] text-[#f0a0a0] underline underline-offset-2">
          {t('path.setUp')}
        </Link>
      ),
    },
    {
      key: 'rate',
      summary: t('path.sum.rate', { ...n(p.rate_limit.requests), seconds: formatNumber(p.rate_limit.window_seconds) }),
      ...on(p.rate_limit.enabled),
      enabled: p.rate_limit.enabled,
      onEnabled: (v) => edit((x) => void (x.rate_limit.enabled = v)),
      body: <RateFields rate={p.rate_limit} edit={edit} />,
    },
    {
      key: 'webhooks',
      summary: t('path.sum.webhooks'),
      ...on(hooks > 0, t('path.count', n(hooks))),
      body: <WebhookList hooks={p.webhooks} edit={edit} />,
    },
    {
      key: 'modules',
      summary: t('path.sum.modules'),
      ...on(modules > 0, t('path.count', n(modules))),
      action: linkButton('/modules', t('path.openModules')),
    },
    {
      key: 'rules',
      summary: t('path.sum.rules', n(enabledRules.length)),
      status: t('path.always'),
      tone: 'grey',
      action: linkButton('/rules', t('attention.openRules')),
    },
    {
      key: 'fallback',
      summary: t(`protection.fallback.${p.default_action}`),
      status: t('path.default'),
      tone: 'grey',
      action: (
        <Select value={p.default_action} onValueChange={(v) => edit((x) => void (x.default_action = v as Action))}>
          <SelectTrigger aria-label={t('protection.defaultAction')} className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(['allow', 'challenge', 'block'] as const).map((a) => (
              <SelectItem key={a} value={a}>
                {t(`action.${a}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
    },
  ]

  return (
    <section className="rounded-lg border">
      <div className="border-b px-5 py-4">
        <h2 className="text-sm font-semibold">{t('path.title')}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{t('path.desc')}</p>
      </div>
      <ol className="divide-y">
        {steps.map((step, i) => {
          const expanded = open === step.key && !!step.body
          const name = t(`path.step.${step.key}`)
          return (
            <li key={step.key}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
                <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full border text-xs text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <button
                  type="button"
                  disabled={!step.body}
                  aria-expanded={step.body ? expanded : undefined}
                  onClick={() => setOpen(expanded ? null : step.key)}
                  className="min-w-0 flex-1 basis-40 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <span className="block font-medium">{name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">{step.summary}</span>
                </button>
                <Pill tone={step.tone}>{step.status}</Pill>
                {step.onEnabled ? <Switch checked={step.enabled} onCheckedChange={step.onEnabled} aria-label={name} /> : null}
                {step.action}
                {step.body ? (
                  <Button variant="ghost" size="icon-sm" aria-label={name} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : step.key)}>
                    <ChevronDown aria-hidden className={cn('transition-transform', expanded && 'rotate-180')} />
                  </Button>
                ) : (
                  <span className="hidden w-8 sm:block" />
                )}
              </div>
              {expanded ? <div className="px-5 pt-1 pb-5 sm:pl-14">{step.body}</div> : null}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
