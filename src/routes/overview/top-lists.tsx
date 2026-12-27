import { useTranslation } from 'react-i18next'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatNumber } from '@/lib/i18n'
import type { Config, Named, StatsSnapshot } from '@/lib/types'

import { ruleLabel } from './stats'

/** Top rules, agents and paths. */
export function TopLists({ st, config }: { st: StatsSnapshot; config: Config }) {
  const { t } = useTranslation()
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <TopTable
        title={t('overview.topRules')}
        description={t('overview.topRulesDesc')}
        rows={(st.top_rules ?? []).map((r) => ({ ...r, name: ruleLabel(r.name, config) }))}
        emptyText={t('overview.topRulesEmpty')}
        nameLabel={t('overview.col.rule')}
      />
      <TopTable
        title={t('overview.topAgents')}
        description={t('overview.topAgentsDesc')}
        rows={st.top_user_agents ?? []}
        emptyText={t('overview.topAgentsEmpty')}
        nameLabel={t('overview.col.agent')}
      />
      <TopTable
        title={t('overview.topPaths')}
        description={t('overview.topPathsDesc')}
        rows={st.top_paths ?? []}
        emptyText={t('overview.topPathsEmpty')}
        nameLabel={t('overview.col.path')}
      />
    </div>
  )
}

function TopTable({
  title,
  description,
  rows,
  emptyText,
  nameLabel,
}: {
  title: string
  description: string
  rows: Named[]
  emptyText: string
  nameLabel: string
}) {
  const { t } = useTranslation()
  const shown = rows.slice(0, 8)
  const max = Math.max(1, ...shown.map((r) => r.count))

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        {shown.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{nameLabel}</TableHead>
                <TableHead className="text-right">{t('overview.count')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r, i) => (
                <TableRow key={`${r.name}-${i}`}>
                  <TableCell className="relative max-w-0 truncate" title={r.name}>
                    <div aria-hidden className="absolute inset-y-1 left-0 rounded-sm bg-primary/15" style={{ width: `${(r.count / max) * 100}%` }} />
                    <span className="relative">{r.name || t('overview.emptyName')}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(r.count)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
