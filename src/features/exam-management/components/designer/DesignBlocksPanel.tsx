/**
 * Reusable design blocks (Phase E).
 *
 * Institutions save header rows or canvas elements as named blocks and insert
 * them into another template. Insertion always deep-clones the payload with
 * fresh ids, so editing an inserted copy never changes the saved block.
 *
 * Storage is the tenant-scoped `exam.design_blocks` setting; the server caps an
 * institution at 100 blocks and validates payload size.
 */
import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { BookmarkPlus, Plus, Trash2 } from 'lucide-react'
import type { HeaderRow, TemplateDesign } from '../../design/designSchema'
import { newId } from '../../design/paperContent'
import { apiErrorMessage } from '../../types'
import {
  useDeleteDesignBlock,
  useExamPreferences,
  useSaveDesignBlock,
} from '../../hooks/useExamPreferences'

type BlockPayload = Record<string, unknown>

function headerRowsOf(payload: BlockPayload): HeaderRow[] {
  return Array.isArray(payload.rows) ? (payload.rows as HeaderRow[]) : []
}

function elementsOf(payload: BlockPayload): TemplateDesign['elements'] {
  return Array.isArray(payload.elements)
    ? (payload.elements as TemplateDesign['elements'])
    : []
}

function freshRows(rows: HeaderRow[]): HeaderRow[] {
  return rows.map((row) => ({ ...row, id: newId('hrow') }))
}

function freshElements(elements: TemplateDesign['elements']): TemplateDesign['elements'] {
  return elements.map((element) => ({
    ...element,
    id: newId('el'),
    ...(element.type === 'image' ? { artifact_id: element.artifact_id ?? null } : {}),
  }))
}

export default function DesignBlocksPanel({
  design,
  readOnly,
  onInsertHeaderRows,
  onInsertElements,
  onNotify,
}: {
  design: TemplateDesign
  readOnly: boolean
  onInsertHeaderRows: (rows: HeaderRow[]) => void
  onInsertElements: (elements: TemplateDesign['elements']) => void
  onNotify: (message: string, severity: 'success' | 'error') => void
}) {
  const preferences = useExamPreferences()
  const saveBlock = useSaveDesignBlock()
  const deleteBlock = useDeleteDesignBlock()
  const [dialog, setDialog] = useState<{ kind: 'header_rows' | 'elements'; payload: BlockPayload } | null>(null)
  const [name, setName] = useState('')
  const [selectedElements, setSelectedElements] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const blocks = preferences.data?.design_blocks ?? {}
  const entries = Object.entries(blocks)

  const openSave = (kind: 'header_rows' | 'elements', payload: BlockPayload) => {
    setError(null)
    setName(
      kind === 'header_rows'
        ? `Header rows (${design.header.rows.length})`
        : `Design elements (${design.elements.length})`,
    )
    setSelectedElements(design.elements.map((element) => element.id))
    setDialog({ kind, payload })
  }

  const submit = () => {
    if (!dialog) return
    if (!name.trim()) {
      setError('Give the block a name.')
      return
    }
    let payload = dialog.payload
    if (dialog.kind === 'elements') {
      const chosen = design.elements.filter((element) => selectedElements.includes(element.id))
      if (chosen.length === 0) {
        setError('Select at least one canvas element.')
        return
      }
      payload = { elements: chosen }
    }
    void saveBlock
      .mutateAsync({
        blockId: newId('block'),
        input: {
          name: name.trim(),
          category: dialog.kind,
          payload,
        },
      })
      .then(() => {
        setDialog(null)
        onNotify('Design block saved.', 'success')
      })
      .catch((saveError) => {
        setError(apiErrorMessage(saveError, 'Could not save the block.'))
      })
  }

  const insert = (payload: BlockPayload) => {
    if (Array.isArray(payload.rows)) {
      onInsertHeaderRows(freshRows(headerRowsOf(payload)))
      return
    }
    if (Array.isArray(payload.elements)) {
      onInsertElements(freshElements(elementsOf(payload)))
    }
  }

  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
        Save header rows or canvas elements here and insert them into another template.
        Inserted copies get fresh ids.
      </Typography>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<BookmarkPlus size={15} />}
          disabled={readOnly || design.header.rows.length === 0}
          onClick={() => openSave('header_rows', { rows: design.header.rows })}
          sx={{ textTransform: 'none' }}
        >
          Save header rows
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<BookmarkPlus size={15} />}
          disabled={readOnly || design.elements.length === 0}
          onClick={() => openSave('elements', { elements: design.elements })}
          sx={{ textTransform: 'none' }}
        >
          Save canvas elements
        </Button>
        <Chip size="small" variant="outlined" label={`${entries.length} / 100 saved`} />
      </Stack>

      {preferences.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress size={20} />
        </Box>
      ) : entries.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No saved blocks yet.
        </Typography>
      ) : (
        <Stack spacing={0.75}>
          {entries.map(([id, block]) => {
            const payload = (block.payload ?? {}) as BlockPayload
            const isRows = Array.isArray(payload.rows)
            return (
              <Stack
                key={id}
                direction="row"
                spacing={1}
                alignItems="center"
                sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, px: 1, py: 0.75 }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                    {block.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {isRows ? `${headerRowsOf(payload).length} header rows` : `${elementsOf(payload).length} elements`}
                  </Typography>
                </Box>
                <Button
                  size="small"
                  startIcon={<Plus size={14} />}
                  disabled={readOnly}
                  onClick={() => insert(payload)}
                  sx={{ textTransform: 'none' }}
                >
                  Insert
                </Button>
                <Tooltip title="Delete block">
                  <span>
                    <IconButton
                      size="small"
                      aria-label="Delete design block"
                      disabled={readOnly || deleteBlock.isPending}
                      onClick={() =>
                        void deleteBlock
                          .mutateAsync(id)
                          .then(() => onNotify('Design block deleted.', 'success'))
                          .catch(() => onNotify('Could not delete the block.', 'error'))
                      }
                    >
                      <Trash2 size={15} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            )
          })}
        </Stack>
      )}

      {preferences.isError ? (
        <Alert severity="warning" sx={{ mt: 1 }}>
          Could not load saved design blocks.
        </Alert>
      ) : null}

      <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Save design block</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            size="small"
            label="Block name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            sx={{ mt: 1 }}
          />
          {dialog?.kind === 'elements' ? (
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="caption" color="text.secondary">
                Choose the canvas elements to save:
              </Typography>
              <Stack sx={{ mt: 0.5 }}>
                {design.elements.map((element) => (
                  <FormControlLabel
                    key={element.id}
                    control={
                      <Checkbox
                        size="small"
                        checked={selectedElements.includes(element.id)}
                        onChange={(event) =>
                          setSelectedElements((current) =>
                            event.target.checked
                              ? [...current, element.id]
                              : current.filter((id) => id !== element.id),
                          )
                        }
                      />
                    }
                    label={`${element.type} (${element.id.slice(0, 8)})`}
                  />
                ))}
              </Stack>
            </Box>
          ) : null}
          {error ? (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={saveBlock.isPending}
            onClick={submit}
            sx={{ textTransform: 'none' }}
          >
            {saveBlock.isPending ? 'Saving…' : 'Save block'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}