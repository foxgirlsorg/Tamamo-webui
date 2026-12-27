import { useId, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { Field, LockedBadge } from '@/components/fields'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  customiseSection,
  GLOBAL_SCOPE,
  OWN_FLAG,
  resetSectionToGlobal,
  siteDisplayName,
  type ScopedSection,
} from '@/lib/config'
import { useDraft } from '@/lib/draft-context'
import type { Site } from '@/lib/types'

import { HostTags } from './host-tags'
import { NginxDialog } from './nginx-dialog'
import { Rich } from './rich'

const SECTIONS: ScopedSection[] = ['protection', 'rules', 'page']

function Panel({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <section className="divide-y rounded-lg border">
      <div className="flex items-center justify-between gap-3 px-5 py-3.5">
        <h2 className="truncate text-sm font-semibold">{title}</h2>
        {onClose ? (
          <Button variant="ghost" size="icon-sm" aria-label={t('common.close')} onClick={onClose}>
            <X aria-hidden />
          </Button>
        ) : null}
      </div>
      {children}
    </section>
  )
}

const link = 'text-[#f0a0a0] underline underline-offset-2'

/** The default site: every host name no other site claims. Always on the global settings. */
export function DefaultSitePanel() {
  const { t } = useTranslation()
  const { effective, locked, setScope } = useDraft()
  const [nginxOpen, setNginxOpen] = useState(false)

  return (
    <Panel title={t('common.defaultSite')}>
      <div className="space-y-4 px-5 py-4">
        <p className="text-[13px] text-muted-foreground">{t('sites.defaultDesc')}</p>
        <div className="space-y-1">
          <p className="text-sm font-medium">{t('sites.sendsTo')}</p>
          <p className="flex flex-wrap items-center gap-2">
            <code className="font-mono text-xs">{effective.server.target || t('common.notSet')}</code>
            {locked['server.target'] ? <LockedBadge env={locked['server.target']} /> : null}
            <Link to="/server" className={link}>
              {t('common.change')}
            </Link>
          </p>
        </div>
        <ul className="space-y-1">
          {SECTIONS.map((section) => (
            <li key={section}>
              <Link to={`/${section}`} onClick={() => setScope(GLOBAL_SCOPE)} className={link}>
                {t(`nav.${section}`)}
              </Link>
            </li>
          ))}
        </ul>
        <Button variant="outline" className="w-full" onClick={() => setNginxOpen(true)}>
          {t('sites.nginx')}
        </Button>
      </div>
      <NginxDialog site={null} open={nginxOpen} onOpenChange={setNginxOpen} />
    </Panel>
  )
}

interface SitePanelProps {
  /** Position in draft.sites. Edits address the site by position. */
  index: number
  site: Site
  /** Focus and select the name field (set for a site that was just added). */
  autoFocusName: boolean
  nameError?: string
  hostsError?: string
  onClose: () => void
}

/** The selected site: name, host names, upstream, which settings are its own, and delete. */
export function SitePanel({ index, site, autoFocusName, nameError, hostsError, onClose }: SitePanelProps) {
  const { t } = useTranslation()
  const { draft, scope, setDraft, setScope } = useDraft()
  const baseId = useId()
  const [nginxOpen, setNginxOpen] = useState(false)
  const [typed, setTyped] = useState('')
  // The section whose "use global" confirmation is open.
  const [offSection, setOffSection] = useState<ScopedSection | null>(null)

  const name = siteDisplayName(site, t('sites.unnamed'))
  const id = (key: string) => `${baseId}-${key}`

  const update = (edit: (s: Site) => void) =>
    setDraft((d) => {
      const s = d.sites[index]
      if (s) edit(s)
    })

  const setOwn = (section: ScopedSection, own: boolean) => {
    if (!own) return setOffSection(section)
    // Starts from a copy of the current global settings.
    setDraft((d) => {
      const s = d.sites[index]
      if (s) customiseSection(d, s, section)
    })
  }

  const remove = () => {
    setDraft((d) => {
      d.sites.splice(index, 1)
    })
    if (scope === site.id) setScope(GLOBAL_SCOPE)
    toast.info(t('sites.deleted', { name }), { description: t('common.saveToApply') })
  }

  return (
    <Panel title={name} onClose={onClose}>
      <div className="space-y-4 px-5 py-4">
        <Field id={id('name')} label={t('sites.name')} error={nameError}>
          <Input
            id={id('name')}
            value={site.name}
            autoFocus={autoFocusName}
            onFocus={(e) => {
              if (autoFocusName) e.currentTarget.select()
            }}
            onChange={(e) => {
              const v = e.target.value
              update((s) => void (s.name = v))
            }}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!!nameError || undefined}
          />
        </Field>
        <Field id={id('hosts')} label={t('sites.hosts')} help={<Rich text={t('sites.hostsWildcard')} />} error={hostsError}>
          <HostTags
            id={id('hosts')}
            value={site.hosts}
            onChange={(hosts) => update((s) => void (s.hosts = hosts))}
            placeholder={t('sites.hostPlaceholder')}
            removeLabel={(host) => t('sites.removeHost', { host })}
            invalid={!!hostsError}
          />
        </Field>
        <Field id={id('target')} label={t('sites.sendsTo')} help={t('sites.emptyUpstream')}>
          <Input
            id={id('target')}
            className="font-mono"
            value={site.target}
            placeholder={draft.server.target || 'http://localhost:3000'}
            onChange={(e) => {
              const v = e.target.value
              update((s) => void (s.target = v))
            }}
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
      </div>

      <div className="space-y-3 px-5 py-4">
        <p className="text-sm font-semibold">{t('sites.ownTitle')}</p>
        {SECTIONS.map((section) => {
          const own = !!site[OWN_FLAG[section]]
          return (
            <div key={section} className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <Label htmlFor={id(section)}>{t(`nav.${section}`)}</Label>
                <p className="text-[13px] text-muted-foreground">
                  {own ? (
                    <Link to={`/${section}`} onClick={() => setScope(site.id)} className={link}>
                      {t(`sites.editOwn.${section}`, { name })}
                    </Link>
                  ) : (
                    t('sites.follows')
                  )}
                </p>
              </div>
              <Switch id={id(section)} checked={own} onCheckedChange={(v) => setOwn(section, v)} />
            </div>
          )
        })}
        <Button variant="outline" className="w-full" onClick={() => setNginxOpen(true)}>
          {t('sites.nginx')}
        </Button>
      </div>

      <form
        className="space-y-3 px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (typed === name) remove()
        }}
      >
        <p className="text-sm font-semibold">{t('sites.deleteHead')}</p>
        <Label htmlFor={id('delete')} className="text-[13px] font-normal text-muted-foreground">
          {t('common.typeToConfirm', { word: name })}
        </Label>
        <div className="flex gap-2">
          <Input id={id('delete')} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
          <Button type="submit" variant="destructive" disabled={typed !== name}>
            {t('sites.deleteConfirm')}
          </Button>
        </div>
      </form>

      <NginxDialog site={site} open={nginxOpen} onOpenChange={setNginxOpen} />

      <AlertDialog open={offSection !== null} onOpenChange={(v) => !v && setOffSection(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{offSection ? t(`sites.useGlobalTitle.${offSection}`) : ''}</AlertDialogTitle>
            <AlertDialogDescription>{offSection ? t(`sites.useGlobalDesc.${offSection}`) : ''}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                const section = offSection
                if (section) update((s) => resetSectionToGlobal(s, section))
                setOffSection(null)
              }}
            >
              {t('scope.useGlobal')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  )
}
