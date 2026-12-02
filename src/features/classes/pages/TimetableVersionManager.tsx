import React, { useState } from 'react'
import { Box, Typography, Button, Stack, Select, MenuItem, TextField, Table, TableHead, TableBody, TableRow, TableCell, Paper, Chip } from '@mui/material'
import apiClient from '@shared/lib/apiClient'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

const TimetableVersionManager: React.FC = () => {
  const qc = useQueryClient()
  const [sectionId, setSectionId] = useState('')
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null)
  const [newEntry, setNewEntry] = useState({ day_of_week: 1, period_number: 1, entry_kind: 'class', course_code: '', exam_series_id: '', faculty_id: '', room_id: '', slot_type: 'regular' })

  const { data: versions = [] } = useQuery({
    queryKey: ['tt-versions', sectionId],
    queryFn: async () => (await apiClient.get('/api/v2/admin/timetable-versions', { params: { section_id: sectionId } })).data,
    enabled: !!sectionId,
  })

  const { data: versionDetail } = useQuery({
    queryKey: ['tt-version', selectedVersion],
    queryFn: async () => (await apiClient.get(`/api/v2/admin/timetable-versions/${selectedVersion}`)).data,
    enabled: !!selectedVersion,
  })

  const createDraft = useMutation({
    mutationFn: async () => (await apiClient.post('/api/v2/admin/timetable-versions', { section_id: sectionId })).data,
    onSuccess: (d) => { qc.invalidateQueries({ queryKey: ['tt-versions', sectionId] }); setSelectedVersion(d.id) },
  })

  const upsertEntry = useMutation({
    mutationFn: async () => (await apiClient.put(`/api/v2/admin/timetable-versions/${selectedVersion}/entries`, { ...newEntry, exam_series_id: newEntry.exam_series_id ? Number(newEntry.exam_series_id) : null })).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tt-version', selectedVersion] }) },
  })

  const validate = useMutation({
    mutationFn: async () => (await apiClient.post(`/api/v2/admin/timetable-versions/${selectedVersion}/validate`)).data,
  })

  const publish = useMutation({
    mutationFn: async () => (await apiClient.post(`/api/v2/admin/timetable-versions/${selectedVersion}/publish`, { effective_from: null })).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tt-versions', sectionId] }) },
  })

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ mb: 2 }}>Timetable Version Manager (Phase B)</Typography>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
        <TextField label="Section ID" value={sectionId} onChange={(e) => setSectionId(e.target.value)} size="small" />
        <Button variant="contained" onClick={() => createDraft.mutate()} disabled={!sectionId}>Create Draft</Button>
      </Stack>

      {versions.length > 0 && (
        <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
          {versions.map((v: any) => (
            <Chip key={v.id} label={`v${v.version_no} (${v.status})`} color={v.status === 'published' ? 'success' : 'default'} onClick={() => setSelectedVersion(v.id)} />
          ))}
        </Stack>
      )}

      {selectedVersion && versionDetail && (
        <Box>
          <Typography variant="subtitle1" sx={{ mb: 1 }}>Entries</Typography>
          <Table size="small" component={Paper}>
            <TableHead>
              <TableRow>
                <TableCell>Day</TableCell>
                <TableCell>Period</TableCell>
                <TableCell>Course</TableCell>
                <TableCell>Faculty</TableCell>
                <TableCell>Room</TableCell>
                <TableCell>Type</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {versionDetail.entries.map((e: any) => (
                <TableRow key={e.id}>
                  <TableCell>{e.day_of_week}</TableCell>
                  <TableCell>{e.period_number}</TableCell>
                  <TableCell>{e.course_code}</TableCell>
                  <TableCell>{e.faculty_id}</TableCell>
                  <TableCell>{e.room_id}</TableCell>
                  <TableCell>{e.slot_type}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Stack direction="row" spacing={2} sx={{ mt: 2, flexWrap: 'wrap' }}>
            <TextField label="Day" type="number" size="small" value={newEntry.day_of_week} onChange={(e) => setNewEntry({ ...newEntry, day_of_week: Number(e.target.value) })} />
            <TextField label="Period" type="number" size="small" value={newEntry.period_number} onChange={(e) => setNewEntry({ ...newEntry, period_number: Number(e.target.value) })} />
            <Select size="small" value={newEntry.entry_kind} onChange={(e) => setNewEntry({ ...newEntry, entry_kind: e.target.value })}>
              <MenuItem value="class">class</MenuItem>
              <MenuItem value="exam">exam</MenuItem>
              <MenuItem value="event">event</MenuItem>
              <MenuItem value="duty">duty</MenuItem>
            </Select>
            <TextField label="Course Code" size="small" value={newEntry.course_code} onChange={(e) => setNewEntry({ ...newEntry, course_code: e.target.value })} />
            <TextField label="Exam Series ID" size="small" value={newEntry.exam_series_id} onChange={(e) => setNewEntry({ ...newEntry, exam_series_id: e.target.value })} />
            <TextField label="Faculty ID" size="small" value={newEntry.faculty_id} onChange={(e) => setNewEntry({ ...newEntry, faculty_id: e.target.value })} />
            <TextField label="Room ID" size="small" value={newEntry.room_id} onChange={(e) => setNewEntry({ ...newEntry, room_id: e.target.value })} />
            <Select size="small" value={newEntry.slot_type} onChange={(e) => setNewEntry({ ...newEntry, slot_type: e.target.value })}>
              <MenuItem value="regular">regular</MenuItem>
              <MenuItem value="lab">lab</MenuItem>
              <MenuItem value="break">break</MenuItem>
            </Select>
            <Button variant="outlined" onClick={() => upsertEntry.mutate()}>Upsert Entry</Button>
            <Button variant="outlined" onClick={() => validate.mutate()}>Validate</Button>
            <Button variant="contained" color="success" onClick={() => publish.mutate()}>Publish</Button>
          </Stack>
          {validate.data && <Typography sx={{ mt: 1 }}>Validation: {validate.data.valid ? 'OK' : JSON.stringify(validate.data.conflicts)}</Typography>}
        </Box>
      )}
    </Box>
  )
}

export default TimetableVersionManager