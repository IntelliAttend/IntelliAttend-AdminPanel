import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { Panel } from '@features/platform/ui'

export default function GatePanel({ title, note, children }: {
  title: string
  note: string
  children: ReactNode
}) {
  return (
    <Panel title={title} subtitle={note}>
      <Box sx={{ p: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Gate data is staged in the draft and committed only on publish.
        </Typography>
        <Box sx={{ mt: 2 }}>{children}</Box>
      </Box>
    </Panel>
  )
}
