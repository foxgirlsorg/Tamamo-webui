import './i18n'

import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Field, NumberField } from '@/components/fields'
import { PageHeader } from '@/components/page-header'
import { Segmented } from '@/components/segmented'
import { SiteScopePicker } from '@/components/site-scope-picker'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { getAtPath, setAtPath } from '@/lib/config'
import { useDraft, useScope } from '@/lib/draft-context'
import { formatNumber } from '@/lib/i18n'
import type { Challenge, Protection } from '@/lib/types'
import { cn } from '@/lib/utils'

import { RequestPath } from './request-path'

/** Typical hash rates used for the time estimate. */
const LAPTOP_HPS = 1_500_000
const PHONE_HPS = 400_000
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8]
const PASS_PRESETS = [24, 168, 720]

function unit(lang: string, value: number, u: string, digits = 0): string {
  try {
    return new Intl.NumberFormat(lang, { style: 'unit', unit: u, unitDisplay: u === 'millisecond' || u === 'second' ? 'short' : 'long', maximumFractionDigits: digits }).format(value)
  } catch {
    return `${value.toFixed(digits)} ${u}`
  }
}

function duration(lang: string, seconds: number): string {
  if (seconds < 1) return unit(lang, Math.max(1, Math.round(seconds * 1000)), 'millisecond')
  if (seconds < 60) return unit(lang, seconds, 'second', seconds < 10 ? 1 : 0)
  if (seconds < 3600) return unit(lang, Math.round(seconds / 60), 'minute')
  if (seconds < 86400) return unit(lang, seconds / 3600, 'hour', 1)
  return unit(lang, seconds / 86400, 'day', 1)
}

