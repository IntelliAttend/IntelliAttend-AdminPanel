/**
 * Fill-in-the-blanks panel. Every `iaBlank` in the body is listed here so the
 * teacher can set its style, width and hint without hunting in the text.
 */
import { Box, Button, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material'
import { Plus, Trash2 } from 'lucide-react'
import type { JSONContent } from '@tiptap/core'
import {
  createBlankNode,
  findNodes,
  removeNodeAt,
  updateNodeAt,
} from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'

interface BlanksPanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

function attrsOf(node: JSONContent): Record<string, unknown> {
  return (node.attrs ?? {}) as Record<string, unknown>
}

export default function BlanksPanel({ question, editable, onUpdate }: BlanksPanelProps) {
  const blanks = findNodes(question.content, 'iaBlank')

  const update = (index: number, attrs: Record<string, unknown>) =>
    onUpdate({ content: updateNodeAt(question.content, 'iaBlank', index, attrs) })

  const remove = (index: number) =>
    onUpdate({ content: removeNodeAt(question.content, 'iaBlank', index) })

  const add = () =>
    onUpdate({
      content: {
        ...question.content,
        content: [
          ...(question.content.content ?? []),
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Complete: ' }, createBlankNode()],
          },
        ],
      },
    })

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Blanks
        </Typography>
        <Typography variant="caption" color="text.secondary">
          The dotted line students write on.
        </Typography>
      </Stack>
      <Stack spacing={1}>
        {blanks.map((blank, index) => {
          const attrs = attrsOf(blank)
          return (
            <Stack key={String(attrs.id || index)} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
              <TextField
                select
                size="small"
                label="Style"
                value={String(attrs.style ?? 'dots')}
                disabled={!editable}
                onChange={(event) => update(index, { style: event.target.value })}
                sx={{ width: { xs: '100%', sm: 120 } }}
              >
                <MenuItem value="dots">Dotted</MenuItem>
                <MenuItem value="line">Solid line</MenuItem>
                <MenuItem value="box">Box</MenuItem>
              </TextField>
              <TextField
                size="small"
                type="number"
                label="Width (mm)"
                value={Number(attrs.width_mm) || 30}
                disabled={!editable}
                inputProps={{ min: 5, max: 120 }}
                onChange={(event) => update(index, { width_mm: Math.max(5, Math.min(120, Number(event.target.value) || 30)) })}
                sx={{ width: { xs: '100%', sm: 120 } }}
              />
              <TextField
                size="small"
                label="Hint (optional)"
                value={String(attrs.hint ?? '')}
                disabled={!editable}
                onChange={(event) => update(index, { hint: event.target.value })}
                sx={{ flex: 1 }}
              />
              {editable ? (
                <Tooltip title="Remove blank">
                  <IconButton size="small" aria-label={`Remove blank ${index + 1}`} onClick={() => remove(index)}>
                    <Trash2 size={15} />
                  </IconButton>
                </Tooltip>
              ) : null}
            </Stack>
          )
        })}
        {blanks.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No blanks yet. Use the editor toolbar or add one here.
          </Typography>
        ) : null}
      </Stack>
      {editable ? (
        <Button size="small" startIcon={<Plus size={15} />} sx={{ textTransform: 'none', mt: 0.75 }} onClick={add}>
          Add blank
        </Button>
      ) : null}
    </Box>
  )
}