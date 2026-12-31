import { Button, Stack } from '@mui/material'
import type { PermissionCatalogResponse } from '../types'

const LOCKED = ['role:manage', 'access:assign', 'user:manage']

export default function RolePresetsBar({ catalog, selected, onChange, isAdminEdit }: { catalog: PermissionCatalogResponse | null; selected: Set<string>; onChange: (s: Set<string>) => void; isAdminEdit: boolean }) {
  const items = catalog?.modules.flatMap((m) => Object.values(m.matrix).flat().concat(m.domain_actions)) ?? []
  const grantable = items.filter((i) => i.grantable_by_actor)
  const apply = (filter: (i: typeof items[number]) => boolean) => {
    const next = new Set(selected)
    // clear non-locked first
    for (const p of selected) if (!(isAdminEdit && LOCKED.includes(p))) next.delete(p)
    for (const i of grantable) if (filter(i)) next.add(i.permission)
    if (isAdminEdit) LOCKED.forEach((p) => next.add(p))
    onChange(next)
  }
  const clear = () => {
    const next = new Set<string>()
    if (isAdminEdit) LOCKED.forEach((p) => next.add(p))
    onChange(next)
  }
  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      <Button size="small" onClick={() => apply((i) => i.action === 'view')}>Read-Only</Button>
      <Button size="small" onClick={() => apply((i) => ['view','create','update','print','export'].includes(i.action))}>Operator</Button>
      <Button size="small" onClick={() => apply((i) => ['view','create','update','approve','print','export','forward'].includes(i.action))}>Approver</Button>
      <Button size="small" onClick={() => apply(() => true)}>Full Grantable Access</Button>
      <Button size="small" color="error" onClick={clear}>Clear</Button>
    </Stack>
  )
}
