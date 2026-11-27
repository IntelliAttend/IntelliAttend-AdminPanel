import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Checkbox, Chip, CircularProgress, FormControlLabel,
  MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import {
  Archive, CheckCircle, Edit, Eye, Plus, Save, Sparkles,
} from 'lucide-react'
import CardArtwork from '../../id-cards/components/CardArtwork'
import type { CardTemplateMock, InstitutionMock, LogicalCardMock, PersonMock } from '../../id-cards/types'
import {
  archiveBlueprint, createBlueprint, getBlueprint, idcardPlatformKeys, listBlueprints,
  platformErrorMessage, publishBlueprint, updateBlueprint,
} from '../api/idcardPlatformApi'
import {
  BLUEPRINT_AUDIENCES, BLUEPRINT_FIELDS, detailToForm, emptyBlueprintForm,
  formToPreviewTemplate, formToPayload, validateBlueprintForm,
} from '../utils/blueprintForm'
import type { BlueprintFormValues } from '../types'

const PREVIEW_PERSON: PersonMock = {
  id: 'PREVIEW', name: 'Preview Student', type: 'student',
  rollNumber: '24A1A0001', className: 'CSE-A', section: 'A',
  department: 'Computer Science', backendRole: 'student',
}

const PREVIEW_CARD: LogicalCardMock = {
  id: 'PREVIEW-CARD', orderId: 'PREVIEW-ORDER', personId: PREVIEW_PERSON.id,
  personType: 'student', templateId: 'BLUEPRINT-PREVIEW',
  verificationRef: 'IA-PREVIEW-0001', status: 'ISSUED',
  generatedAt: '2026-11-27T00:00:00.000Z', artworkVersion: 1,
}

const PREVIEW_INSTITUTION: InstitutionMock = {
  id: 'PREVIEW', name: 'IntelliAttend', logo: '', address: '', contact: '', website: '',
  tagline: 'Preview', brandColor: '#0f766e', accentColor: '#0d9488',
}

