/**
 * Preview toolbar: paper summary, page navigation, zoom and guides.
 *
 * Quiet by design — a single line of compact pill controls above the canvas so
 * the paper stays the focal point of the right-hand pane, matching the
 * reference editor's restrained chrome.
 */
import {
  Box,
  Divider,
  FormControl,
  IconButton,
  MenuItem,
  Select,
  Stack,
  ToggleButton,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Expand,
  Maximize2,
  Minus,
  Plus,
  Ruler,
  Shrink,
} from 'lucide-react'
import { type CanvasElementType, type TemplateDesign } from '../../design/designSchema'
import { D } from './designerTheme'

const ZOOM_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5]

const pillSx = {
  display: 'flex',
  alignItems: 'center',
  height: 34,
  border: `1px solid ${D.border}`,
  borderRadius: '10px',
  bgcolor: D.surface,
  transition: 'border-color 140ms ease, background-color 140ms ease',
  '&:hover': { borderColor: D.borderStrong },
} as const

const selectSx = {
  fontSize: '0.74rem',
  fontWeight: 600,
  color: D.textSecondary,
  '& .MuiSelect-select': { py: 0, pl: 1, pr: '18px !important', minWidth: 46 },
  '& .MuiSelect-icon': { right: 4, color: D.textMuted },
  '&:before, &:after': { display: 'none' },
} as const

