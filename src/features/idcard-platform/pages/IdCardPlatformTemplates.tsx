import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, alpha, Box, Button, Card, Chip, CircularProgress, InputAdornment,
  Menu, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Tooltip, Typography, useTheme,
} from '@mui/material'
import {
  Archive, BadgeCheck, Clock, LayoutTemplate, Layers, PencilRuler, Plus,
  RotateCcw, Search, Sparkles, Upload, Wand2,
} from 'lucide-react'
import {
  archiveBlueprint, idcardPlatformKeys, listBlueprints, platformErrorMessage,
  publishBlueprint, unarchiveBlueprint,
} from '../api/idcardPlatformApi'
import { DESIGN_PRESETS } from '../utils/designPresets'

// Only show distinct template names — drop the landscape duplicates of each theme.
const NEW_TEMPLATE_PRESETS = DESIGN_PRESETS.filter((preset) => !preset.id.endsWith('-landscape'))

type StatusKey = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
type StatusFilter = 'ALL' | StatusKey

const STATUS_META: Record<StatusKey, { label: string; palette: 'warning' | 'success' | 'default' }> = {
  DRAFT: { label: 'Draft', palette: 'warning' },
  PUBLISHED: { label: 'Published', palette: 'success' },
  ARCHIVED: { label: 'Archived', palette: 'default' },
}

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'DRAFT', label: 'Drafts' },
  { value: 'ARCHIVED', label: 'Archived' },
]

const humanize = (value: string) =>
  value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())

const formatUpdated = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

// The version has its own column, so keep it out of the code label.
const templateCodeLabel = (code: string) => code.replace(/-v\d+$/i, '').trim()

