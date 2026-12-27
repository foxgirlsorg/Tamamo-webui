import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ListTextarea } from '@/components/list-textarea'
import { Segmented } from '@/components/segmented'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { DNS_BOTS, canVerify, ruleAgents } from '@/lib/crawlers'
import { useDraft } from '@/lib/draft-context'
import { formatNumber, formatRelativeTime } from '@/lib/i18n'
import type { Config, CrawlerList, ListEdit, Rule } from '@/lib/types'
import { cn } from '@/lib/utils'

const CRAWLERS_KEY = ['crawlers'] as const
/** Crawlers whose owners publish no list: reverse DNS is the only way. */
const DNS_ONLY: { bot: string; owner: string }[] = [
  { bot: 'Yandex', owner: 'Yandex' },
  { bot: 'Baiduspider', owner: 'Baidu' },
  { bot: 'PetalBot', owner: 'PetalSearch' },
  { bot: 'MojeekBot', owner: 'Mojeek' },
  { bot: 'AdIdxBot', owner: 'Microsoft Ads' },
]

/** An address or CIDR range that is not absurdly wide. The server has the last word. */
function looksLikeRange(s: string): boolean {
  const [addr, bits, extra] = s.split('/')
  if (extra !== undefined) return false
  const v4 = /^(\d{1,3}\.){3}\d{1,3}$/.test(addr) && addr.split('.').every((n) => Number(n) <= 255)
  if (!v4 && !(addr.includes(':') && /^[0-9a-f:.]+$/i.test(addr))) return false
  if (bits === undefined) return true
  const n = Number(bits)
  return /^\d+$/.test(bits) && n >= (v4 ? 8 : 16) && n <= (v4 ? 32 : 128)
}

/** The saved lists with the draft's edits laid over them, plus lists added since. */
function mergeLists(saved: CrawlerList[], edits: ListEdit[]): CrawlerList[] {
  const byId = new Map(edits.map((e) => [e.id, e]))
  const overlay = (base: CrawlerList, e: ListEdit | undefined): CrawlerList => ({
    ...base,
    name: base.preset ? base.name : (e?.name ?? base.name),
    agents: base.preset ? base.agents : (e?.agents ?? base.agents),
    url: e?.url || (base.preset ? base.url : ''),
    disabled: !!e?.disabled,
    add: e?.add ?? [],
    remove: e?.remove ?? [],
  })
  const out = saved.filter((l) => l.preset || byId.has(l.id)).map((l) => overlay(l, byId.get(l.id)))
  for (const e of edits) {
    if (saved.some((l) => l.id === e.id)) continue
    const blank = { id: e.id, provider: '', name: '', agents: [], url: '', preset: false, disabled: false, add: [], remove: [], ranges: [], fetched_at: null, error: '', error_at: null }
    out.push(overlay(blank, e))
  }
  return out
}

const rangeCount = (l: CrawlerList) => l.ranges.length + l.add.length - l.remove.length
const shortURL = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '')

/** Every rule list in the config: the global one and each site's own. */
const ruleLists = (c: Config): Rule[][] => [c.rules, ...c.sites.filter((s) => s.own_rules).map((s) => s.rules)]

function Section({ title, desc, action, children, className }: { title: string; desc: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-lg border', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{desc}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Choice({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-semibold">{title}</p>
        <p className="text-[13px] text-muted-foreground">{desc}</p>
      </div>
      {children}
    </div>
  )
}

const head = 'px-4 text-xs font-normal text-muted-foreground'

