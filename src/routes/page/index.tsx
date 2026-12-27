// Checking-page designer (Configure → Checking page). Settings on the left in
// collapsible groups; a live preview of POST /api/preview on the right. Global settings or one
// site's own copy, chosen with the scope picker.

import './i18n'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'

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
import { PageHeader } from '@/components/page-header'
import { SiteScopePicker } from '@/components/site-scope-picker'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { useScope } from '@/lib/draft-context'

import { AdvancedTab } from './tab-advanced'
import { LanguagesTab } from './tab-languages'
import { LayoutTab } from './tab-layout'
import { LookTab } from './tab-look'
import { MascotTab } from './tab-mascot'
import { ProgressTab } from './tab-progress'
import { TextEditor } from './text-editor'
import { DesignerProvider } from './designer-context'
import { useDesigner } from './designer-store'
import { PreviewPane } from './preview-pane'

type TabId = 'texts' | 'look' | 'layout' | 'mascot' | 'progress' | 'languages' | 'advanced'

const TABS: { id: TabId; label: string }[] = [
  { id: 'texts', label: 'page.tabs.texts' },
  { id: 'look', label: 'page.tabs.look' },
  { id: 'layout', label: 'page.tab.layout' },
  { id: 'mascot', label: 'page.tabs.mascot' },
  { id: 'progress', label: 'page.tabs.progress' },
  { id: 'languages', label: 'page.tabs.languages' },
  { id: 'advanced', label: 'page.tabs.advanced' },
]

export function PageDesignerPage() {
  return (
    <DesignerProvider>
      <DesignerView />
    </DesignerProvider>
  )
}

function DesignerView() {
  const { t } = useTranslation()
  const { site, isOwn } = useScope()
  const { page, previewState, setPreviewState, editLang, setEditLang, previewSite, previewRevision, resetPage } = useDesigner()
  const [tab, setTab] = useState<TabId | ''>('texts')
  const [confirmReset, setConfirmReset] = useState(false)

  // A site that follows the global checking page shows only the scope notice (from the picker).
  const editable = !site || isOwn('page')

  /** What a closed group is set to, so it needn't be opened to check. */
  const summary = (id: TabId): string => {
    switch (id) {
      case 'texts':
        return page.title
      case 'look':
        return t(`page.summary.theme.${page.theme_mode}`)
      case 'layout':
        return page.layout === 'card'
          ? `${t(`page.summary.layout.${page.layout}`)}, ${t('unit.px', { n: page.card_width })}`
          : t(`page.summary.layout.${page.layout}`)
      case 'mascot':
        return t(page.mascot_show ? 'page.summary.shown' : 'page.summary.hidden')
      case 'progress':
        return t(`page.summary.progress.${page.progress}`)
      case 'languages': {
        const n = Object.keys(page.translations ?? {}).length
        return t('page.summary.translations', { count: n, n })
      }
      default:
        return t(page.custom_css.trim() ? 'page.summary.customCss' : 'page.summary.noCss')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.page')}
        description={t('page.descShort')}
        actions={
          editable ? (
            <Button variant="ghost" onClick={() => setConfirmReset(true)}>
              <RotateCcw aria-hidden />
              {t('page.reset')}
            </Button>
          ) : null
        }
      />

      <SiteScopePicker section="page" />

      {editable ? (
        <>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <Accordion
              type="single"
              collapsible
              value={tab}
              onValueChange={(v) => {
                setTab(v as TabId | '')
                // Texts always edits the main language; the preview follows the group.
                if (v === 'texts') setEditLang('')
              }}
              className="min-w-0 rounded-lg border px-4"
            >
              {TABS.map((item) => (
                <AccordionItem key={item.id} value={item.id}>
                  <AccordionTrigger>
                    <span className="min-w-0 flex-1">
                      <span className="block">{item.id === 'texts' ? t(`page.textsFor.${previewState}`) : t(item.label)}</span>
                      <span className="block truncate text-[13px] font-normal text-muted-foreground">{summary(item.id)}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    {item.id === 'texts' ? <TextEditor target="main" /> : null}
                    {item.id === 'look' ? <LookTab /> : null}
                    {item.id === 'layout' ? <LayoutTab /> : null}
                    {item.id === 'mascot' ? <MascotTab /> : null}
                    {item.id === 'progress' ? <ProgressTab /> : null}
                    {item.id === 'languages' ? <LanguagesTab /> : null}
                    {item.id === 'advanced' ? <AdvancedTab /> : null}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>

            <div className="min-w-0 lg:sticky lg:top-20">
              <PreviewPane
                page={page}
                state={previewState}
                onStateChange={setPreviewState}
                lang={editLang}
                onLangChange={setEditLang}
                site={previewSite}
                revision={previewRevision}
              />
            </div>
          </div>
        </>
      ) : null}

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('page.resetTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('page.resetDesc')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                resetPage()
                setConfirmReset(false)
              }}
            >
              {t('page.resetConfirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
