import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography, Chip, Stack } from '@mui/material'
import type { RoleTemplate } from '../types'

export default function TemplatePickerModal({ open, templates, onClose, onPick }: {
  open: boolean
  templates: RoleTemplate[]
  onClose: () => void
  onPick: (t: RoleTemplate) => void
}) {
  const grouped: Record<string, RoleTemplate[]> = {}
  for (const t of templates) {
    (grouped[t.category] ??= []).push(t)
  }
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Start from Template</DialogTitle>
      <DialogContent>
        {Object.entries(grouped).map(([cat, list]) => (
          <Box key={cat} sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ textTransform: 'capitalize', mb: 1 }}>{cat}</Typography>
            <Stack spacing={1}>
              {list.map((t) => (
                <Box key={t.template_key} sx={{ border: '1px solid #e2e8f0', borderRadius: 1, p: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography sx={{ fontWeight: 600 }}>{t.name}</Typography>
                      {t.already_exists && <Chip size="small" label="Already exists" />}
                      {!t.can_create_directly && <Chip size="small" color="warning" label="Rank too high" />}
                      {t.non_grantable_count > 0 && <Chip size="small" color="warning" label={`${t.non_grantable_count} non-grantable`} />}
                    </Stack>
                    <Typography variant="body2" color="text.secondary">{t.description}</Typography>
                    <Typography variant="caption">{t.scope_class} · rank {t.rank} · {t.permissions.length} perms</Typography>
                  </Box>
                  <Button variant="outlined" size="small" onClick={() => onPick(t)}>Use Template</Button>
                </Box>
              ))}
            </Stack>
          </Box>
        ))}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  )
}
