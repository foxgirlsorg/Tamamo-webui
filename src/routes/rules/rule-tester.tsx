import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronRight, Plus, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { api } from '@/lib/api'
import { getAtPath } from '@/lib/config'
import { useDraft, useScope } from '@/lib/draft-context'
import type { Rule, TestResult } from '@/lib/types'
import { cn } from '@/lib/utils'

import { METHODS } from './helpers'

const CLAUDEBOT = 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)'
const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'
/** A documentation address: on nobody's list. */
const OUTSIDE = '203.0.113.7'

interface HeaderRow {
  name: string
  value: string
}

/** Describes a request and shows what happens to it, with the rules as they are on screen. */
export function RuleTester() {
  const { t } = useTranslation()
  const { draft } = useDraft()
  const { site, sectionPath } = useScope()
  const [form, setForm] = useState({ method: 'GET', host: '', path: '/blog/', user_agent: CLAUDEBOT, ip: OUTSIDE })
  const [headers, setHeaders] = useState<HeaderRow[]>([])

  const lists = useQuery({ queryKey: ['crawlers'], queryFn: api.getCrawlers }).data?.lists ?? []
  const real = lists.find((l) => l.agents.includes('claudebot'))?.ranges.find((r) => !r.includes(':'))?.split('/')[0]

  const body = {
    ...form,
    // With a site picked and no host typed, test that site.
    host: form.host || site?.hosts[0] || '',
    headers: Object.fromEntries(headers.filter((h) => h.name.trim()).map((h) => [h.name.trim(), h.value])),
    rules: getAtPath<Rule[]>(draft, sectionPath('rules')) ?? [],
    crawlers: draft.crawlers,
  }
  // Ask again a moment after the last change.
  const key = JSON.stringify(body)
  const [settled, setSettled] = useState(key)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(key), 400)
    return () => clearTimeout(timer)
  }, [key])
  const query = useQuery({
    queryKey: ['rule-test', settled],
    queryFn: () => api.testRule(JSON.parse(settled) as typeof body),
    placeholderData: keepPreviousData,
    retry: false,
  })

  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }))
  const sample = (name: string, user_agent: string, ip: string) => (
    <Button type="button" variant="outline" size="sm" onClick={() => set({ user_agent, ip })}>
      {name}
    </Button>
  )
  const field = (id: 'user_agent' | 'ip' | 'path' | 'host', label: string, placeholder?: string) => (
    <div className="grid gap-2">
      <Label htmlFor={`tester-${id}`}>{label}</Label>
      <Input
        id={`tester-${id}`}
        className="font-mono"
        value={form[id]}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => set({ [id]: e.currentTarget.value })}
      />
    </div>
  )

  return (
    <section className="space-y-4 rounded-lg border p-5" aria-labelledby="tester-title">
      <div>
        <h2 id="tester-title" className="text-sm font-semibold">
          {t('tester.title')}
        </h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{t('tester.desc')}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {sample(t('tester.fake'), CLAUDEBOT, OUTSIDE)}
        {real ? sample(t('tester.real'), CLAUDEBOT, real) : null}
        {sample('Firefox', FIREFOX, OUTSIDE)}
      </div>
      {field('user_agent', t('tester.agent'))}
      {field('ip', t('tester.ip'), OUTSIDE)}
      {field('path', t('tester.path'), '/')}

      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="group -ml-2">
            <ChevronRight aria-hidden className="transition-transform group-data-[state=open]:rotate-90" />
            {t('tester.more')}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 pt-3">
          <div className="grid gap-2">
            <Label htmlFor="tester-method">{t('tester.method')}</Label>
            <Select value={form.method} onValueChange={(method) => set({ method })}>
              <SelectTrigger id="tester-method" className="w-full font-mono">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METHODS.map((m) => (
                  <SelectItem key={m} value={m} className="font-mono">
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {field('host', t('tester.host'), 'example.com')}
          {headers.map((h, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
              {(['name', 'value'] as const).map((k) => (
                <Input
                  key={k}
                  className="font-mono"
                  value={h[k]}
                  placeholder={t(k === 'name' ? 'rules.headerName' : 'tester.headerValue')}
                  aria-label={t(k === 'name' ? 'rules.headerName' : 'tester.headerValue')}
                  onChange={(e) => {
                    const v = e.currentTarget.value
                    setHeaders((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
                  }}
                />
              ))}
              <Button type="button" variant="ghost" size="icon" aria-label={t('tester.removeHeader')} onClick={() => setHeaders((rows) => rows.filter((_, j) => j !== i))}>
                <X aria-hidden />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setHeaders((rows) => [...rows, { name: '', value: '' }])}>
            <Plus aria-hidden />
            {t('rules.addHeader')}
          </Button>
        </CollapsibleContent>
      </Collapsible>

      <div aria-live="polite">
        {query.isError ? (
          <p className="text-sm text-destructive">{query.error.message}</p>
        ) : query.data ? (
          <Result result={query.data} rules={body.rules} />
        ) : null}
      </div>
    </section>
  )
}

function Result({ result: r, rules }: { result: TestResult; rules: Rule[] }) {
  const { t } = useTranslation()
  const at = r.rule ? rules.findIndex((x) => x.id === r.rule?.id) : -1
  const tone = {
    allow: 'bg-[#14291c] text-[#86efac]',
    challenge: 'bg-[#27272a] text-foreground',
    block: 'bg-[#331616] text-[#fca5a5]',
  }[r.action]
  const note = r.verification
    ? t(`tester.verification.${r.verification.verdict}`, { name: r.verification.crawler })
    : r.action === 'allow' && r.rule && rules[at]?.match.user_agents.length
      ? t('tester.nameOnly')
      : r.action === 'challenge' && rules[at]?.action === 'allow'
        ? t('tester.unlisted')
        : ''

  return (
    <div className={cn('rounded-lg p-4', tone)}>
      <p className="text-lg font-semibold">{t(`tester.outcome.${r.action}`)}</p>
      <p className="mt-1 text-[13px] text-foreground">
        {r.rule ? t('tester.byRule', { n: at + 1, name: r.rule.name }) : t('tester.noMatch')} {note}
      </p>
      {r.challenge ? (
        <p className="mt-1 text-[13px] text-muted-foreground">
          {t('protection.challenge')}: {t(`challenge.${r.challenge === 'pow+browser' ? 'both' : r.challenge}`)}
        </p>
      ) : null}
    </div>
  )
}