export default function DesignerToolbar({
  design,
  zoom,
  onZoomChange,
  onFit,
  pageCount,
  onPageCountChange,
  activePage,
  onActivePageChange,
  showGuides,
  onShowGuidesChange,
  onInsert,
  readOnly = false,
  fullscreen = false,
  onToggleFullscreen,
}: {
  design: TemplateDesign
  zoom: number
  onZoomChange: (zoom: number) => void
  onFit: () => void
  pageCount: number
  onPageCountChange: (count: number) => void
  activePage: number
  onActivePageChange: (page: number) => void
  showGuides: boolean
  onShowGuidesChange: (show: boolean) => void
  onInsert?: (type: CanvasElementType) => void
  readOnly?: boolean
  /** True while the paper preview fills the screen. */
  fullscreen?: boolean
  /** Toggles the full-screen preview; the control hides when omitted. */
  onToggleFullscreen?: () => void
}) {
  const orientation = design.page.orientation === 'landscape' ? 'Landscape' : 'Portrait'
  const sides = design.page.print_sides === 'double' ? 'Double-sided' : 'Single-sided'

  return (
    <Box
      sx={{
        px: { xs: 1.5, md: 2.25 },
        py: 1.15,
        borderBottom: `1px solid ${D.borderSoft}`,
        bgcolor: D.surface,
      }}
    >
      <Stack
        direction="row"
        spacing={1.5}
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        useFlexGap
      >
        <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.55,
              px: 0.9,
              py: 0.35,
              borderRadius: '999px',
              bgcolor: D.accentSoft,
              color: D.accentDark,
              fontSize: '0.62rem',
              fontWeight: 700,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: D.accent }} />
            Live
          </Box>
          <Typography
            noWrap
            sx={{ fontSize: '0.76rem', fontWeight: 500, color: D.textSecondary }}
          >
            {design.page.size} · {orientation} · {sides}
          </Typography>
        </Stack>

        <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap>
          {onInsert && !readOnly && (
            <FormControl size="small" sx={{ ...pillSx, pl: 0.75, pr: 0.25 }}>
              <Select
                variant="standard"
                disableUnderline
                displayEmpty
                value=""
                onChange={(event) => {
                  if (event.target.value) onInsert(event.target.value as CanvasElementType)
                }}
                inputProps={{ 'aria-label': 'Insert element' }}
                IconComponent={(props) => <ChevronDown size={13} {...props} />}
                sx={selectSx}
                MenuProps={{ PaperProps: { sx: { mt: 1 } } }}
                renderValue={() => <span style={{ fontWeight: 700 }}>+ Insert</span>}
              >
                <MenuItem value="text">Text box</MenuItem>
                <MenuItem value="line">Divider line</MenuItem>
                <MenuItem value="rectangle">Rectangle / box</MenuItem>
                <MenuItem value="ellipse">Ellipse</MenuItem>
                <MenuItem value="image">Image</MenuItem>
              </Select>
            </FormControl>
          )}
          <Stack direction="row" alignItems="center" spacing={0} sx={{ ...pillSx, pl: 0.25, pr: 0.25 }}>
            <Tooltip title="Previous page">
              <span>
                <IconButton
                  size="small"
                  aria-label="Previous page"
                  disabled={activePage <= 1}
                  onClick={() => onActivePageChange(Math.max(1, activePage - 1))}
                  sx={{ width: 26, height: 26 }}
                >
                  <ChevronLeft size={15} />
                </IconButton>
              </span>
            </Tooltip>
            <Typography
              sx={{
                fontSize: '0.72rem',
                fontWeight: 600,
                color: D.textSecondary,
                fontVariantNumeric: 'tabular-nums',
                minWidth: 30,
                textAlign: 'center',
              }}
            >
              {activePage} / {pageCount}
            </Typography>
            <Tooltip title="Next page">
              <span>
                <IconButton
                  size="small"
                  aria-label="Next page"
                  disabled={activePage >= pageCount}
                  onClick={() => onActivePageChange(Math.min(pageCount, activePage + 1))}
                  sx={{ width: 26, height: 26 }}
                >
                  <ChevronRight size={15} />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>

          <FormControl size="small" sx={{ ...pillSx, pl: 0.5, pr: 0.25 }}>
            <Select
              variant="standard"
              disableUnderline
              value={String(pageCount)}
              onChange={(event) => onPageCountChange(Number(event.target.value))}
              inputProps={{ 'aria-label': 'Preview page count' }}
              IconComponent={(props) => <ChevronDown size={13} {...props} />}
              sx={selectSx}
              MenuProps={{ PaperProps: { sx: { mt: 1 } } }}
            >
              {[1, 2, 3, 4].map((count) => (
                <MenuItem key={count} value={String(count)}>
                  {count} {count === 1 ? 'page' : 'pages'}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ ...pillSx, px: 0.25 }}>
            <Tooltip title="Zoom out">
              <span>
                <IconButton
                  size="small"
                  aria-label="Zoom out"
                  disabled={zoom <= 0.4}
                  onClick={() => onZoomChange(Math.max(0.4, Math.round((zoom - 0.1) * 100) / 100))}
                  sx={{ width: 26, height: 26 }}
                >
                  <Minus size={14} />
                </IconButton>
              </span>
            </Tooltip>
            <FormControl size="small" sx={{ display: 'flex' }}>
              <Select
                variant="standard"
                disableUnderline
                value={String(zoom)}
                onChange={(event) => onZoomChange(Number(event.target.value))}
                inputProps={{ 'aria-label': 'Preview zoom' }}
                IconComponent={() => null}
                sx={{
                  ...selectSx,
                  '& .MuiSelect-select': {
                    py: 0,
                    px: 0.25,
                    textAlign: 'center',
                    minWidth: 36,
                    pr: '2px !important',
                  },
                }}
                MenuProps={{ PaperProps: { sx: { mt: 1 } } }}
              >
                {Array.from(new Set([...ZOOM_OPTIONS, zoom]))
                  .sort((a, b) => a - b)
                  .map((option) => (
                    <MenuItem key={option} value={String(option)}>
                      {Math.round(option * 100)}%
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
            <Tooltip title="Zoom in">
              <span>
                <IconButton
                  size="small"
                  aria-label="Zoom in"
                  disabled={zoom >= 2}
                  onClick={() => onZoomChange(Math.min(2, Math.round((zoom + 0.1) * 100) / 100))}
                  sx={{ width: 26, height: 26 }}
                >
                  <Plus size={14} />
                </IconButton>
              </span>
            </Tooltip>
            <Divider orientation="vertical" flexItem sx={{ height: 16, my: 'auto', mx: 0.25 }} />
            <Tooltip title="Fit page width">
              <IconButton
                size="small"
                aria-label="Fit page width"
                onClick={onFit}
                sx={{ width: 26, height: 26, mr: 0.15 }}
              >
                <Maximize2 size={14} />
              </IconButton>
            </Tooltip>
          </Box>

          <Tooltip title="Show margins and header/footer guides">
            <ToggleButton
              size="small"
              value="guides"
              selected={showGuides}
              onChange={() => onShowGuidesChange(!showGuides)}
              aria-label="Toggle layout guides"
              sx={{
                width: 34,
                height: 34,
                minWidth: 34,
                p: 0,
                borderRadius: '10px',
                border: `1px solid ${showGuides ? D.accentBorder : D.border}`,
                color: showGuides ? D.accent : D.textSecondary,
                bgcolor: showGuides ? D.accentSoft : D.surface,
                '&:hover': {
                  bgcolor: showGuides ? '#EAE5FE' : D.surfaceMuted,
                  borderColor: showGuides ? D.accentBorder : D.borderStrong,
                },
              }}
            >
              <Ruler size={15} />
            </ToggleButton>
          </Tooltip>

          {onToggleFullscreen && (
            <Tooltip title={fullscreen ? 'Exit full screen' : 'Full screen preview'}>
              <IconButton
                size="small"
                aria-label={fullscreen ? 'Exit full screen preview' : 'Enter full screen preview'}
                aria-pressed={fullscreen}
                onClick={onToggleFullscreen}
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: '10px',
                  border: `1px solid ${fullscreen ? D.accentBorder : D.border}`,
                  color: fullscreen ? D.accent : D.textSecondary,
                  bgcolor: fullscreen ? D.accentSoft : D.surface,
                  '&:hover': {
                    bgcolor: fullscreen ? '#EAE5FE' : D.surfaceMuted,
                    borderColor: fullscreen ? D.accentBorder : D.borderStrong,
                  },
                }}
              >
                {fullscreen ? <Shrink size={15} /> : <Expand size={15} />}
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      </Stack>
    </Box>
  )
}