export default function IdCardPlatformTemplates() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<BlueprintFormValues>(emptyBlueprintForm)
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)

  const blueprints = useQuery({ queryKey: idcardPlatformKeys.blueprints, queryFn: listBlueprints })
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.blueprints })

  const showError = (error: unknown) => setFeedback({ text: platformErrorMessage(error), error: true })

  const save = useMutation({
    mutationFn: async () => {
      const validation = validateBlueprintForm(form)
      if (validation) throw new Error(validation)
      const payload = formToPayload(form)
      return editingId
        ? updateBlueprint(editingId, payload)
        : createBlueprint(payload)
    },
    onSuccess: (result) => {
      setEditingId(result.id)
      setFeedback({ text: editingId ? 'Blueprint draft updated.' : 'Blueprint draft created.', error: false })
      invalidate()
    },
    onError: showError,
  })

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

  const previewTemplate = useMemo<CardTemplateMock>(() => formToPreviewTemplate(form), [form])
  const busy = save.isPending || publish.isPending || archive.isPending

  const setField = <K extends keyof BlueprintFormValues>(key: K, value: BlueprintFormValues[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const toggleField = (field: string) =>
    setForm((current) => ({
      ...current,
      field_layout: current.field_layout.includes(field)
        ? current.field_layout.filter((item) => item !== field)
        : [...current.field_layout, field],
    }))

  const loadForEdit = async (id: string) => {
    try {
      const detail = await getBlueprint(id)
      setEditingId(id)
      setForm(detailToForm(detail))
      setFeedback(null)
    } catch (error) {
      showError(error)
    }
  }

  const startNew = () => {
    setEditingId(null)
    setForm(emptyBlueprintForm())
    setFeedback(null)
  }

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Template governance</Typography>
          <Typography variant="body2" color="text.secondary">
            Platform blueprints and immutable published versions. Institutions select versions explicitly.
          </Typography>
        </Box>
        <Button startIcon={<Plus size={15} />} variant="outlined" onClick={startNew} sx={{ textTransform: 'none' }}>
          New blueprint
        </Button>
      </Box>

      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontWeight: 700 }}>Platform blueprints</Typography>
        </Box>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>Audience</TableCell>
                <TableCell>Status</TableCell><TableCell>Latest</TableCell><TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {blueprints.isLoading ? (
                <TableRow><TableCell colSpan={6}><CircularProgress size={18} /></TableCell></TableRow>
              ) : blueprints.error ? (
                <TableRow><TableCell colSpan={6}><Alert severity="error">{platformErrorMessage(blueprints.error)}</Alert></TableCell></TableRow>
              ) : (blueprints.data ?? []).length === 0 ? (
                <TableRow><TableCell colSpan={6}>No blueprints yet. Create the first draft below.</TableCell></TableRow>
              ) : (blueprints.data ?? []).map((blueprint) => (
                <TableRow key={blueprint.id} selected={editingId === blueprint.id}>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{blueprint.template_code}</TableCell>
                  <TableCell>{blueprint.name}</TableCell>
                  <TableCell>{blueprint.audience}</TableCell>
                  <TableCell><Chip size="small" label={blueprint.status} /></TableCell>
                  <TableCell>v{blueprint.latest_version}</TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      <Button size="small" startIcon={<Edit size={13} />} onClick={() => void loadForEdit(blueprint.id)} disabled={busy}>Edit</Button>
                      <Button size="small" startIcon={<CheckCircle size={13} />} onClick={() => publish.mutate(blueprint.id)} disabled={busy || blueprint.status === 'ARCHIVED'}>Publish</Button>
                      <Button size="small" color="error" startIcon={<Archive size={13} />} onClick={() => archive.mutate(blueprint.id)} disabled={busy || blueprint.status === 'ARCHIVED'}>Archive</Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Card>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '1fr 360px' } }}>
        <Card sx={{ p: 3, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
          <Stack spacing={2.5}>
            <Typography sx={{ fontWeight: 700 }}>{editingId ? 'Edit blueprint draft' : 'New blueprint draft'}</Typography>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField size="small" label="Template code" value={form.template_code} onChange={(e) => setField('template_code', e.target.value)} />
              <TextField size="small" label="Name" value={form.name} onChange={(e) => setField('name', e.target.value)} />
              <TextField size="small" select label="Audience" value={form.audience} onChange={(e) => setField('audience', e.target.value)}>
                {BLUEPRINT_AUDIENCES.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
              </TextField>
              <TextField size="small" select label="Orientation" value={form.orientation} onChange={(e) => setField('orientation', e.target.value as 'PORTRAIT' | 'LANDSCAPE')}>
                <MenuItem value="PORTRAIT">Portrait</MenuItem>
                <MenuItem value="LANDSCAPE">Landscape</MenuItem>
              </TextField>
            </Box>
            <TextField size="small" label="Description" value={form.description} onChange={(e) => setField('description', e.target.value)} />
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' } }}>
              {(['header', 'body', 'ink', 'accent'] as const).map((key) => (
                <TextField
                  key={key}
                  size="small"
                  label={`${key[0].toUpperCase()}${key.slice(1)} colour`}
                  type="color"
                  value={String(form.palette[key] ?? '#000000')}
                  onChange={(e) => setField('palette', { ...form.palette, [key]: e.target.value })}
                  sx={{ '& input': { p: 0.5, height: 40 } }}
                />
              ))}
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">Visible fields</Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {BLUEPRINT_FIELDS.map((field) => (
                  <FormControlLabel
                    key={field}
                    control={<Checkbox size="small" checked={form.field_layout.includes(field)} onChange={() => toggleField(field)} />}
                    label={<Typography variant="caption">{field}</Typography>}
                  />
                ))}
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField size="small" label="Front layout (JSON)" value={JSON.stringify(form.front_layout)} onChange={(e) => {
                try { setField('front_layout', JSON.parse(e.target.value)) } catch { /* keep last valid value */ }
              }} />
              <TextField size="small" label="Back layout (JSON)" value={JSON.stringify(form.back_layout)} onChange={(e) => {
                try { setField('back_layout', JSON.parse(e.target.value)) } catch { /* keep last valid value */ }
              }} />
            </Box>
            <TextField size="small" label="Animation preset (optional)" value={form.animation_preset} onChange={(e) => setField('animation_preset', e.target.value)} />
            <Stack direction="row" spacing={1.5}>
              <Button
                variant="contained"
                startIcon={save.isPending ? <CircularProgress size={14} color="inherit" /> : <Save size={14} />}
                onClick={() => save.mutate()}
                disabled={busy}
                sx={{ textTransform: 'none' }}
              >
                {editingId ? 'Save draft' : 'Create draft'}
              </Button>
              <Button variant="outlined" startIcon={<Sparkles size={14} />} onClick={startNew} disabled={busy} sx={{ textTransform: 'none' }}>
                Reset
              </Button>
            </Stack>
          </Stack>
        </Card>

        <Card sx={{ p: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, alignSelf: 'start', position: { md: 'sticky' }, top: 80 }}>
          <Stack spacing={1.5} alignItems="center">
            <Stack direction="row" spacing={1} alignItems="center">
              <Eye size={15} />
              <Typography sx={{ fontWeight: 700 }}>Live preview</Typography>
            </Stack>
            <Box sx={{ width: '100%', maxWidth: 300 }}>
              <CardArtwork
                side="front"
                card={PREVIEW_CARD}
                person={PREVIEW_PERSON}
                template={previewTemplate}
                institution={PREVIEW_INSTITUTION}
              />
            </Box>
            <Typography variant="caption" color="text.secondary" align="center">
              Preview updates as you edit. Publishing creates an immutable version.
            </Typography>
          </Stack>
        </Card>
      </Box>
    </Stack>
  )
}
