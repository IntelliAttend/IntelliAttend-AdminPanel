import { useMemo } from 'react'
import { Box, Checkbox, Tooltip, Typography, Accordion, AccordionSummary, AccordionDetails, Button } from '@mui/material'
import type { PermissionCatalogModule } from '../types'

const STANDARD = ['view', 'create', 'update', 'delete', 'approve', 'print', 'export', 'forward']

interface Props {
  catalog: { modules: PermissionCatalogModule[] } | null
  selected: Set<string>
  onChange: (next: Set<string>) => void
  isAdminEdit?: boolean
}

export default function PermissionMatrix({ catalog, selected, onChange, isAdminEdit }: Props) {
  const selectedSet = useMemo(() => selected, [selected])

  const toggle = (perm: string, grantable: boolean) => {
    if (!grantable) return
    const next = new Set(selectedSet)
    if (next.has(perm)) next.delete(perm)
    else next.add(perm)
    onChange(next)
  }

  const toggleModule = (mod: PermissionCatalogModule, clear: boolean) => {
    const next = new Set(selectedSet)
    const perms = [...mod.domain_actions, ...Object.values(mod.matrix).flat()]
    for (const p of perms) {
      if (!p.grantable_by_actor) continue
      if (clear) next.delete(p.permission)
      else next.add(p.permission)
    }
    onChange(next)
  }

  if (!catalog) return <Typography>Loading catalog…</Typography>

  return (
    <Box>
      {catalog.modules.map((mod) => (
        <Accordion key={mod.module_key} defaultExpanded={false}>
          <AccordionSummary >
            <Typography sx={{ fontWeight: 600 }}>{mod.module_key}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
              <Button size="small" onClick={() => toggleModule(mod, false)}>Select all grantable</Button>
              <Button size="small" onClick={() => toggleModule(mod, true)}>Clear</Button>
            </Box>
            <Box sx={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: 4 }}>Action</th>
                    {STANDARD.map((a) => <th key={a} style={{ padding: 4, textTransform: 'capitalize' }}>{a}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: 4, fontWeight: 600 }}>Standard</td>
                    {STANDARD.map((action) => {
                      const items = mod.matrix[action] ?? []
                      return (
                        <td key={action} style={{ padding: 4, textAlign: 'center' }}>
                          {items.map((it) => {
                            const locked = isAdminEdit && (it.permission === 'role:manage' || it.permission === 'access:assign' || it.permission === 'user:manage')
                            const disabled = !it.grantable_by_actor || locked
                            return (
                              <Tooltip key={it.permission} title={locked ? 'Required anti-lockout permission — cannot be removed' : (it.grantable_by_actor ? '' : 'You do not hold this permission — cannot delegate')}>
                                <span>
                                  <Checkbox
                                    size="small"
                                    checked={locked || selectedSet.has(it.permission)}
                                    disabled={disabled}
                                    onChange={() => { if (!locked) toggle(it.permission, it.grantable_by_actor) }}
                                  />
                                </span>
                              </Tooltip>
                            )
                          })}
                        </td>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
            </Box>
            {mod.domain_actions.length > 0 && (
              <Box sx={{ mt: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 600 }}>Domain / Special</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
                  {mod.domain_actions.map((it) => {
                    const locked = isAdminEdit && (it.permission === 'role:manage' || it.permission === 'access:assign' || it.permission === 'user:manage')
                    const disabled = !it.grantable_by_actor || locked
                    return (
                      <Tooltip key={it.permission} title={locked ? 'Required anti-lockout permission — cannot be removed' : (it.grantable_by_actor ? '' : 'You do not hold this permission — cannot delegate')}>
                        <span>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
                            <Checkbox size="small" checked={locked || selectedSet.has(it.permission)} disabled={disabled} onChange={() => { if (!locked) toggle(it.permission, it.grantable_by_actor) }} />
                            {it.permission}
                          </label>
                        </span>
                      </Tooltip>
                    )
                  })}
                </Box>
              </Box>
            )}
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  )
}
