import { useEffect, useState } from 'react'
import { Menu } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useLocation } from 'react-router'

import { AppSidebar } from '@/components/app-sidebar'
import { Mascot } from '@/components/mascot'
import { UserAvatar } from '@/components/user-avatar'
import { UnsavedBar } from '@/components/unsaved-bar'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { SidebarInset, SidebarProvider, SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import { useIsMobile } from '@/hooks/use-mobile'
import { TopBarContext } from '@/lib/top-bar'
import { api } from '@/lib/api'
import { AUTH_STATE_KEY, CONFIG_QUERY_KEY, setSignInNotice } from '@/lib/auth'
import { useDraft } from '@/lib/draft-context'
import { runningPages, useModulesInfo } from '@/lib/modules'
import { HOME_PATH, NAV_ITEMS } from '@/lib/navigation'
import type { AppState } from '@/lib/types'
import { queryClient } from '@/lib/query-client'

function MenuButton() {
  const { t } = useTranslation()
  const { toggleSidebar } = useSidebar()
  return (
    <Button variant="ghost" size="icon" aria-label={t('shell.menu')} onClick={toggleSidebar}>
      <Menu aria-hidden />
    </Button>
  )
}

interface AppLayoutProps {
  state: AppState
}

/**
 * Shell of the signed-in app: sidebar, top bar with breadcrumb, the screen
 * (Outlet) and the sticky unsaved-changes bar. Rendered inside DraftProvider.
 */
export function AppLayout({ state }: AppLayoutProps) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { dirty } = useDraft()
  const isMobile = useIsMobile()
  const [left, setLeft] = useState<HTMLElement | null>(null)
  const [right, setRight] = useState<HTMLElement | null>(null)
  const [phone, setPhone] = useState<HTMLElement | null>(null)
  const [confirmSignOut, setConfirmSignOut] = useState(false)

  const current = NAV_ITEMS.find((item) => pathname === item.path || pathname.startsWith(`${item.path}/`))
  const sectionTitle = current ? t(`nav.${current.key}`) : t('nav.overview')
  // A module's own page is titled by the module.
  const modulePage = runningPages(useModulesInfo().data).find((p) => p.to === decodeURIComponent(pathname))
  const pageTitle = modulePage ? modulePage.page.title : sectionTitle

  useEffect(() => {
    document.title = t('shell.docTitle', { page: pageTitle })
  }, [t, pageTitle])

  const performSignOut = async () => {
    try {
      await api.logout()
    } catch {
      // The session may already be gone on the server. Show the sign-in screen either way.
    }
    setSignInNotice('auth.signedOut')
    queryClient.setQueryData(AUTH_STATE_KEY, { ...state, authenticated: false })
    queryClient.removeQueries({ queryKey: CONFIG_QUERY_KEY })
  }

  const requestSignOut = () => {
    if (dirty) setConfirmSignOut(true)
    else void performSignOut()
  }

  return (
    <SidebarProvider>
      <AppSidebar
        username={state.username}
        displayName={state.name}
        hasPicture={state.has_picture}
        onSignOut={requestSignOut}
      />
      <SidebarInset className="min-h-svh min-w-0">
        <header className="sticky top-0 z-10 flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b bg-background px-4 py-2 md:px-6">
          {/* Phones: wordmark on the left, avatar and menu on the right. */}
          <Link to={HOME_PATH} className="flex items-center gap-2 md:hidden">
            <Mascot />
            <span className="text-base font-semibold tracking-tight">Tamamo</span>
          </Link>
          <SidebarTrigger className="-ml-2 hidden md:inline-flex" />
          <div ref={setLeft} className="hidden items-center gap-2.5 text-muted-foreground md:flex" />
          <div ref={setRight} className="ml-auto hidden text-[13px] text-muted-foreground lg:block" />
          <div className="ml-auto flex items-center gap-2 md:hidden">
            <Link to="/security" aria-label={state.name || state.username}>
              <UserAvatar name={state.name || state.username} hasPicture={state.has_picture} />
            </Link>
            <MenuButton />
          </div>
        </header>

        <main className="flex w-full max-w-[1248px] min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">
          {/* The top bar's controls sit above the screen on phones. */}
          <div ref={setPhone} className="flex items-center justify-end gap-2.5 text-muted-foreground empty:hidden md:hidden" />
          {state.restart_required && pathname !== HOME_PATH ? (
            <Alert>
              <AlertTitle>{t('shell.restartTitle')}</AlertTitle>
              <AlertDescription>
                {t('shell.restartDesc', { proxy: state.listen, admin: state.admin_listen })}
              </AlertDescription>
            </Alert>
          ) : null}
          <TopBarContext.Provider value={{ left: isMobile ? phone : left, right }}>
            <Outlet />
          </TopBarContext.Provider>
        </main>

        <UnsavedBar />
      </SidebarInset>

      <AlertDialog open={confirmSignOut} onOpenChange={setConfirmSignOut}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('shell.signOutDirtyTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('shell.signOutDirtyDesc')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirmSignOut(false)
                void performSignOut()
              }}
            >
              {t('shell.signOut')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  )
}
