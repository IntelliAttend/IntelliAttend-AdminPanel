import { useState } from 'react'
import { Box, Button, TextField, Chip, Dialog, DialogTitle, DialogContent, DialogActions, Stack } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import ReorderableTable, { type ReorderableTableColumn } from '@shared/components/ReorderableTable'
import { useRoles, useRoleTemplates, usePermissionCatalog, useAccessMutations } from '../hooks/useAccessConsole'
import TemplatePickerModal from './TemplatePickerModal'
import RoleDesignerDrawer from './RoleDesignerDrawer'
import type { InstitutionRole, RoleTemplate } from '../types'

export default function RolesTab({ institutionId }: { institutionId: string }) {
  const navigate = useNavigate()
  const { data: roles = [] } = useRoles(institutionId)
  const { data: templatesData } = useRoleTemplates(institutionId)
  const { data: catalog } = usePermissionCatalog(institutionId)
  const mutations = useAccessMutations(institutionId)
  const [search, setSearch] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<InstitutionRole | null>(null)
  const [templatePrefill, setTemplatePrefill] = useState<RoleTemplate | null>(null)
  const [cloneOpen, setCloneOpen] = useState<InstitutionRole | null>(null)
  const [cloneKey, setCloneKey] = useState('')
  const [cloneName, setCloneName] = useState('')

  const filtered = (roles ?? []).filter((r: InstitutionRole) =>
    r.role_key !== 'super_admin' && r.scope_class !== 'platform' &&
    ((r.name ?? '').toLowerCase().includes(search.toLowerCase()) || r.role_key.toLowerCase().includes(search.toLowerCase()))
  )

  const templates = templatesData?.templates ?? []

  const handleSave = (body: Record<string, unknown>, selected: Set<string>) => {
    const payload = { ...body, permissions: Object.fromEntries([...selected].map((pp) => [pp, true])) } as any
    if (editing) {
      mutations.updateRole.mutate({ key: editing.role_key, body: payload })
    } else {
      mutations.createRole.mutate(payload)
    }
    setDrawerOpen(false)
    setEditing(null)
    setTemplatePrefill(null)
  }

  const handlePick = (t: RoleTemplate) => {
    setPickerOpen(false)
    setEditing(null)
    setTemplatePrefill(t)
    // prefill via drawer state by passing template through editing? We'll store in a ref-like state.
    setDrawerOpen(true)
  }

  // If template picked, seed drawer via effect? Instead pass templatePrefill to drawer via role null and set initial selected.
  // Simpler: store template in a state and apply in drawer mount. We'll just open drawer; drawer doesn't know template. 
  // To keep functional, apply template defaults by converting to a pseudo-role.
  const drawerRole = editing

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
        <TextField size="small" placeholder="Search roles" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button variant="contained" onClick={() => { setEditing(null); setTemplatePrefill(null); setDrawerOpen(true) }}>Create Custom Role</Button>
        <Button variant="outlined" onClick={() => setPickerOpen(true)}>Start from Template</Button>
      </Box>
      <ReorderableTable<InstitutionRole>
        columns={[
          { id: 'name', label: 'Name', width: 180, render: (r) => (
            <Button size="small" onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/access/roles/${r.role_key}`) }} sx={{ textTransform: 'none', p: 0, minWidth: 0 }}>
              {r.name}
            </Button>
          ) },
          { id: 'key', label: 'Key', width: 140, render: (r) => r.role_key },
          { id: 'system', label: 'System', width: 90, render: (r) => <Chip size="small" label={r.is_system ? 'System' : 'Custom'} color={r.is_system ? 'default' : 'primary'} /> },
          { id: 'scope', label: 'Scope', width: 110, render: (r) => r.scope_class },
          { id: 'rank', label: 'Rank', width: 70, render: (r) => r.rank },
          { id: 'holders', label: 'Holders', width: 80, render: (r) => r.holders ?? 0 },
          { id: 'actions', label: 'Actions', width: 260, render: (r) => (
            <Stack direction="row" spacing={1} alignItems="center" sx={{ whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
              <Button size="small" onClick={() => { setEditing(r); setDrawerOpen(true) }}>Edit</Button>
              <Button size="small" onClick={() => { setCloneOpen(r); setCloneKey(r.role_key + '_copy'); setCloneName(r.name + ' (copy)') }}>Clone</Button>
              {r.is_system && <Button size="small" onClick={() => mutations.resetRole.mutate(r.role_key)}>Reset</Button>}
              <Button size="small" color="error" disabled={r.is_system || (r.holders ?? 0) > 0} onClick={() => mutations.deleteRole.mutate(r.role_key)}>Delete</Button>
            </Stack>
          ) },
        ] as ReorderableTableColumn<InstitutionRole>[]}
        rows={filtered}
        rowKey={(r) => r.role_key}
        storageKey="access-roles-columns"
        onRowClick={(r) => navigate(`/dashboard/access/roles/${r.role_key}`)}
        empty={<Box sx={{ p: 2 }}>No roles found.</Box>}
      />
      <TemplatePickerModal open={pickerOpen} templates={templates} onClose={() => setPickerOpen(false)} onPick={handlePick} />
      <RoleDesignerDrawer
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setEditing(null); setTemplatePrefill(null) }}
        role={drawerRole}
        template={templatePrefill}
        catalog={catalog ?? null}
        onSave={handleSave}
      />
      <Dialog open={!!cloneOpen} onClose={() => setCloneOpen(null)}>
        <DialogTitle>Clone Role</DialogTitle>
        <DialogContent>
          <TextField label="New key" value={cloneKey} onChange={(e) => setCloneKey(e.target.value)} fullWidth sx={{ mt: 1 }} />
          <TextField label="New name" value={cloneName} onChange={(e) => setCloneName(e.target.value)} fullWidth sx={{ mt: 1 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCloneOpen(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => { if (cloneOpen) mutations.cloneRole.mutate({ key: cloneOpen.role_key, body: { new_role_key: cloneKey, new_name: cloneName } }); setCloneOpen(null) }}>Clone</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
