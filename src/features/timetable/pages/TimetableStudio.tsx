import { useState } from 'react'
import { Box, Tab, Tabs, Typography } from '@mui/material'
import PeriodGridPanel from '../components/PeriodGridPanel'
import VersionPanel from '../components/VersionPanel'

export default function TimetableStudio() {
  const [tab, setTab] = useState(0)
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ mb: 1 }}>
        Timetable Studio
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Period grids and versioned timetables are the single source of truth for
        the SmartBoard. Draft, validate and publish here instead of editing the
        database.
      </Typography>
      <Tabs value={tab} onChange={(_event, value) => setTab(value)} sx={{ mb: 3 }}>
        <Tab label="Period grids" />
        <Tab label="Timetable versions" />
      </Tabs>
      {tab === 0 ? <PeriodGridPanel /> : <VersionPanel />}
    </Box>
  )
}
