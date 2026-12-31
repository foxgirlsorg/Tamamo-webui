import { useState } from 'react'
import { ChevronDown, ChevronUp, Copy, GripVertical, Plus, Trash2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Field, NumberField } from '@/components/fields'
import { Pill, type Tone } from '@/components/pill'
import { Segmented } from '@/components/segmented'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { getAtPath, setAtPath } from '@/lib/config'
import { canVerify, ruleAgents } from '@/lib/crawlers'
import { useDraft, useScope } from '@/lib/draft-context'
import { formatNumber } from '@/lib/i18n'
import type { Action, CrawlerList, Protection, Rule } from '@/lib/types'
import { cn } from '@/lib/utils'

import { METHODS, ruleSummary } from './helpers'
import { TagField } from './tag-input'

export const ACTION_TONE: Record<Action, Tone> = { allow: 'green', challenge: 'grey', block: 'red' }

interface RuleRowProps {
  rule: Rule
  index: number
  total: number
  /** Draft path of the rule list ("rules" or "sites.2.rules"). */
  listPath: string
  lists: CrawlerList[]
  /** Matches counted by the statistics; null while they are off. */
  matches: number | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onMove: (to: number) => void
  onDuplicate: () => void
  onDelete: () => void
  drag: {
    start: () => void
    drop: () => void
  }
}