export default function IdCardPlatformTemplates() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 6000)
    return () => window.clearTimeout(timer)
  }, [feedback])
  const [newMenu, setNewMenu] = useState<null | HTMLElement>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')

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
    onSuccess: () => { setFeedback({ text: 'Blueprint archived. Use Restore to bring it back.', error: false }); invalidate() },
    onError: showError,
  })

  const restore = useMutation({
    mutationFn: unarchiveBlueprint,
    onSuccess: () => {
      setFeedback({ text: 'Blueprint restored. It keeps its published version if it had one.', error: false })
      invalidate()
    },
    onError: showError,
  })

  const busy = publish.isPending || archive.isPending || restore.isPending

  const rows = useMemo(() => blueprints.data ?? [], [blueprints.data])
  const counts = useMemo(() => ({
    total: rows.length,
    published: rows.filter((item) => item.status === 'PUBLISHED').length,
    drafts: rows.filter((item) => item.status === 'DRAFT').length,
    archived: rows.filter((item) => item.status === 'ARCHIVED').length,
  }), [rows])

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return rows.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false
      if (!term) return true
      return [item.name, item.template_code, item.audience, item.description ?? '']
        .some((field) => field.toLowerCase().includes(term))
    })
  }, [rows, search, statusFilter])

  const openDesigner = (id: string) => navigate(`/platform/id-cards/templates/${id}/design`)
  const startNew = (presetId: string) => {
    setNewMenu(null)
    navigate(`/platform/id-cards/templates/new?preset=${encodeURIComponent(presetId)}`)
  }

  const statusTone = (status: StatusKey) => {
    const { palette } = STATUS_META[status]
    if (palette === 'default') {
      return { fg: theme.palette.text.secondary, bg: alpha(theme.palette.text.primary, isDark ? 0.08 : 0.05), dot: theme.palette.text.disabled }
    }
    return {
      fg: isDark ? theme.palette[palette].main : theme.palette[palette].dark,
      bg: alpha(theme.palette[palette].main, isDark ? 0.16 : 0.12),
      dot: palette === 'success' ? '#14B8A6' : theme.palette[palette].main,
    }
  }

  const stats = [
    { label: 'Blueprints', value: counts.total, icon: Layers, accent: '#0d9488' },
    { label: 'Published', value: counts.published, icon: BadgeCheck, accent: '#0f766e' },
    { label: 'Drafts', value: counts.drafts, icon: Clock, accent: '#d97706' },
    { label: 'Archived', value: counts.archived, icon: Archive, accent: '#64748b' },
  ]

  return (
    <Stack spacing={3}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: -0.3 }}>
            Template governance
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 720, mt: 0.5 }}>
            Design reusable ID-card templates, publish immutable versions and let institutions opt in.
            Existing themes (Cars, Flower, Hero, Professional) are untouched.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Plus size={16} />}
          onClick={(event) => setNewMenu(event.currentTarget)}
          sx={{
            px: 2.5,
            background: 'linear-gradient(135deg, #14B8A6 0%, #0D9488 100%)',
            '&:hover': { background: 'linear-gradient(135deg, #0FB6A5 0%, #0B857B 100%)' },
          }}
        >
          New template
        </Button>
        <Menu
          anchorEl={newMenu}
          open={Boolean(newMenu)}
          onClose={() => setNewMenu(null)}
          slotProps={{ paper: { sx: { mt: 1, minWidth: 300, borderRadius: 2.5, p: 0.75 } } }}
        >
          {NEW_TEMPLATE_PRESETS.map((preset) => (
            <MenuItem
              key={preset.id}
              onClick={() => startNew(preset.id)}
              sx={{ gap: 1.5, py: 1.1, borderRadius: 2, alignItems: 'flex-start' }}
            >
              <Box
                sx={{
                  width: 34, height: 34, borderRadius: 2, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  bgcolor: alpha('#14B8A6', 0.12), color: '#0d9488',
                }}
              >
                {preset.id === 'adventure' ? <Sparkles size={16} /> : <Wand2 size={16} />}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.86rem' }}>
                  {preset.name.replace(/ — (Portrait|Landscape)$/, '')}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', whiteSpace: 'normal', lineHeight: 1.35 }}>
                  {preset.description}
                </Typography>
              </Box>
            </MenuItem>
          ))}
        </Menu>
      </Box>

      {feedback && (
        <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)} sx={{ borderRadius: 2 }}>
          {feedback.text}
        </Alert>
      )}

      {/* Stats */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Card
              key={stat.label}
              sx={{
                p: 2.25,
                boxShadow: 'none',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 3,
                transition: 'transform 0.2s ease, border-color 0.2s ease',
                '&:hover': { transform: 'translateY(-2px)', borderColor: alpha(stat.accent, 0.4) },
              }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 40, height: 40, borderRadius: 2.5, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    bgcolor: alpha(stat.accent, 0.12), color: stat.accent,
                  }}
                >
                  <Icon size={19} />
                </Box>
                <Box>
                  <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1.1 }}>{stat.value}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                    {stat.label}
                  </Typography>
                </Box>
              </Stack>
            </Card>
          )
        })}
      </Box>

      {/* Table */}
      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 3, overflow: 'hidden' }}>
        <Box
          sx={{
            px: 2.5, py: 2, display: 'flex', alignItems: 'center',
            justifyContent: 'space-between', gap: 2, flexWrap: 'wrap',
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 40, height: 40, borderRadius: 2.5, flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                bgcolor: alpha('#14B8A6', 0.12), color: '#0d9488',
              }}
            >
              <LayoutTemplate size={19} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: '1rem', letterSpacing: -0.2 }}>
                Platform blueprints
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {filteredRows.length} of {counts.total} template{counts.total === 1 ? '' : 's'}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
            <TextField
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search templates"
              sx={{
                width: { xs: '100%', sm: 230 },
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2.5,
                  bgcolor: 'background.default',
                },
              }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={15} color={theme.palette.text.secondary} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
              {STATUS_FILTERS.map((filter) => {
                const active = statusFilter === filter.value
                return (
                  <Chip
                    key={filter.value}
                    label={filter.label}
                    clickable
                    onClick={() => setStatusFilter(filter.value)}
                    size="small"
                    sx={{
                      fontWeight: 600,
                      fontSize: '0.75rem',
                      borderRadius: 99,
                      px: 0.5,
                      bgcolor: active ? alpha(theme.palette.primary.main, 0.14) : 'transparent',
                      color: active ? (isDark ? theme.palette.primary.main : theme.palette.primary.dark) : 'text.secondary',
                      border: '1px solid',
                      borderColor: active ? alpha(theme.palette.primary.main, 0.4) : 'divider',
                      '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.08) },
                    }}
                  />
                )
              })}
            </Stack>
          </Stack>
        </Box>

        <Box sx={{ overflowX: 'auto', borderTop: '1px solid', borderColor: 'divider' }}>
          <Table sx={{ minWidth: 720 }}>
            <TableHead>
              <TableRow
                sx={{
                  '& th': {
                    py: 1.25,
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    letterSpacing: 0.9,
                    textTransform: 'uppercase',
                    color: 'text.secondary',
                    bgcolor: alpha(theme.palette.text.primary, isDark ? 0.04 : 0.015),
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                  },
                }}
              >
                <TableCell>Template</TableCell>
                <TableCell>Status</TableCell>
                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>Version</TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Updated</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {blueprints.isLoading ? (
                <TableRow>
                  <TableCell colSpan={5}>
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                      <CircularProgress size={22} />
                    </Box>
                  </TableCell>
                </TableRow>
              ) : blueprints.error ? (
                <TableRow>
                  <TableCell colSpan={5}>
                    <Alert severity="error" sx={{ my: 2 }}>{platformErrorMessage(blueprints.error)}</Alert>
                  </TableCell>
                </TableRow>
              ) : filteredRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5}>
                    <Box sx={{ textAlign: 'center', py: 7 }}>
                      <Box
                        sx={{
                          width: 56, height: 56, borderRadius: 3, mx: 'auto', mb: 1.5,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          bgcolor: alpha('#14B8A6', 0.1), color: '#0d9488',
                        }}
                      >
                        <LayoutTemplate size={26} />
                      </Box>
                      <Typography sx={{ fontWeight: 700 }}>
                        {counts.total === 0 ? 'No templates yet' : 'No templates match these filters'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, mt: 0.5 }}>
                        {counts.total === 0
                          ? 'Start from the Adventure or Plain preset to open the designer.'
                          : 'Try a different search term or clear the status filter.'}
                      </Typography>
                      {counts.total === 0 ? (
                        <Button
                          variant="contained"
                          startIcon={<Plus size={15} />}
                          onClick={() => startNew('adventure')}
                          sx={{ background: 'linear-gradient(135deg, #14B8A6 0%, #0D9488 100%)' }}
                        >
                          Create your first template
                        </Button>
                      ) : (
                        <Button
                          variant="outlined"
                          onClick={() => { setSearch(''); setStatusFilter('ALL') }}
                        >
                          Clear filters
                        </Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ) : filteredRows.map((blueprint) => {
                const tone = statusTone(blueprint.status)
                const meta = STATUS_META[blueprint.status]
                return (
                  <TableRow
                    key={blueprint.id}
                    hover
                    sx={{
                      '&:last-of-type td': { borderBottom: 0 },
                      transition: 'background-color 0.15s ease',
                      '&:hover': { bgcolor: alpha(theme.palette.primary.main, isDark ? 0.06 : 0.035) },
                      '& td': { py: 1.75, borderBottom: '1px solid', borderColor: 'divider' },
                    }}
                  >
                    <TableCell>
                      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box
                          sx={{
                            width: 38, height: 38, borderRadius: 2.5, flexShrink: 0,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            bgcolor: alpha(theme.palette.primary.main, 0.1),
                            color: isDark ? theme.palette.primary.main : theme.palette.primary.dark,
                          }}
                        >
                          <LayoutTemplate size={17} />
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                            <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>
                              {blueprint.name}
                            </Typography>
                            <Box
                              component="span"
                              sx={{
                                px: 0.75, py: 0.1, borderRadius: 1,
                                bgcolor: alpha(theme.palette.text.primary, isDark ? 0.1 : 0.05),
                                color: 'text.secondary',
                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                fontSize: '0.66rem',
                                letterSpacing: 0.3,
                              }}
                            >
                              {templateCodeLabel(blueprint.template_code)}
                            </Box>
                          </Stack>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            noWrap
                            sx={{ display: 'block', maxWidth: 420 }}
                          >
                            {humanize(blueprint.audience)}
                            {blueprint.description ? ` · ${blueprint.description}` : ''}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>

                    <TableCell>
                      <Box
                        sx={{
                          display: 'inline-flex', alignItems: 'center', gap: 0.75,
                          px: 1, py: 0.4, borderRadius: 99,
                          bgcolor: tone.bg, color: tone.fg,
                        }}
                      >
                        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: tone.dot }} />
                        <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, lineHeight: 1 }}>
                          {meta.label}
                        </Typography>
                      </Box>
                    </TableCell>

                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                      <Box
                        component="span"
                        sx={{
                          px: 0.9, py: 0.25, borderRadius: 1.5,
                          border: '1px solid', borderColor: 'divider',
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          fontSize: '0.72rem', fontWeight: 600, color: 'text.secondary',
                        }}
                      >
                        v{blueprint.latest_version}
                      </Box>
                    </TableCell>

                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, whiteSpace: 'nowrap' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>
                        {formatUpdated(blueprint.updated_at)}
                      </Typography>
                    </TableCell>

                    <TableCell align="right">
                      {blueprint.status === 'ARCHIVED' ? (
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<RotateCcw size={14} />}
                          onClick={() => restore.mutate(blueprint.id)}
                          disabled={busy}
                          sx={{ borderRadius: 2 }}
                        >
                          Restore
                        </Button>
                      ) : (
                        <Stack direction="row" spacing={0.75} justifyContent="flex-end" alignItems="center">
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<PencilRuler size={14} />}
                            onClick={() => openDesigner(blueprint.id)}
                            sx={{ borderRadius: 2 }}
                          >
                            Design
                          </Button>
                          <Tooltip title="Publish a new version" arrow>
                            <span>
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<Upload size={14} />}
                                onClick={() => publish.mutate(blueprint.id)}
                                disabled={busy}
                                sx={{ borderRadius: 2 }}
                              >
                                Publish
                              </Button>
                            </span>
                          </Tooltip>
                          <Tooltip title="Archive template" arrow>
                            <span>
                              <Button
                                size="small"
                                color="inherit"
                                onClick={() => archive.mutate(blueprint.id)}
                                disabled={busy}
                                aria-label={`Archive ${blueprint.name}`}
                                sx={{
                                  minWidth: 0, px: 1.1, borderRadius: 2,
                                  color: 'text.secondary',
                                  '&:hover': { color: 'error.main', bgcolor: alpha(theme.palette.error.main, 0.08) },
                                }}
                              >
                                <Archive size={15} />
                              </Button>
                            </span>
                          </Tooltip>
                        </Stack>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Box>
      </Card>

      <Alert severity="info" sx={{ borderRadius: 2 }}>
        Super Admin previews use sample and stress-test personas only. Real student records stay inside the
        institution workspace and are only rendered after an institution selects a published version.
      </Alert>
    </Stack>
  )
}