/** Verified crawlers: the switches, the published lists, reverse DNS and your own lists. */
export function CrawlersTab() {
  const { t } = useTranslation()
  const { draft, setDraft } = useDraft()
  const queryClient = useQueryClient()
  /** Owner whose lists are open in the dialog. */
  const [editing, setEditing] = useState<string | null>(null)
  const query = useQuery({ queryKey: CRAWLERS_KEY, queryFn: api.getCrawlers })
  const refresh = useMutation({
    mutationFn: api.refreshCrawlers,
    onSuccess: (res) => queryClient.setQueryData(CRAWLERS_KEY, res),
    onError: (e) => toast.error(e instanceof Error ? e.message : String(e)),
  })

  const lists = mergeLists(query.data?.lists ?? [], draft.crawlers.lists)
  const presets = lists.filter((l) => l.preset)
  const own = lists.filter((l) => !l.preset)
  const owners = [...new Set(presets.map((l) => l.provider))]
  const dnsOff = draft.crawlers.dns_off

  /** Changes a list's edit, creating it for a preset that had none. */
  const edit = (id: string, change: (e: ListEdit) => void) =>
    setDraft((d) => {
      let e = d.crawlers.lists.find((x) => x.id === id)
      if (!e) d.crawlers.lists.push((e = { id }))
      change(e)
    })

  // The master switch turns verification on in every allow rule that names crawlers.
  const allowRules = ruleLists(draft).flat().filter((r) => r.action === 'allow' && r.match.user_agents.length)
  const verifying = allowRules.length > 0 && allowRules.every((r) => r.verify)
  const setAll = (on: boolean) =>
    setDraft((d) => {
      for (const list of ruleLists(d)) for (const r of list) if (r.action === 'allow' && r.match.user_agents.length) r.verify = on
    })

  // Names in the enabled global allow rules, by what can be done about them.
  const named = draft.rules
    .filter((r) => r.enabled && r.action === 'allow')
    .flatMap((r) => ruleAgents(r).map((a) => ({ can: canVerify(a, lists, dnsOff), on: r.verify })))
  const verified = named.filter((n) => n.can && n.on).length
  const could = named.filter((n) => n.can && !n.on).length
  const never = named.length - verified - could
  const legend: [string, number, string][] = [
    [t('crawlers.stat.verified'), verified, 'bg-primary'],
    [t('crawlers.stat.could'), could, 'bg-[#a1a1aa]'],
    [t('crawlers.stat.never'), never, 'bg-[#3f3f46]'],
  ]

  const status = (group: CrawlerList[]) => {
    const on = group.filter((l) => !l.disabled)
    if (!on.length) return <span className="text-muted-foreground">{t('crawlers.status.off')}</span>
    const fetched = on.map((l) => l.fetched_at).filter((x): x is string => !!x).sort()[0]
    const failed = on.some((l) => l.error)
    if (failed)
      return (
        <span className="space-y-1.5 text-[#fcd34d]">
          <span className="block" title={on.find((l) => l.error)?.error}>
            {fetched ? t('crawlers.status.stale', { when: formatRelativeTime(fetched) }) : t('crawlers.status.never')}
          </span>
          <Button variant="outline" size="sm" className="text-foreground" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
            {t('common.tryAgain')}
          </Button>
        </span>
      )
    if (!fetched) return <span className="text-[#fcd34d]">{t('crawlers.status.never')}</span>
    return <span>{t('crawlers.status.fresh', { when: formatRelativeTime(fetched) })}</span>
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-stretch gap-5">
        <section className="min-w-0 flex-[3_1_30rem] divide-y rounded-lg border">
          <Choice title={t('crawlers.master')} desc={t('crawlers.masterDesc')}>
            <Switch checked={verifying} disabled={!allowRules.length} aria-label={t('crawlers.master')} onCheckedChange={setAll} />
          </Choice>
          <Choice title={t('crawlers.fake')} desc={t('crawlers.fakeDesc')}>
            <Segmented
              label={t('crawlers.fake')}
              value={draft.crawlers.action}
              onChange={(v) => setDraft((d) => void (d.crawlers.action = v))}
              options={[
                { value: 'block', label: t('crawlers.blocked') },
                { value: 'challenge', label: t('crawlers.checked') },
              ]}
            />
          </Choice>
          <Choice title={t('crawlers.unlisted')} desc={t('crawlers.unlistedDesc')}>
            <Segmented
              label={t('crawlers.unlisted')}
              value={draft.crawlers.unlisted}
              onChange={(v) => setDraft((d) => void (d.crawlers.unlisted = v))}
              options={[
                { value: 'allow', label: t('crawlers.staysAllowed') },
                { value: 'challenge', label: t('crawlers.isChecked') },
              ]}
            />
          </Choice>
        </section>
        <section className="min-w-0 flex-[2_1_18rem] space-y-3 rounded-lg border p-4">
          <div>
            <p className="text-[13px] text-muted-foreground">{t('crawlers.stat.title')}</p>
            <p className="text-muted-foreground">
              <span className="text-3xl font-semibold text-foreground tabular-nums">{formatNumber(verified)}</span>{' '}
              {t('crawlers.stat.of', { total: formatNumber(named.length) })}
            </p>
          </div>
          <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
            {legend.map(([label, n, color]) => (n ? <span key={label} className={color} style={{ flexGrow: n }} /> : null))}
          </div>
          <ul className="space-y-0.5 text-[13px]">
            {legend.map(([label, n, color]) => (
              <li key={label} className="flex items-center gap-2">
                <span aria-hidden className={cn('size-2 rounded-[2px]', color)} />
                <span className="grow">{label}</span>
                <span className="tabular-nums">{formatNumber(n)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Section
        title={t('crawlers.lists')}
        desc={t('crawlers.listsDesc')}
        action={
          <Button variant="outline" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
            <RefreshCw aria-hidden className={refresh.isPending ? 'animate-spin' : undefined} />
            {t('crawlers.refresh')}
          </Button>
        }
      >
        {query.isError ? <p className="px-4 pb-3 text-sm text-destructive">{query.error.message}</p> : null}
        <Table className="border-t">
          <TableHeader>
            <TableRow>
              <TableHead className={head}>{t('crawlers.col.owner')}</TableHead>
              <TableHead className={cn(head, 'hidden md:table-cell')}>{t('crawlers.col.crawlers')}</TableHead>
              <TableHead className={cn(head, 'hidden xl:table-cell')}>{t('crawlers.col.list')}</TableHead>
              <TableHead className={cn(head, 'text-right')}>{t('crawlers.col.ranges')}</TableHead>
              <TableHead className={cn(head, 'hidden sm:table-cell')}>{t('crawlers.col.status')}</TableHead>
              <TableHead className={cn(head, 'text-right')}>{t('crawlers.col.verify')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {owners.map((owner) => {
              const group = presets.filter((l) => l.provider === owner)
              const on = group.filter((l) => !l.disabled)
              const n = on.reduce((sum, l) => sum + rangeCount(l), 0)
              return (
                <TableRow key={owner} className="align-top">
                  <TableCell className="px-4 py-3 font-semibold">{owner}</TableCell>
                  <TableCell className="hidden px-4 py-3 whitespace-normal md:table-cell">{group.map((l) => l.name).join(', ')}</TableCell>
                  <TableCell className="hidden px-4 py-3 font-mono text-xs xl:table-cell">
                    {group.map((l) => (
                      <span key={l.id} className="block max-w-72 truncate" title={l.url}>
                        {shortURL(l.url)}
                      </span>
                    ))}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right tabular-nums">{on.length && n ? formatNumber(n) : '–'}</TableCell>
                  <TableCell className="hidden px-4 py-3 text-[13px] whitespace-normal sm:table-cell">{status(group)}</TableCell>
                  <TableCell className="px-4 py-3">
                    <span className="flex items-center justify-end gap-3">
                      <Button variant="outline" size="sm" onClick={() => setEditing(owner)}>
                        {t('crawlers.edit')}
                      </Button>
                      <Switch
                        checked={on.length > 0}
                        aria-label={t('crawlers.enabled', { name: owner })}
                        onCheckedChange={(v) => group.forEach((l) => edit(l.id, (e) => void (e.disabled = !v)))}
                      />
                    </span>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        <p className="border-t px-4 py-3 text-[13px] text-muted-foreground">{t('crawlers.offline')}</p>
      </Section>

      <div className="flex flex-wrap items-start gap-5">
        <Section className="min-w-0 flex-[3_1_30rem]" title={t('crawlers.dns')} desc={t('crawlers.dnsDesc')}>
          <Table className="border-t">
            <TableHeader>
              <TableRow>
                <TableHead className={head}>{t('crawlers.col.owner')}</TableHead>
                <TableHead className={head}>{t('crawlers.col.crawlers')}</TableHead>
                <TableHead className={cn(head, 'hidden sm:table-cell')}>{t('crawlers.col.resolves')}</TableHead>
                <TableHead className={cn(head, 'text-right')}>{t('crawlers.col.verify')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {DNS_ONLY.map(({ bot, owner }) => (
                <TableRow key={bot}>
                  <TableCell className="px-4 py-3 font-semibold">{owner}</TableCell>
                  <TableCell className="px-4 py-3">{bot === 'Yandex' ? 'YandexBot' : bot}</TableCell>
                  <TableCell className="hidden px-4 py-3 font-mono text-xs whitespace-normal sm:table-cell">
                    {DNS_BOTS.find((b) => b.name === bot)?.domains}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <Switch
                      checked={!dnsOff.includes(bot)}
                      aria-label={t('crawlers.enabled', { name: owner })}
                      onCheckedChange={(v) =>
                        setDraft((d) => {
                          d.crawlers.dns_off = d.crawlers.dns_off.filter((x) => x !== bot)
                          if (!v) d.crawlers.dns_off.push(bot)
                        })
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {/* The older check that runs before every rule. Offered only while it is on. */}
          {draft.protection.verified_bots.enabled ? (
            <Choice title={t('crawlers.early')} desc={t('crawlers.earlyDesc')}>
              <Switch checked aria-label={t('crawlers.early')} onCheckedChange={(v) => setDraft((d) => void (d.protection.verified_bots.enabled = v))} />
            </Choice>
          ) : null}
        </Section>

        <Section className="min-w-0 flex-[2_1_20rem]" title={t('crawlers.ownTitle')} desc={t('crawlers.ownDesc')}>
          {own.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-3 border-t px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{l.name}</p>
                <p className="truncate text-[13px] text-muted-foreground">
                  “{l.agents.join(', ')}”, {t('crawlers.ranges', { count: rangeCount(l), n: formatNumber(rangeCount(l)) })}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setEditing(l.id)}>
                {t('crawlers.edit')}
              </Button>
            </div>
          ))}
          <AddList onAdd={(list) => setDraft((d) => void d.crawlers.lists.push(list))} />
        </Section>
      </div>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-xl">
          {editing !== null ? (
            <ListDialog
              key={editing}
              title={own.find((l) => l.id === editing)?.name ?? editing}
              lists={lists.filter((l) => (l.preset ? l.provider === editing : l.id === editing))}
              edit={edit}
              onRemove={(id) => {
                setDraft((d) => {
                  d.crawlers.lists = d.crawlers.lists.filter((x) => x.id !== id)
                })
                setEditing(null)
              }}
              onClose={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** The inline form for a list of your own. */
function AddList({ onAdd }: { onAdd: (list: ListEdit) => void }) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [agent, setAgent] = useState('')
  const [from, setFrom] = useState<'url' | 'paste'>('url')
  const [url, setUrl] = useState('')
  const [ranges, setRanges] = useState<string[]>([])
  const bad = ranges.filter((r) => !looksLikeRange(r))
  const ready = name.trim() && agent.trim() && (from === 'url' ? /^https?:\/\/\S+$/.test(url.trim()) : ranges.length && !bad.length)

  const add = () => {
    onAdd({
      id: `own-${Date.now().toString(36)}`,
      name: name.trim(),
      agents: [agent.trim().toLowerCase()],
      ...(from === 'url' ? { url: url.trim() } : { add: ranges }),
    })
    setName('')
    setAgent('')
    setUrl('')
    setRanges([])
  }

  return (
    <div className="space-y-3 border-t p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="own-name">{t('crawlers.name')}</Label>
          <Input id="own-name" value={name} placeholder={t('crawlers.namePlaceholder')} onChange={(e) => setName(e.currentTarget.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="own-agent">{t('crawlers.agents')}</Label>
          <Input id="own-agent" className="font-mono" value={agent} placeholder="partnerbot" onChange={(e) => setAgent(e.currentTarget.value)} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">{t('crawlers.col.ranges')}</span>
        <Segmented
          label={t('crawlers.col.ranges')}
          value={from}
          onChange={setFrom}
          options={[
            { value: 'url', label: t('crawlers.fromUrl') },
            { value: 'paste', label: t('crawlers.paste') },
          ]}
        />
      </div>
      {from === 'url' ? (
        <Input aria-label={t('crawlers.url')} className="font-mono" value={url} placeholder="https://partner.example/bot-ranges.json" onChange={(e) => setUrl(e.currentTarget.value)} />
      ) : (
        <ListTextarea id="own-ranges" label="" help={t('crawlers.rangeHelp')} placeholder="203.0.113.0/24" list={ranges} onChange={setRanges} />
      )}
      {bad.length ? (
        <p role="alert" className="text-sm text-destructive">
          {t('crawlers.badRange', { list: bad.join(', ') })}
        </p>
      ) : null}
      <Button variant="outline" onClick={add} disabled={!ready}>
        <Plus aria-hidden />
        {t('crawlers.addList')}
      </Button>
    </div>
  )
}

/** Edits one owner's lists, or one of your own. */
function ListDialog({
  title,
  lists,
  edit,
  onRemove,
  onClose,
}: {
  title: string
  lists: CrawlerList[]
  edit: (id: string, change: (e: ListEdit) => void) => void
  onRemove: (id: string) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState(lists[0]?.id ?? '')
  const list = lists.find((l) => l.id === picked) ?? lists[0]
  if (!list) return null
  const bad = list.add.filter((r) => !looksLikeRange(r))
  const edited = list.add.length > 0 || list.remove.length > 0

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{t('crawlers.editorDesc')}</DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        {lists.length > 1 ? (
          <Segmented label={title} value={list.id} onChange={setPicked} options={lists.map((l) => ({ value: l.id, label: l.name }))} />
        ) : null}
        {!list.preset ? (
          <>
            <div className="grid gap-2">
              <Label htmlFor="list-name">{t('crawlers.name')}</Label>
              <Input id="list-name" value={list.name} onChange={(e) => { const v = e.currentTarget.value; edit(list.id, (x) => void (x.name = v)) }} />
            </div>
            <ListTextarea id="list-agents" label={t('crawlers.agents')} help={t('crawlers.agentsHelp')} rows={2} list={list.agents} onChange={(v) => edit(list.id, (x) => void (x.agents = v))} />
          </>
        ) : null}
        <div className="grid gap-2">
          <Label htmlFor="list-url">{t('crawlers.url')}</Label>
          <Input
            id="list-url"
            className="font-mono"
            value={list.url}
            spellCheck={false}
            placeholder="https://…"
            onChange={(e) => { const v = e.currentTarget.value; edit(list.id, (x) => void (x.url = v)) }}
          />
          <p className="text-xs text-muted-foreground">{t(list.preset ? 'crawlers.urlPresetHelp' : 'crawlers.urlHelp')}</p>
        </div>
        <ListTextarea key={list.id} id="list-add" label={t('crawlers.add')} help={t('crawlers.rangeHelp')} placeholder="198.51.100.0/24" rows={2} list={list.add} onChange={(v) => edit(list.id, (x) => void (x.add = v))} />
        {bad.length ? (
          <p role="alert" className="text-sm text-destructive">
            {t('crawlers.badRange', { list: bad.join(', ') })}
          </p>
        ) : null}
        {list.ranges.length ? (
          <div className="space-y-2">
            <p className="text-[13px] text-muted-foreground">{t('crawlers.published')}</p>
            <ul className="max-h-56 divide-y overflow-auto rounded-md border">
              {list.ranges.map((r) => (
                <li key={r} className="flex items-center justify-between gap-3 px-3 py-1.5 font-mono text-xs">
                  <span className={list.remove.includes(r) ? 'text-muted-foreground line-through' : undefined}>{r}</span>
                  <Switch
                    checked={!list.remove.includes(r)}
                    aria-label={t('crawlers.useRange', { range: r })}
                    onCheckedChange={(on) =>
                      edit(list.id, (x) => {
                        x.remove = (x.remove ?? []).filter((y) => y !== r)
                        if (!on) x.remove.push(r)
                      })
                    }
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {list.error ? <p className="text-sm text-[#fcd34d]">{list.error}</p> : null}
      </div>
      <DialogFooter>
        {!list.preset ? (
          <Button variant="ghost" className="sm:mr-auto" onClick={() => onRemove(list.id)}>
            <Trash2 aria-hidden />
            {t('crawlers.deleteList')}
          </Button>
        ) : (
          <Button variant="ghost" className="sm:mr-auto" disabled={!edited} onClick={() => edit(list.id, (x) => { x.add = []; x.remove = [] })}>
            {t('crawlers.reset')}
          </Button>
        )}
        <Button onClick={onClose}>{t('crawlers.done')}</Button>
      </DialogFooter>
    </>
  )
}
