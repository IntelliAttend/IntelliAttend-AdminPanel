/**
 * Active / Archived / Trash selector shared by the template library and the
 * question-papers panel, so both management surfaces behave identically.
 */
import { Badge, Box, Tab, Tabs } from '@mui/material'
import type { LifecycleFilter } from '../types'

const LIFECYCLE_LABELS: Record<LifecycleFilter, string> = {
  active: 'Active',
  archived: 'Archived',
  trash: 'Trash',
}

const ORDER: LifecycleFilter[] = ['active', 'archived', 'trash']

export default function LifecycleTabs({
  value,
  onChange,
  counts,
}: {
  value: LifecycleFilter
  onChange: (next: LifecycleFilter) => void
  counts?: Partial<Record<LifecycleFilter, number>>
}) {
  return (
    <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
      <Tabs
        value={value}
        onChange={(_event, next: LifecycleFilter) => onChange(next)}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ minHeight: 40 }}
      >
        {ORDER.map((bucket) => {
          const count = counts?.[bucket]
          return (
            <Tab
              key={bucket}
              value={bucket}
              sx={{ textTransform: 'none', fontWeight: 600, minHeight: 40 }}
              label={
                count === undefined ? (
                  LIFECYCLE_LABELS[bucket]
                ) : (
                  <Badge
                    color={bucket === 'trash' ? 'error' : 'primary'}
                    badgeContent={count}
                    max={999}
                    sx={{ '& .MuiBadge-badge': { position: 'static', transform: 'none', ml: 1 } }}
                  >
                    {LIFECYCLE_LABELS[bucket]}
                  </Badge>
                )
              }
            />
          )
        })}
      </Tabs>
    </Box>
  )
}