/** The difficulty buttons and what the picked level costs a visitor. */
function Difficulty({ level, onChange }: { level: number; onChange: (level: number) => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const hashes = 16 ** level
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Label id="difficulty-label">{t('protection.difficulty')}</Label>
        <span className="text-[13px] text-muted-foreground" aria-live="polite">
          {t(`difficulty.${level}.name`)}
          {level === 4 ? `, ${t('protection.recommended')}` : ''}
        </span>
      </div>
      <div role="radiogroup" aria-labelledby="difficulty-label" className="grid grid-cols-8 gap-1">
        {LEVELS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={level === n}
            onClick={() => onChange(n)}
            className={cn(
              'h-9 rounded-md border text-sm tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              level === n ? 'border-[#e4e4e7] bg-[#e4e4e7] font-semibold text-[#18181b]' : 'hover:bg-muted',
            )}
          >
            {formatNumber(n)}
          </button>
        ))}
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {(
          [
            [t('protection.laptop'), duration(lang, hashes / LAPTOP_HPS)],
            [t('protection.phone'), duration(lang, hashes / PHONE_HPS)],
            [t('protection.work'), t('protection.hashes', { n: formatNumber(hashes) })],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">{t(`difficulty.${level}.desc`)}</p>
    </div>
  )
}

function Panel({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border">
      <div className="border-b px-5 py-4">
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{desc}</p>
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

/** Protection settings: the global ones, or a site's own copy when the site owns the section. */
export function ProtectionPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { draft, setDraft } = useDraft()
  const { sectionPath, isOwn, site } = useScope()
  const path = sectionPath('protection')
  // A site that follows the global settings shows only the notice from the picker.
  const showFields = !site || isOwn('protection')
  const p = getAtPath<Protection>(draft, path)
  const [custom, setCustom] = useState(false)

  const edit = (fn: (p: Protection) => void) => setDraft((d) => fn(getAtPath<Protection>(d, path)))
  const set = <K extends keyof Protection>(key: K, value: Protection[K]) => setDraft((d) => setAtPath(d, `${path}.${key}`, value))

  const isPreset = PASS_PRESETS.includes(p.pass_hours)
  const length = custom || !isPreset ? 'custom' : String(p.pass_hours)
  const lengthLabel = (h: number) => (h % 168 === 0 ? unit(lang, h / 168, 'week') : unit(lang, h / 24, 'day'))

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.protection')}
        description={t('protection.desc')}
        actions={
          showFields ? (
            <div className="flex items-center gap-2.5">
              <Label htmlFor="protection-enabled">{t('protection.enabled')}</Label>
              <Switch id="protection-enabled" checked={p.enabled} onCheckedChange={(v) => set('enabled', v)} />
            </div>
          ) : null
        }
      />
      <SiteScopePicker section="protection" />

      {showFields ? (
        <>
          {!p.enabled ? <p className="rounded-lg border border-[#2e2410] bg-[#2e2410] px-4 py-3 text-[13px] text-[#fcd34d]">{t('protection.enabledDesc')}</p> : null}

          <Panel title={t('protection.check')} desc={t('protection.checkDesc')}>
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="space-y-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t('protection.challenge')}</p>
                  <Segmented<Challenge>
                    label={t('protection.challenge')}
                    value={p.challenge}
                    onChange={(v) => set('challenge', v)}
                    options={[
                      { value: 'pow', label: t('challenge.pow') },
                      { value: 'browser', label: t('challenge.browser') },
                      { value: 'pow+browser', label: t('challenge.both') },
                    ]}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t(p.challenge === 'pow' ? 'challenge.powDesc' : p.challenge === 'browser' ? 'challenge.browserDesc' : 'challenge.bothDesc')}
                  </p>
                </div>
                <Difficulty level={p.difficulty} onChange={(v) => set('difficulty', v)} />
              </div>
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t('protection.passHours')}</p>
                  <Segmented
                    label={t('protection.passHours')}
                    value={length}
                    onChange={(v) => {
                      setCustom(v === 'custom')
                      if (v !== 'custom') set('pass_hours', Number(v))
                    }}
                    options={[
                      ...PASS_PRESETS.map((h) => ({ value: String(h), label: lengthLabel(h) })),
                      { value: 'custom', label: t('protection.custom') },
                    ]}
                  />
                  {length === 'custom' ? (
                    <div className="max-w-48">
                      <NumberField
                        id="protection-pass-hours"
                        value={p.pass_hours}
                        onChange={(v) => set('pass_hours', v)}
                        min={1}
                        max={8760}
                        suffix={t('unit.hours')}
                      />
                    </div>
                  ) : null}
                  <p className="text-xs text-muted-foreground">{t('protection.passWarn')}</p>
                </div>
                <Field id="protection-challenge-minutes" label={t('protection.challengeMinutes')} help={t('protection.challengeMinutesHelp')} className="max-w-64">
                  <NumberField
                    id="protection-challenge-minutes"
                    value={p.challenge_minutes}
                    onChange={(v) => set('challenge_minutes', v)}
                    min={1}
                    max={120}
                    suffix={t('unit.minutes')}
                  />
                </Field>
              </div>
            </div>
          </Panel>

          <RequestPath p={p} edit={edit} />

          <Panel title={t('protection.passes')} desc={t('protection.passesShort')}>
            <div className="space-y-5">
              <div className="grid gap-5 md:grid-cols-2">
                {(
                  [
                    ['bind_ip', 'bindIp'],
                    ['bind_user_agent', 'bindUa'],
                  ] as const
                ).map(([key, k]) => (
                  <div key={key} className="flex items-start justify-between gap-4">
                    <div>
                      <Label htmlFor={`protection-${key}`}>{t(`protection.${k}`)}</Label>
                      <p className="mt-1 text-xs text-muted-foreground">{t(`protection.${k}Desc`)}</p>
                    </div>
                    <Switch id={`protection-${key}`} checked={p[key]} onCheckedChange={(v) => set(key, v)} />
                  </div>
                ))}
              </div>
              <div className="grid gap-5 border-t pt-5 md:grid-cols-3">
                {(
                  [
                    ['cookie_name', 'cookieName', ''],
                    ['cookie_domain', 'cookieDomain', 'example.com'],
                  ] as const
                ).map(([key, k, placeholder]) => (
                  <Field key={key} id={`protection-${key}`} label={t(`protection.${k}`)} help={t(`protection.${k}Help`)}>
                    <Input
                      id={`protection-${key}`}
                      className="font-mono"
                      placeholder={placeholder}
                      value={p[key]}
                      onChange={(e) => set(key, e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                ))}
                <Field id="protection-max-failures" label={t('protection.maxFailures')} help={t('protection.maxFailuresHelp')}>
                  <NumberField
                    id="protection-max-failures"
                    value={p.max_failures_per_minute}
                    onChange={(v) => set('max_failures_per_minute', v)}
                    min={0}
                    max={10000}
                    suffix={t('unit.perIp')}
                  />
                </Field>
              </div>
            </div>
          </Panel>
        </>
      ) : null}
    </div>
  )
}
