import { useState, useEffect } from 'react'
import { Drawer, Typography, TextField, MenuItem, Button, Stack, Accordion, AccordionSummary, AccordionDetails, Chip } from '@mui/material'
import PermissionMatrix from './PermissionMatrix'
import RolePresetsBar from './RolePresetsBar'
import PreviewDiffModal from './PreviewDiffModal'
import type { PermissionCatalogResponse, InstitutionRole, RoleTemplate } from '../types'
import { accessApi } from '../api/accessApi'
import { formatAccessError } from '../api/accessApi'

export default function RoleDesignerDrawer({ open, onClose, role, template, catalog, onSave, saving }: {
  open: boolean; onClose: () => void; role: InstitutionRole | null; template?: RoleTemplate | null; catalog: PermissionCatalogResponse | null; onSave: (body: Record<string, unknown>, selected: Set<string>) => void; saving?: boolean
}) {
  const [name, setName] = useState('')
  const [roleKey, setRoleKey] = useState('')
  const [description, setDescription] = useState('')
  const [axis, setAxis] = useState('academic')
  const [scopeClass, setScopeClass] = useState('institution')
  const [rank, setRank] = useState(50)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [initialSelected, setInitialSelected] = useState<Set<string>>(new Set())
  const [initialMeta, setInitialMeta] = useState({ name: '', description: '', axis: 'academic', scope_class: 'institution', rank: 50 })
  const [previewOpen, setPreviewOpen] = useState(false)
  const [capOverrides, setCapOverrides] = useState<Record<string, boolean>>({})
  const [capMsg, setCapMsg] = useState('')

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (template && !role) {
      setName(template.name); setRoleKey(template.template_key); setDescription(template.description); setAxis(template.axis); setScopeClass(template.scope_class); setRank(template.rank)
      const s = new Set(template.grantable_permissions); setSelected(s); setInitialSelected(new Set()); setInitialMeta({ name: template.name, description: template.description, axis: template.axis, scope_class: template.scope_class, rank: template.rank })
      return
    }
    if (role) {
      setName(role.name); setRoleKey(role.role_key); setDescription(role.description ?? ''); setAxis(role.axis ?? 'academic'); setScopeClass(role.scope_class); setRank(role.rank)
      const perms = Object.keys(role.permissions ?? {}).filter((k) => (role.permissions as any)[k])
      const s = new Set(perms); setSelected(s); setInitialSelected(new Set(perms)); setInitialMeta({ name: role.name, description: role.description ?? '', axis: role.axis ?? 'academic', scope_class: role.scope_class, rank: role.rank })
    } else {
      setName(''); setRoleKey(''); setDescription(''); setAxis('academic'); setScopeClass('institution'); setRank(50); setSelected(new Set()); setInitialSelected(new Set()); setInitialMeta({ name: '', description: '', axis: 'academic', scope_class: 'institution', rank: 50 })
    }
  }, [role, open, template])
  /* eslint-enable react-hooks/set-state-in-effect */

  const isAdminEdit = role?.role_key === 'admin'
  const added = [...selected].filter((p) => !initialSelected.has(p))
  const removed = [...initialSelected].filter((p) => !selected.has(p))
  const metadataChanged = role ? (name !== initialMeta.name || description !== initialMeta.description || axis !== initialMeta.axis || scopeClass !== initialMeta.scope_class || rank !== initialMeta.rank) : false

  const derivedCaps = (() => {
    const caps = new Set<string>()
    const items = catalog?.modules.flatMap((m) => Object.values(m.matrix).flat().concat(m.domain_actions)) ?? []
    for (const p of selected) {
      const item = items.find((i) => i.permission === p)
      item?.capabilities?.forEach((c) => caps.add(c))
    }
    return [...caps]
  })()

  const doSave = () => {
    onSave({ name, role_key: roleKey, description, axis, scope_class: scopeClass, rank, use_static_floor: false, permissions: Object.fromEntries([...selected].map((p) => [p, true])) }, selected)
    setPreviewOpen(false)
  }

  const handleSave = () => {
    if (role) {
      if (added.length || removed.length || metadataChanged) setPreviewOpen(true)
      else doSave()
    } else {
      doSave()
    }
  }

  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: 560, p: 2 } }}>
      <Typography variant="h6" sx={{ mb: 2 }}>{role ? 'Edit Role' : 'Create Role'}</Typography>
      <Stack spacing={2}>
        <TextField label="Name" value={name} onChange={(e) => { setName(e.target.value); if (!role) setRoleKey(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_')) }} fullWidth />
        <TextField label="Role key" value={roleKey} onChange={(e) => setRoleKey(e.target.value)} fullWidth disabled={!!role} />
        <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} fullWidth multiline rows={2} />
        <TextField label="Axis" value={axis} onChange={(e) => setAxis(e.target.value)} fullWidth />
        <TextField select label="Scope class" value={scopeClass} onChange={(e) => setScopeClass(e.target.value)} fullWidth>
          {['self','class','department','program','campus','institution'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField select label="Governance Tier" value={rank} onChange={(e) => setRank(Number(e.target.value))} fullWidth helperText="Permissions and scopes govern exact access; tier prevents lower tiers from editing higher-tier roles.">
          {[90,80,70,50,40,20,10].map((t) => <MenuItem key={t} value={t}>{t} — {t===90?'Institution Admin':t===80?'Executive / Principal':t===70?'Leadership / HOD / Campus Lead':t===50?'Staff / Operator':t===40?'Operational / Device Support':t===20?'Read-Only / Basic':'Student / Self'}</MenuItem>)}
          {![90,80,70,50,40,20,10].includes(rank) && <MenuItem value={rank}>{rank} — Custom (legacy)</MenuItem>}
        </TextField>
        <RolePresetsBar catalog={catalog} selected={selected} onChange={setSelected} isAdminEdit={isAdminEdit} />
        <PermissionMatrix catalog={catalog} selected={selected} onChange={setSelected} isAdminEdit={isAdminEdit} />
        <Accordion>
          <AccordionSummary><Typography>Advanced UI Capability Overrides</Typography></AccordionSummary>
          <AccordionDetails>
            <Stack spacing={1}>
              <Typography variant="caption">Auto-derived capabilities:</Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.5}>{derivedCaps.map((c) => <Chip key={c} label={c} size="small" />)}</Stack>
              {role && derivedCaps.map((c) => (
                <Stack key={c} direction="row" alignItems="center" justifyContent="space-between">
                  <Typography variant="body2">{c}</Typography>
                  <input type="checkbox" checked={capOverrides[c] ?? true} onChange={(e) => setCapOverrides((prev) => ({ ...prev, [c]: e.target.checked }))} />
                </Stack>
              ))}
              {role && <Button size="small" variant="outlined" onClick={async () => {
                try { await accessApi.saveCapabilities(role.role_key, capOverrides); setCapMsg('Saved') } catch (e) { setCapMsg(formatAccessError(e)) }
              }}>Save Capability Overrides</Button>}
              {capMsg && <Typography variant="caption">{capMsg}</Typography>}
            </Stack>
          </AccordionDetails>
        </Accordion>
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>Save</Button>
        </Stack>
      </Stack>
      <PreviewDiffModal open={previewOpen} onClose={() => setPreviewOpen(false)} onConfirm={doSave} roleName={name} roleKey={roleKey} holders={role?.holders ?? 0} added={added} removed={removed} isAdminEdit={isAdminEdit} saving={!!saving} />
    </Drawer>
  )
}
