import { ChevronsUpDown, LogOut, PanelsTopLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'

import { Mascot } from '@/components/mascot'
import { UserAvatar } from '@/components/user-avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { runningPages, useModulesInfo } from '@/lib/modules'
import { NAV_GROUPS, NAV_ITEMS } from '@/lib/navigation'

interface AppSidebarProps {
  username: string
  /** Display name from single sign-on, or "". */
  displayName: string
  hasPicture: boolean
  onSignOut: () => void
}

/** Left navigation: wordmark, grouped screens, user menu and version. */
export function AppSidebar({ username, displayName, hasPicture, onSignOut }: AppSidebarProps) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const name = displayName || username || 'admin'
  // Pages that running modules add to the web UI get their own group.
  const modulePages = runningPages(useModulesInfo().data)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/overview" aria-label="Tamamo">
                <Mascot />
                <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="truncate text-base font-semibold tracking-tight">Tamamo</span>
                  <span className="truncate text-xs text-muted-foreground">{t('shell.tagline')}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group}>
            <SidebarGroupLabel>{t(`nav.group.${group}`)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton asChild isActive={pathname === item.path} tooltip={t(`nav.${item.key}`)}>
                      <Link to={item.path}>
                        <item.icon aria-hidden />
                        <span>{t(`nav.${item.key}`)}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
        {modulePages.length ? (
          <SidebarGroup>
            <SidebarGroupLabel>{t('nav.group.modulePages')}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {modulePages.map((p) => (
                  <SidebarMenuItem key={p.to}>
                    <SidebarMenuButton asChild isActive={pathname === p.to} tooltip={p.page.title}>
                      <Link to={p.to}>
                        <PanelsTopLeft aria-hidden />
                        <span>{p.page.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" aria-label={t('shell.signOut')}>
                  <UserAvatar name={name} hasPicture={hasPicture} />
                  <div className="grid flex-1 text-left leading-tight">
                    <span className="truncate font-medium">{name}</span>
                    <span className="truncate text-xs text-muted-foreground">{t('shell.role')}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" aria-hidden />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="min-w-56">
                <DropdownMenuLabel className="font-normal text-muted-foreground">{name}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onSignOut}>
                  <LogOut aria-hidden />
                  {t('shell.signOut')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
