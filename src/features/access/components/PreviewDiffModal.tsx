import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Stack, Chip, Alert } from '@mui/material'

export default function PreviewDiffModal({ open, onClose, onConfirm, roleName, roleKey, holders, added, removed, isAdminEdit, saving }: {
  open: boolean; onClose: () => void; onConfirm: () => void; roleName: string; roleKey: string; holders: number; added: string[]; removed: string[]; isAdminEdit: boolean; saving: boolean
}) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Preview Changes — {roleName}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" gutterBottom>Role key: {roleKey}</Typography>
        {holders > 0 && <Alert severity="warning" sx={{ mb: 1 }}>Changes will apply immediately to {holders} active user(s).</Alert>}
        {isAdminEdit && <Typography variant="caption" color="text.secondary">Anti-lockout permissions role:manage, access:assign, user:manage remain locked on.</Typography>}
        <Typography variant="subtitle2" sx={{ mt: 1 }}>Added Permissions</Typography>
        <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mb: 1 }}>
          {added.length === 0 && <Typography variant="body2" color="text.secondary">None</Typography>}
          {added.map((p) => <Chip key={p} label={`+ ${p}`} color="success" size="small" />)}
        </Stack>
        <Typography variant="subtitle2">Removed Permissions</Typography>
        <Stack direction="row" flexWrap="wrap" gap={0.5}>
          {removed.length === 0 && <Typography variant="body2" color="text.secondary">None</Typography>}
          {removed.map((p) => <Chip key={p} label={`− ${p}`} color="error" size="small" />)}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={onConfirm} disabled={saving}>{saving ? 'Saving...' : 'Confirm & Save'}</Button>
      </DialogActions>
    </Dialog>
  )
}
