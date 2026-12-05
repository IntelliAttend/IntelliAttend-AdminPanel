import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Chip, CircularProgress, Divider, Menu, MenuItem,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material'
import {
  Archive, CheckCircle, LayoutTemplate, Plus, Sparkles, Wand2,
} from 'lucide-react'
import {
  archiveBlueprint, idcardPlatformKeys, listBlueprints, platformErrorMessage,
  publishBlueprint,
} from '../api/idcardPlatformApi'
import { DESIGN_PRESETS } from '../utils/designPresets'

const STATUS_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error'> = {
  DRAFT: 'warning',
  PUBLISHED: 'success',
  ARCHIVED: 'default',
}

export default function IdCardPlatformTemplates() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const [newMenu, setNewMenu] = useState<null | HTMLElement>(null)

  const blueprints = useQuery({ queryKey: idcardPlatformKeys.blueprints, queryFn: listBlueprints })
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.blueprints })
  const showError = (error: unknown) => setFeedback({ text: platformErrorMessage(error), error: true })

  const publish = useMutation({
    mutationFn: publishBlueprint,
    onSuccess: (version) => {
      setFeedback({ text: `Version ${version.version} published. Existing selections stay pinned.`, error: false })
      invalidate()
    },
    onError: showError,
  })

  const archive = useMutation({
    mutationFn: archiveBlueprint,
    onSuccess: () => { setFeedback({ text: 'Blueprint archived.', error: false }); invalidate() },
    onError: showError,
  })

  const busy = publish.isPending || archive.isPending

  const openDesigner = (id: string) => navigate(`/platform/id-cards/templates/${id}/design`)
  const startNew = (presetId: string) => {
    setNewMenu(null)
    navigate(`/platform/id-cards/templates/new?preset=${encodeURIComponent(presetId)}`)
  }

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Template governance</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 720 }}>
            Design reusable ID-card templates, publish immutable versions and let institutions opt in.
            Existing themes (Cars, Flower, Hero, Professional) are untouched.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            variant="contained"
            startIcon={<Plus size={15} />}
            onClick={(event) => setNewMenu(event.currentTarget)}
            sx={{ textTransform: 'none' }}
          >
            New template
          </Button>
          <Menu anchorEl={newMenu} open={Boolean(newMenu)} onClose={() => setNewMenu(null)}>
            {DESIGN_PRESETS.map((preset) => (
              <MenuItem key={preset.id} onClick={() => startNew(preset.id)} sx={{ gap: 1.25, py: 1 }}>
                {preset.id === 'adventure' ? <Sparkles size={15} /> : <Wand2 size={15} />}
                <Box>
                  <Typography sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{preset.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{preset.description}</Typography>
                </Box>
              </MenuItem>
            ))}
          </Menu>
        </Stack>
      </Box>

      {feedback && (
        <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
        {[
          { label: 'Blueprints', value: blueprints.data?.length ?? 0 },
          { label: 'Published', value: (blueprints.data ?? []).filter((item) => item.status === 'PUBLISHED').length },
          { label: 'Drafts', value: (blueprints.data ?? []).filter((item) => item.status === 'DRAFT').length },
        ].map((stat) => (
          <Card key={stat.label} sx={{ p: 2, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
              {stat.label}
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>{stat.value}</Typography>
          </Card>
        ))}
      </Box>

      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <LayoutTemplate size={16} />
          <Typography sx={{ fontWeight: 700 }}>Platform blueprints</Typography>
        </Box>
        <Divider />
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Code</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Audience</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Latest</TableCell>
                <TableCell>Updated</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {blueprints.isLoading ? (
                <TableRow>
                  <TableCell colSpan={7}><CircularProgress size={18} sx={{ my: 2 }} /></TableCell>
                </TableRow>
              ) : blueprints.error ? (
                <TableRow>
                  <TableCell colSpan={7}>
                    <Alert severity="error">{platformErrorMessage(blueprints.error)}</Alert>
                  </TableCell>
                </TableRow>
              ) : (blueprints.data ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7}>
                    <Box sx={{ textAlign: 'center', py: 6 }}>
                      <LayoutTemplate size={32} style={{ opacity: 0.4 }} />
                      <Typography sx={{ fontWeight: 600, mt: 1 }}>No templates yet</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Start from the Adventure or Plain preset to open the designer.
                      </Typography>
                      <Button variant="contained" startIcon={<Plus size={15} />} onClick={() => startNew('adventure')} sx={{ textTransform: 'none' }}>
                        Create your first template
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ) : (blueprints.data ?? []).map((blueprint) => (
                <TableRow key={blueprint.id} hover>
                  <TableCell sx={{ fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{blueprint.template_code}</TableCell>
                  <TableCell>{blueprint.name}</TableCell>
                  <TableCell>{blueprint.audience}</TableCell>
                  <TableCell>
                    <Chip size="small" label={blueprint.status} color={STATUS_COLOR[blueprint.status] ?? 'default'} variant="outlined" />
                  </TableCell>
                  <TableCell>v{blueprint.latest_version}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap', color: 'text.secondary', fontSize: '0.78rem' }}>
                    {blueprint.updated_at ? new Date(blueprint.updated_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.5} justifyContent="flex-end" flexWrap="wrap" useFlexGap>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<LayoutTemplate size={13} />}
                        onClick={() => openDesigner(blueprint.id)}
                        disabled={blueprint.status === 'ARCHIVED'}
                      >
                        Open designer
                      </Button>
                      <Button
                        size="small"
                        startIcon={<CheckCircle size={13} />}
                        onClick={() => publish.mutate(blueprint.id)}
                        disabled={busy || blueprint.status === 'ARCHIVED'}
                        sx={{ textTransform: 'none' }}
                      >
                        Publish
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        startIcon={<Archive size={13} />}
                        onClick={() => archive.mutate(blueprint.id)}
                        disabled={busy || blueprint.status === 'ARCHIVED'}
                        sx={{ textTransform: 'none' }}
                      >
                        Archive
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Card>

      <Alert severity="info">
        Super Admin previews use sample and stress-test personas only. Real student records stay inside the
        institution workspace and are only rendered after an institution selects a published version.
      </Alert>
    </Stack>
  )
}
