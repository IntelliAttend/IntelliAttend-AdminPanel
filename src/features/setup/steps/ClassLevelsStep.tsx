/** Classes / years you teach — tenant-owned ordered class-level vocabulary. */
import { useEffect, useState } from 'react'
import { Button, Chip, FormControl, InputLabel, MenuItem, Select, Stack, TextField, Typography } from '@mui/material'
import { PageHeader, Panel } from '@features/platform/ui'
import { useSettings, useUpdateSettings } from '@hooks/useApi'
import { usePrograms } from '../../structure/api/useStructure'

export default function ClassLevelsStep() {
  const { data: programs = [] } = usePrograms()
  const { data: settings } = useSettings()
  const updateSettings = useUpdateSettings()
  const [program, setProgram] = useState('')
  const { data: scoped } = useSettings(program ? { scope_type: 'program', scope_id: program } : undefined)
  const source = program ? scoped : settings
  const [levels, setLevels] = useState<string[]>([])
  const [newLevel, setNewLevel] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration when scope changes */
    setLevels(Array.isArray(source?.class_levels) ? (source.class_levels as string[]) : [])
  }, [source?.class_levels])

  const save = async () => {
    setNotice(null)
    await updateSettings.mutateAsync(program
      ? { values: { class_levels: levels }, scope_type: 'program', scope_id: program }
      : { class_levels: levels })
    setNotice('Class levels saved.')
  }

  return (
    <Stack spacing={2}>
      <PageHeader
        title="Classes / years you teach"
        subtitle="Name the levels in teaching order. Sections and the timetable use these labels."
        breadcrumb="Setup / Classes & years"
      />
      {notice && <Typography variant="body2" color="success.main">{notice}</Typography>}
      <Panel title="Class levels" subtitle="Your own vocabulary — not an intake batch.">
        <FormControl size="small" sx={{ minWidth: 260, mb: 1.5 }}>
          <InputLabel>Apply to</InputLabel>
          <Select label="Apply to" value={program} onChange={(e) => setProgram(e.target.value)}>
            <MenuItem value="">Whole institution (default)</MenuItem>
            {programs.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
          </Select>
        </FormControl>
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
          {levels.length === 0
            ? <Typography variant="caption" color="text.secondary">No saved list yet — the archetype default is shown until you save your own.</Typography>
            : levels.map((level, i) => (
              <Chip key={level} size="small" color="primary" variant="outlined" label={`${i + 1}. ${level}`}
                onDelete={() => setLevels(levels.filter((l) => l !== level))} />
            ))}
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <TextField size="small" label="Add a class level" value={newLevel}
            onChange={(e) => setNewLevel(e.target.value)}
            helperText="Keep in teaching order, e.g. Class 10, Inter I." />
          <Button size="small" variant="outlined"
            disabled={!newLevel.trim() || levels.includes(newLevel.trim())}
            onClick={() => { const v = newLevel.trim(); if (v) setLevels([...levels, v]); setNewLevel('') }}>
            Add
          </Button>
          <Button size="small" variant="contained" disabled={updateSettings.isPending || levels.length === 0} onClick={() => void save()}>
            Save levels
          </Button>
        </Stack>
      </Panel>
    </Stack>
  )
}