/** One rule: a row that opens into verification, action, order and conditions. */
export function RuleRow({
  rule,
  index,
  total,
  listPath,
  lists,
  matches,
  open,
  onOpenChange,
  onMove,
  onDuplicate,
  onDelete,
  drag,
}: RuleRowProps) {
  const { t } = useTranslation()
  const { draft, setDraft } = useDraft()
  const { sectionPath } = useScope()
  const [editing, setEditing] = useState(false)
  const [dragging, setDragging] = useState(false)
  const base = `${listPath}.${index}`
  const label = rule.name || t('rules.untitled')
  const effectiveDifficulty = getAtPath<Protection>(draft, sectionPath('protection'))?.difficulty ?? 0
  const fieldId = `rule-${rule.id}`

  const agents = ruleAgents(rule)
  const dnsOff = draft.crawlers.dns_off
  const verifiable = agents.filter((a) => canVerify(a, lists, dnsOff))
  const usesAgents = rule.action === 'allow' && agents.length > 0

  /** Writes one value into this rule (path relative to the rule). */
  const update = (path: string, value: unknown) => {
    setDraft((d) => {
      setAtPath(d, `${base}.${path}`, value)
    })
  }

  const setMethod = (method: string, checked: boolean) => {
    const set = new Set(rule.match.methods)
    if (checked) set.add(method)
    else set.delete(method)
    update(
      'match.methods',
      METHODS.filter((m) => set.has(m)),
    )
  }

  const setHeader = (i: number, key: 'name' | 'pattern', value: string) => {
    setDraft((d) => {
      setAtPath(d, `${base}.match.headers.${i}.${key}`, value)
    })
  }

  return (
    <li
      data-rule-id={rule.id}
      className={cn('border-b', dragging && 'opacity-50')}
      onDragOver={(e) => e.preventDefault()}
      onDrop={drag.drop}
    >
      <div className={cn('flex items-center gap-3 px-4 py-3', !rule.enabled && 'opacity-60')}>
        <span
          draggable
          onDragStart={() => {
            setDragging(true)
            drag.start()
          }}
          onDragEnd={() => setDragging(false)}
          className="cursor-grab text-muted-foreground"
          aria-hidden
        >
          <GripVertical className="size-4" />
        </span>
        <span aria-hidden className="w-5 shrink-0 text-[13px] text-muted-foreground tabular-nums">
          {index + 1}
        </span>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => onOpenChange(!open)}
          className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="block truncate font-medium">{label}</span>
          <span className="block truncate text-[13px] text-muted-foreground">{ruleSummary(rule, t)}</span>
        </button>
        {usesAgents ? (
          <Pill tone={rule.verify ? 'green' : verifiable.length ? 'amber' : 'grey'} className="hidden sm:inline-flex">
            {rule.verify ? t('rules.verified') : t('rules.nameOnly')}
          </Pill>
        ) : null}
        <Pill tone={ACTION_TONE[rule.action]}>{t(`action.${rule.action}`)}</Pill>
        {matches !== null ? (
          <span className="hidden w-16 shrink-0 text-right text-[13px] tabular-nums md:block">{formatNumber(matches)}</span>
        ) : null}
        <Switch
          checked={rule.enabled}
          onCheckedChange={(v) => update('enabled', v)}
          aria-label={t('rules.enabledLabel', { name: label })}
        />
      </div>

      {open ? (
        <div className="space-y-3 px-4 pb-4 sm:pl-[76px]">
          {usesAgents ? (
            <div className="space-y-3 rounded-lg border p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor={`${fieldId}-verify`} className="font-semibold">
                    {t('rules.verify')}
                  </Label>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">
                    {t('rules.canVerify', { n: formatNumber(verifiable.length), total: formatNumber(agents.length) })}
                  </p>
                </div>
                <Switch id={`${fieldId}-verify`} checked={rule.verify} onCheckedChange={(v) => update('verify', v)} />
              </div>
              <ul className="flex flex-wrap gap-1.5">
                {agents.map((a) => (
                  <li
                    key={a}
                    className={cn(
                      'rounded-md px-2 py-1 font-mono text-xs',
                      verifiable.includes(a) ? 'bg-[#52525b] text-foreground' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {a}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="size-2 rounded-[2px] bg-[#52525b]" />
                  {t('rules.legendCan')}
                </span>
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="size-2 rounded-[2px] bg-muted" />
                  {t('rules.legendName')}
                </span>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-muted-foreground">{t('rules.then')}</span>
            <Segmented<Action>
              label={t('rules.action')}
              value={rule.action}
              onChange={(v) => update('action', v)}
              options={(['allow', 'challenge', 'block'] as const).map((v) => ({ value: v, label: t(`action.${v}`) }))}
            />
            <span className="grow" />
            <Button variant="ghost" data-move="-1" disabled={index === 0} onClick={() => onMove(index - 1)}>
              <ChevronUp aria-hidden />
              {t('common.moveUp')}
            </Button>
            <Button variant="ghost" data-move="1" disabled={index === total - 1} onClick={() => onMove(index + 1)}>
              <ChevronDown aria-hidden />
              {t('common.moveDown')}
            </Button>
            <Button variant="outline" aria-expanded={editing} onClick={() => setEditing(!editing)}>
              {editing ? t('rules.closeConditions') : t('rules.editConditions')}
            </Button>
          </div>

          {editing ? (
            <div className="rounded-lg border p-4">
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field id={`${fieldId}-name`} label={t('rules.name')}>
                <Input
                  id={`${fieldId}-name`}
                  value={rule.name}
                  onChange={(e) => update('name', e.currentTarget.value)}
                  autoComplete="off"
                />
              </Field>

              {rule.action === 'challenge' ? (
                <Field
                  id={`${fieldId}-difficulty`}
                  label={t('rules.difficultyOverride')}
                  help={t('rules.difficultyHelp', { n: formatNumber(effectiveDifficulty) })}
                >
                  <NumberField
                    id={`${fieldId}-difficulty`}
                    value={rule.difficulty}
                    min={0}
                    max={8}
                    onChange={(n) => update('difficulty', n)}
                    aria-describedby={`${fieldId}-difficulty-help`}
                  />
                </Field>
              ) : (
                <Field id={`${fieldId}-difficulty`} label={t('protection.difficulty')}>
                  <p className="pt-2 text-sm text-muted-foreground">{t('rules.difficultyOnlyCheck')}</p>
                </Field>
              )}
            </div>

            {rule.action === 'challenge' ? (
              <Field id={`${fieldId}-challenge`} label={t('protection.challenge')}>
                <Select value={rule.challenge || 'site'} onValueChange={(v) => update('challenge', v === 'site' ? '' : v)}>
                  <SelectTrigger id={`${fieldId}-challenge`} className="w-full md:w-72">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="site">{t('rules.challengeSite')}</SelectItem>
                    <SelectItem value="pow">{t('challenge.pow')}</SelectItem>
                    <SelectItem value="browser">{t('challenge.browser')}</SelectItem>
                    <SelectItem value="pow+browser">{t('challenge.both')}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            ) : null}

            {rule.action !== 'block' ? (
              <div className="grid items-start gap-4 md:grid-cols-2">
                <Field id={`${fieldId}-limit`} label={t('rules.limit')} help={t('rules.limitHelp')}>
                  <NumberField
                    id={`${fieldId}-limit`}
                    value={rule.limit?.requests ?? 0}
                    min={0}
                    max={1_000_000}
                    onChange={(v) => update('limit', { window_seconds: rule.limit?.window_seconds || 60, requests: v })}
                  />
                </Field>
                {rule.limit?.requests ? (
                  <Field id={`${fieldId}-limit-window`} label={t('rules.limitWindow')}>
                    <NumberField
                      id={`${fieldId}-limit-window`}
                      value={rule.limit.window_seconds}
                      min={1}
                      max={86400}
                      suffix={t('unit.seconds')}
                      onChange={(v) => update('limit.window_seconds', v)}
                    />
                  </Field>
                ) : null}
              </div>
            ) : null}

            <Field id={`${fieldId}-note`} label={t('rules.note')}>
              <Input
                id={`${fieldId}-note`}
                value={rule.note}
                placeholder={t('rules.notePlaceholder')}
                onChange={(e) => update('note', e.currentTarget.value)}
                autoComplete="off"
              />
            </Field>

            <Separator />

            <div className="space-y-1">
              <h3 className="text-sm font-semibold">{t('rules.conditions')}</h3>
              <p className="text-sm text-muted-foreground">{t('rules.conditionsHelp')}</p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <TagField
                id={`${fieldId}-paths`}
                label={t('rules.paths')}
                help={t('rules.pathsHelp')}
                placeholder="/admin/*"
                value={rule.match.paths}
                onChange={(v) => update('match.paths', v)}
              />
              <TagField
                id={`${fieldId}-agents`}
                label={t('rules.agents')}
                help={t('rules.agentsHelp')}
                placeholder="*GPTBot*"
                value={rule.match.user_agents}
                onChange={(v) => update('match.user_agents', v)}
              />
              <TagField
                id={`${fieldId}-ips`}
                label={t('rules.ips')}
                help={t('rules.ipsHelp')}
                placeholder="203.0.113.7"
                value={rule.match.ips}
                onChange={(v) => update('match.ips', v)}
              />
              <TagField
                id={`${fieldId}-hosts`}
                label={t('rules.hosts')}
                help={t('rules.hostsHelp')}
                placeholder="example.com"
                value={rule.match.hosts}
                onChange={(v) => update('match.hosts', v)}
              />

              <div className="grid content-start gap-2">
                <Label id={`${fieldId}-methods-label`}>{t('rules.methods')}</Label>
                <div
                  role="group"
                  aria-labelledby={`${fieldId}-methods-label`}
                  aria-describedby={`${fieldId}-methods-help`}
                  className="flex flex-wrap gap-x-5 gap-y-2"
                >
                  {METHODS.map((method) => {
                    const checkId = `${fieldId}-m-${method}`
                    return (
                      <div key={method} className="flex items-center gap-2">
                        <Checkbox
                          id={checkId}
                          checked={rule.match.methods.includes(method)}
                          onCheckedChange={(v) => setMethod(method, v === true)}
                        />
                        <Label htmlFor={checkId} className="font-mono font-normal">
                          {method}
                        </Label>
                      </div>
                    )
                  })}
                </div>
                <p id={`${fieldId}-methods-help`} className="text-xs text-muted-foreground">
                  {t('rules.methodsHelp')}
                </p>
              </div>

              <div className="grid content-start gap-2">
                <Label>{t('rules.headers')}</Label>
                <div className="grid gap-2">
                  {rule.match.headers.map((hd, hi) => (
                    <div key={hi} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                      <Input
                        className="font-mono"
                        value={hd.name}
                        placeholder={t('rules.headerName')}
                        aria-label={t('rules.headerName')}
                        onChange={(e) => setHeader(hi, 'name', e.currentTarget.value)}
                      />
                      <Input
                        className="font-mono"
                        value={hd.pattern}
                        placeholder={t('rules.headerPatternPlaceholder')}
                        aria-label={t('rules.headerPattern')}
                        onChange={(e) => setHeader(hi, 'pattern', e.currentTarget.value)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('rules.removeHeader')}
                        title={t('rules.removeHeader')}
                        onClick={() =>
                          setDraft((d) => {
                            const list = getAtPath<Rule['match']['headers']>(d, `${base}.match.headers`)
                            list.splice(hi, 1)
                          })
                        }
                      >
                        <X aria-hidden />
                      </Button>
                    </div>
                  ))}
                </div>
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setDraft((d) => {
                        getAtPath<Rule['match']['headers']>(d, `${base}.match.headers`).push({ name: '', pattern: '' })
                      })
                    }
                  >
                    <Plus aria-hidden />
                    {t('rules.addHeader')}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{t('rules.headersHelp')}</p>
              </div>
            </div>
              </div>
              <p className="mt-5 text-xs text-muted-foreground">{t('rules.syntaxShort')}</p>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="ghost" onClick={onDuplicate}>
                  <Copy aria-hidden />
                  {t('common.duplicate')}
                </Button>
                <Button variant="ghost" className="text-destructive" onClick={onDelete}>
                  <Trash2 aria-hidden />
                  {t('common.delete')}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}
