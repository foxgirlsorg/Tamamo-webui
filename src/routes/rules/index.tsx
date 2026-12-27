import './i18n'

import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Lock, Plus } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { Pill } from '@/components/pill'
import { ScopeSelect, SiteScopePicker } from '@/components/site-scope-picker'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { getAtPath, setAtPath } from '@/lib/config'
import { useDraft, useScope } from '@/lib/draft-context'
import { formatDateTime } from '@/lib/i18n'
import type { Protection, Rule } from '@/lib/types'
import { useStats } from '@/routes/overview/stats'

import { CrawlersTab } from './crawlers'
import { mkRule, newId, normalizeRule } from './helpers'
import { ACTION_TONE, RuleRow } from './rule-row'
import { RuleTester } from './rule-tester'
import { RulesFileEditor } from './rules-file'

type Mode = 'visual' | 'crawlers' | 'file'
const MODES: Mode[] = ['visual', 'crawlers', 'file']

/**
 * Rules screen: the ordered rule list with the tester beside it, the verified
 * crawler lists, and tamamo.yaml as text.
 */
export function RulesPage() {
  const { t } = useTranslation()
  const { draft, setDraft, defaults, dirty } = useDraft()
  const { scope, site, isOwn, sectionPath } = useScope()
  const [params, setParams] = useSearchParams()

  const asked = params.get('tab') as Mode | null
  const mode: Mode = asked && MODES.includes(asked) ? asked : 'visual'
  const setMode = (next: Mode) => setParams(next === 'visual' ? {} : { tab: next }, { replace: true })
  const [fileDirty, setFileDirty] = useState(false)
  /** A mode switch that needs confirmation first. */
  const [pendingMode, setPendingMode] = useState<{ to: Mode; fromFile: boolean } | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const dragFrom = useRef<number | null>(null)

  const lists = useQuery({ queryKey: ['crawlers'], queryFn: api.getCrawlers }).data?.lists ?? []
  const stats = useStats(site ? scope : '').data
  const counted = stats?.enabled ? new Map((stats.top_rules ?? []).map((r) => [r.name, r.count])) : null

  const listPath = sectionPath('rules')
  const rules = getAtPath<Rule[]>(draft, listPath) ?? []
  // A site that follows the global rules: only the picker's notice and the tester show.
  const followsGlobal = !!site && !isOwn('rules')
  const defaultAction = getAtPath<Protection>(draft, sectionPath('protection'))?.default_action ?? 'challenge'
  const untitled = t('rules.untitled')

  const requestMode = (next: Mode) => {
    if (next === mode) return
    if (next === 'file' && dirty) setPendingMode({ to: 'file', fromFile: false })
    else if (mode === 'file' && fileDirty) setPendingMode({ to: next, fromFile: true })
    else setMode(next)
  }

  const addRule = (rule: Rule, last: boolean) => {
    setDraft((d) => {
      const list = getAtPath<Rule[]>(d, listPath)
      if (last) list.push(rule)
      else list.unshift(rule)
    })
    setOpenId(rule.id)
    toast.info(t('rules.added', { name: rule.name }), { description: last ? t('rules.addedBottom') : t('rules.addedTop') })
    requestAnimationFrame(() => {
      document.querySelector(`[data-rule-id="${rule.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }

  const moveRule = (from: number, to: number) => {
    setDraft((d) => {
      const list = getAtPath<Rule[]>(d, listPath)
      const [moved] = list.splice(from, 1)
      list.splice(to, 0, moved)
    })
  }

  const duplicateRule = (rule: Rule, index: number) => {
    const copy: Rule = {
      ...structuredClone(normalizeRule(rule)),
      id: newId(),
      name: t('rules.copyName', { name: rule.name || untitled }),
    }
    setDraft((d) => {
      getAtPath<Rule[]>(d, listPath).splice(index + 1, 0, copy)
    })
    setOpenId(copy.id)
  }

  const deleteRule = (id: string) => {
    setDraft((d) => {
      const list = getAtPath<Rule[]>(d, listPath)
      const idx = list.findIndex((r) => r.id === id)
      if (idx >= 0) list.splice(idx, 1)
    })
  }

  const restoreDefaults = () => {
    setDraft((d) => {
      setAtPath(d, listPath, defaults.rules.map((r) => normalizeRule(structuredClone(r))))
    })
  }

  const showList = mode === 'visual' && !followsGlobal
  const pendingIsDraft = pendingMode !== null && !pendingMode.fromFile

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.rules')}
        description={t(mode === 'file' ? 'rulesFile.pageDesc' : mode === 'crawlers' ? 'crawlers.pageDesc' : 'rules.desc')}
        className="items-end"
        actions={
          showList ? (
            <>
              <Button variant="ghost" onClick={() => setRestoreOpen(true)}>
                {t('rules.restore')}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button>
                    <Plus aria-hidden />
                    {t('rules.add')}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-80">
                  <DropdownMenuItem onSelect={() => addRule(mkRule(t('rules.newRule'), 'challenge'), true)}>
                    <span className="font-medium">{t('rules.blank')}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>{t('rules.presets')}</DropdownMenuLabel>
                  {defaults.presets.map((p) => (
                    <DropdownMenuItem
                      key={p.key}
                      className="flex-col items-start gap-0.5"
                      onSelect={() => addRule({ ...normalizeRule(structuredClone(p.rule)), id: newId() }, p.position === 'bottom')}
                    >
                      <span className="font-medium">{p.label}</span>
                      <span className="text-xs whitespace-normal text-muted-foreground">{p.description}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : null
        }
      />

      <Tabs value={mode} onValueChange={(v) => requestMode(v as Mode)} className="border-b">
        <TabsList variant="line" aria-label={t('rules.mode.label')}>
          <TabsTrigger value="visual">{t('nav.rules')}</TabsTrigger>
          <TabsTrigger value="crawlers">{t('rules.mode.crawlers')}</TabsTrigger>
          <TabsTrigger value="file">tamamo.yaml</TabsTrigger>
        </TabsList>
      </Tabs>

      {mode === 'file' ? (
        <RulesFileEditor onDirtyChange={setFileDirty} />
      ) : mode === 'crawlers' ? (
        <>
          <ScopeSelect section="rules" note={t('crawlers.shared')} />
          <CrawlersTab />
        </>
      ) : (
        <div className="space-y-6">
          <SiteScopePicker section="rules" />

          <div className="flex flex-wrap items-start gap-5">
            {showList ? (
              <section className="min-w-0 flex-[999_1_34rem] rounded-lg border">
                <div className="flex justify-between gap-3 border-b px-4 py-3 text-[13px] text-muted-foreground">
                  <span>{t('rules.firstWins')}</span>
                  {counted && stats ? <span className="hidden md:block">{t('rules.matchesSince', { date: formatDateTime(stats.since) })}</span> : null}
                </div>
                <ol aria-label={t('rules.listLabel')}>
                  {rules.map((rule, i) => (
                    <RuleRow
                      key={rule.id}
                      rule={rule}
                      index={i}
                      total={rules.length}
                      listPath={listPath}
                      lists={lists}
                      matches={counted ? (counted.get(rule.name) ?? counted.get(rule.id) ?? 0) : null}
                      open={openId === rule.id}
                      onOpenChange={(open) => setOpenId(open ? rule.id : null)}
                      onMove={(to) => moveRule(i, to)}
                      onDuplicate={() => duplicateRule(rule, i)}
                      onDelete={() => setPendingDelete({ id: rule.id, name: rule.name || untitled })}
                      drag={{
                        start: () => (dragFrom.current = i),
                        drop: () => {
                          if (dragFrom.current !== null && dragFrom.current !== i) moveRule(dragFrom.current, i)
                          dragFrom.current = null
                        },
                      }}
                    />
                  ))}
                </ol>
                {/* What happens when no rule matched: fixed last, set on Protection. */}
                <div className="flex flex-wrap items-center gap-3 bg-muted/40 px-4 py-3">
                  <Lock aria-hidden className="size-4 text-muted-foreground" />
                  <span className="min-w-0 grow sm:pl-8">
                    <span className="block font-medium">{t('rules.defaultRow')}</span>
                    <span className="block text-[13px] text-muted-foreground">{t('rules.defaultRowDesc')}</span>
                  </span>
                  <Pill tone={ACTION_TONE[defaultAction]}>{t(`action.${defaultAction}`)}</Pill>
                  <Link to="/protection" className="text-[13px] text-[#f0a0a0] underline underline-offset-2">
                    {t('rules.defaultChange')}
                  </Link>
                </div>
              </section>
            ) : null}

            <div className="min-w-0 flex-[1_1_18rem] lg:sticky lg:top-20">
              <RuleTester />
            </div>
          </div>
        </div>
      )}

      {/* Switching the editor mode with unsaved changes. */}
      <AlertDialog open={pendingMode !== null} onOpenChange={(open) => !open && setPendingMode(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingIsDraft ? t('rulesFile.dirtyTitle') : t('rulesFile.leaveTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{pendingIsDraft ? t('rulesFile.dirtyDesc') : t('rulesFile.leaveDesc')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingMode) setMode(pendingMode.to)
                setPendingMode(null)
              }}
            >
              {pendingIsDraft ? t('rulesFile.switchAnyway') : t('rulesFile.leave')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('rules.deleteTitle', { name: pendingDelete?.name ?? '' })}</AlertDialogTitle>
            <AlertDialogDescription>{t('rules.deleteDesc')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingDelete) deleteRule(pendingDelete.id)
                setPendingDelete(null)
              }}
            >
              {t('rules.deleteConfirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={restoreOpen} onOpenChange={setRestoreOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('rules.restoreTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('rules.restoreConfirmDesc')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                restoreDefaults()
                setRestoreOpen(false)
              }}
            >
              {t('rules.restoreConfirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
