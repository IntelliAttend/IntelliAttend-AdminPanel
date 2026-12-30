import React, { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Plus, RefreshCw, Shield, Trash2, UserPlus } from 'lucide-react'
import {
  useAssignableUsers,
  useCreateRoleAssignment,
  useDeactivateRoleAssignment,
  useHostelOptions,
  useRoleAssignments,
  useStockLocationOptions,
  useUpdateRoleAssignment,
  useProvisionStaffCredentials,
} from '../hooks/useAccess'
import { PERSONAS } from '../types'
import type { Persona, RoleAssignment } from '../types'
import { useCampuses } from '../../structure/api/useStructure'

const errorMessage = (error: unknown): string => {
  const err = error as { response?: { status?: number; data?: { detail?: unknown } } }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (detail) return JSON.stringify(detail)
  if (err.response?.status === 409) return 'This change conflicts with existing data. Refresh and try again.'
  return 'Request failed'
}

const HOSTEL_SCOPED: Persona[] = ['warden', 'hostel_admin']
const LOCATION_SCOPED: Persona[] = ['store_keeper']

const PERSONA_HELP: Record<Persona, string> = {
  admin: 'Institution-wide administrator with full kitchen access',
  principal: 'Institution-wide oversight',
  hod: 'Department head',
  faculty: 'Teaching staff',
  student: 'Student self-service',
  registrar: 'Admissions and office workflows',
  accounts: 'Fees and reconciliation',
  exam_cell: 'Examination scheduling',
  watchman: 'Gate operations',
  warden: 'Hostel-scoped — pick one hostel',
  hostel_admin: 'Hostel-scoped, with full hostel and kitchen access',
  kitchen_manager: 'Manages kitchen planning, recipes, stock and operations',
  store_keeper: 'Kitchen store-scoped — pick one stock location',
  accountant: 'Approves purchases and reviews kitchen reports',
  viewer: 'Read-only kitchen and report access',
}

const RoleAssignments: React.FC = () => {
  const [clerkOpen, setClerkOpen] = useState(false)
  const [clerkName, setClerkName] = useState('')
  const [clerkEmail, setClerkEmail] = useState('')
  const [issuedCreds, setIssuedCreds] = useState<{ email: string; temp_password: string } | null>(null)
  const provisionClerk = useProvisionStaffCredentials()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  const assignments = useRoleAssignments()
  const users = useAssignableUsers(search)
  const hostels = useHostelOptions()
  const locations = useStockLocationOptions()
  const campusesQuery = useCampuses()
  const campuses = campusesQuery.data ?? []
  const [campusIds, setCampusIds] = useState<string[]>([])
  const campusName = (id: string) => campuses.find((c) => c.id === id)?.name ?? id
  const createAssignment = useCreateRoleAssignment()
  const updateAssignment = useUpdateRoleAssignment()
  const deactivateAssignment = useDeactivateRoleAssignment()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<RoleAssignment | null>(null)
  const [userId, setUserId] = useState('')
  const [persona, setPersona] = useState<Persona>('warden')
  const [hostelId, setHostelId] = useState('')
  const [locationId, setLocationId] = useState('')
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const openCreate = () => {
    setEditing(null)
    setUserId('')
    setPersona('warden')
    setHostelId('')
    setLocationId('')
    setCampusIds([])
    setDialogOpen(true)
  }

  const openEdit = (row: RoleAssignment) => {
    setEditing(row)
    setUserId(row.user_id)
    setPersona((PERSONAS.includes(row.persona as Persona) ? row.persona : 'faculty') as Persona)
    setHostelId(row.hostel_id || '')
    setLocationId(row.stock_location_id || '')
    setCampusIds(row.campus_ids ?? [])
    setDialogOpen(true)
  }

  const save = async () => {
    if (!editing && !userId) {
      setSnack({ message: 'Select a user first', severity: 'error' })
      return
    }
    if (HOSTEL_SCOPED.includes(persona) && !hostelId) {
      setSnack({ message: 'This persona must be scoped to a hostel', severity: 'error' })
      return
    }
    if (LOCATION_SCOPED.includes(persona) && !locationId) {
      setSnack({ message: 'A store keeper must be scoped to a stock location', severity: 'error' })
      return
    }

    const scope = {
      hostel_id: HOSTEL_SCOPED.includes(persona) ? hostelId : null,
      stock_location_id: LOCATION_SCOPED.includes(persona) ? locationId : null,
    }

    try {
      if (editing) {
        await updateAssignment.mutateAsync({ id: editing.id, persona, ...scope, campus_ids: campusIds })
        setSnack({ message: 'Role assignment updated', severity: 'success' })
      } else {
        await createAssignment.mutateAsync({ user_id: userId, persona, ...scope, campus_ids: campusIds })
        setSnack({ message: 'Role assignment created', severity: 'success' })
      }
      setDialogOpen(false)
    } catch (error) {
      setSnack({ message: errorMessage(error), severity: 'error' })
    }
  }

  const deactivate = async (row: RoleAssignment) => {
    try {
      await deactivateAssignment.mutateAsync(row.id)
      setSnack({ message: `${row.user_email} no longer holds that role`, severity: 'success' })
    } catch (error) {
      setSnack({ message: errorMessage(error), severity: 'error' })
    }
  }

  const busy = createAssignment.isPending || updateAssignment.isPending || deactivateAssignment.isPending
  const rows = assignments.data || []
  const activeCount = rows.filter((row) => row.is_active).length

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Shield size={22} /> Role Assignments
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            One active role and scope per email. Scope points directly at a hostel or a stock location.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshCw size={16} />}
            onClick={() => assignments.refetch()}
          >
            Refresh
          </Button>
          <Button variant="outlined" size="small" startIcon={<UserPlus size={16} />} onClick={() => { setIssuedCreds(null); setCampusIds([]); setClerkOpen(true) }}>
            New admission clerk
          </Button>
          <Button variant="contained" size="small" startIcon={<Plus size={16} />} onClick={openCreate}>
            Assign role
          </Button>
        </Box>
      </Box>

      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
          {activeCount} active assignment{activeCount === 1 ? '' : 's'} in this institution
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>User</TableCell>
                <TableCell>Persona</TableCell>
                <TableCell>Scope</TableCell>
                <TableCell>Campuses</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {assignments.isLoading && (
                <TableRow>
                  <TableCell colSpan={6} align="center">Loading assignments…</TableCell>
                </TableRow>
              )}
              {assignments.isError && (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography color="error" variant="body2">{errorMessage(assignments.error)}</Typography>
                  </TableCell>
                </TableRow>
              )}
              {!assignments.isLoading && !assignments.isError && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center">No role assignments yet.</TableCell>
                </TableRow>
              )}
              {rows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.user_name}</Typography>
                    <Typography variant="caption" color="text.secondary">{row.user_email}</Typography>
                  </TableCell>
                  <TableCell><Chip size="small" label={row.persona} /></TableCell>
                  <TableCell>{row.hostel_name || row.stock_location_name || '—'}</TableCell>
                  <TableCell>{(row.campus_ids ?? []).map(campusName).join(', ') || '—'}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={row.is_active ? 'success' : 'default'}
                      label={row.is_active ? 'Active' : 'Inactive'}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => openEdit(row)} disabled={busy}>Edit</Button>
                    <Button
                      size="small"
                      color="error"
                      startIcon={<Trash2 size={14} />}
                      onClick={() => deactivate(row)}
                      disabled={busy || !row.is_active}
                    >
                      Deactivate
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog aria-labelledby="dialog-title-1" open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">{editing ? 'Edit role assignment' : 'Assign a role'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          {!editing && (
            <>
              <TextField
                fullWidth
                size="small"
                label="Find user (name or email)"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                helperText="Shows up to 100 matches — refine the search for large institutions."
              />
              <FormControl fullWidth>
                <InputLabel id="assignment-user-label">User</InputLabel>
                <Select
                  labelId="assignment-user-label"
                  label="User"
                  value={userId}
                  onChange={(event) => setUserId(event.target.value)}
                >
                  {(users.data || []).map((user) => (
                    <MenuItem key={user.id} value={user.id}>
                      {user.name} — {user.email}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </>
          )}

          <FormControl fullWidth>
            <InputLabel id="assignment-persona-label">Persona</InputLabel>
            <Select
              labelId="assignment-persona-label"
              label="Persona"
              value={persona}
              onChange={(event) => {
                const next = event.target.value as Persona
                setPersona(next)
                setHostelId('')
                setLocationId('')
              }}
            >
              {PERSONAS.map((item) => (
                <MenuItem key={item} value={item}>{item}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Typography variant="caption" color="text.secondary">{PERSONA_HELP[persona]}</Typography>

          <FormControl fullWidth>
            <InputLabel id="assignment-campus-label">Campuses (branch access)</InputLabel>
            <Select
              labelId="assignment-campus-label"
              label="Campuses (branch access)"
              multiple
              value={campusIds}
              onChange={(event) => {
                const value = event.target.value
                setCampusIds(typeof value === 'string' ? value.split(',') : value)
              }}
              renderValue={(selected) => (selected.length === 0 ? 'All campuses (institution role)' : selected.map(campusName).join(', '))}
            >
              {campuses.map((campus) => (
                <MenuItem key={campus.id} value={campus.id}>{campus.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Typography variant="caption" color="text.secondary">
            Non-admin logins only see and query the selected branches. Leave empty for institution-wide admins.
          </Typography>

          {HOSTEL_SCOPED.includes(persona) && (
            <FormControl fullWidth>
              <InputLabel id="assignment-hostel-label">Hostel</InputLabel>
              <Select
                labelId="assignment-hostel-label"
                label="Hostel"
                value={hostelId}
                onChange={(event) => setHostelId(event.target.value)}
              >
                {(hostels.data || []).map((hostel) => (
                  <MenuItem key={hostel.id} value={hostel.id}>
                    {hostel.name} ({hostel.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          {LOCATION_SCOPED.includes(persona) && (
            <FormControl fullWidth>
              <InputLabel id="assignment-location-label">Stock location</InputLabel>
              <Select
                labelId="assignment-location-label"
                label="Stock location"
                value={locationId}
                onChange={(event) => setLocationId(event.target.value)}
              >
                {(locations.data || []).map((location) => (
                  <MenuItem key={location.id} value={location.id}>
                    {location.name} ({location.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          {(HOSTEL_SCOPED.includes(persona) && (hostels.data || []).length === 0) && (
            <Alert severity="info">Create a hostel master first; the warden scope needs one.</Alert>
          )}
          {(LOCATION_SCOPED.includes(persona) && (locations.data || []).length === 0) && (
            <Alert severity="info">Create a stock location first; the store scope needs one.</Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={clerkOpen} onClose={() => setClerkOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>New admission clerk</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          {issuedCreds ? (
            <>
              <Alert severity="success">
                Account created. Copy these credentials now — the password is shown only once.
              </Alert>
              <Typography variant="body2">Email / login ID: <strong>{issuedCreds.email}</strong></Typography>
              <Typography variant="body2">Temporary password: <strong>{issuedCreds.temp_password}</strong></Typography>
              <Typography variant="caption" color="text.secondary">
                Access: admission:view + admission:submit only (no approval, enrolment, fees or other modules).
              </Typography>
            </>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary">
                Creates a Firebase login with admission-entry-only permissions for this institution.
              </Typography>
              <TextField size="small" label="Full name" value={clerkName} onChange={(e) => setClerkName(e.target.value)} fullWidth />
              <TextField size="small" label="Email / login ID" type="email" value={clerkEmail} onChange={(e) => setClerkEmail(e.target.value)} fullWidth />
              <FormControl fullWidth>
                <InputLabel id="clerk-campus-label">Campuses (branch access)</InputLabel>
                <Select
                  labelId="clerk-campus-label"
                  label="Campuses (branch access)"
                  multiple
                  value={campusIds}
                  onChange={(event) => {
                    const value = event.target.value
                    setCampusIds(typeof value === 'string' ? value.split(',') : value)
                  }}
                  renderValue={(selected) => selected.map(campusName).join(', ')}
                >
                  {campuses.map((campus) => (
                    <MenuItem key={campus.id} value={campus.id}>{campus.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Typography variant="caption" color="text.secondary">
                This clerk only sees the selected branches and their data. At least one branch is required.
              </Typography>
              {provisionClerk.isError && <Alert severity="error">{errorMessage(provisionClerk.error)}</Alert>}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setClerkOpen(false)}>Close</Button>
          {!issuedCreds && (
            <Button
              variant="contained"
              disabled={provisionClerk.isPending || !clerkName.trim() || !clerkEmail.trim() || campusIds.length === 0}
              onClick={() => provisionClerk.mutateAsync({ name: clerkName.trim(), email: clerkEmail.trim(), campus_ids: campusIds })
                .then((res) => { setIssuedCreds({ email: res.email, temp_password: res.temp_password }); setClerkName(''); setClerkEmail(''); setCampusIds([]) })
                .catch(() => {})}
            >
              {provisionClerk.isPending ? 'Creating…' : 'Create login'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default RoleAssignments
