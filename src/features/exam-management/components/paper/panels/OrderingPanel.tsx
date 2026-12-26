/** Arrange-in-order editor backed by an `iaOrdering` node. */
import {
  Box,
  Button,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Plus, Trash2 } from 'lucide-react'
import { iaId, nodeAttrs, type IaOrderItem } from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'
import { asArray, patchNodeAttrs } from './panelUtils'

interface OrderingPanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

export default function OrderingPanel({ question, editable, onUpdate }: OrderingPanelProps) {
  const attrs = nodeAttrs(question.content, 'iaOrdering')
  const items = asArray<IaOrderItem>(attrs.items)

  const save = (next: IaOrderItem[], extra: Record<string, unknown> = {}) =>
    onUpdate(patchNodeAttrs(question, 'iaOrdering', { items: next, ...extra }))

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Items to arrange
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Students write the correct order in the boxes.
        </Typography>
      </Stack>
      <Stack spacing={0.75}>
        {items.map((item, index) => (
          <Stack key={item.id ?? index} direction="row" spacing={0.75} alignItems="center">
            <Typography sx={{ width: 20, color: 'text.secondary', fontSize: '0.8em' }}>{index + 1}</Typography>
            <TextField
              size="small"
              fullWidth
              value={item.text}
              disabled={!editable}
              placeholder={`Item ${index + 1}`}
              onChange={(event) =>
                save(items.map((row, position) => (position === index ? { ...row, text: event.target.value } : row)))
              }
            />
            {editable ? (
              <Tooltip title="Remove item">
                <IconButton
                  size="small"
                  aria-label={`Remove item ${index + 1}`}
                  onClick={() => save(items.filter((_, position) => position !== index))}
                >
                  <Trash2 size={15} />
                </IconButton>
              </Tooltip>
            ) : null}
          </Stack>
        ))}
      </Stack>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
        {editable ? (
          <Button
            size="small"
            startIcon={<Plus size={15} />}
            sx={{ textTransform: 'none' }}
            onClick={() => save([...items, { id: iaId('item'), text: '' }])}
          >
            Add item
          </Button>
        ) : null}
        <TextField
          select
          size="small"
          label="Answer style"
          value={String(attrs.style ?? 'boxes')}
          disabled={!editable}
          onChange={(event) => save(items, { style: event.target.value })}
          sx={{ width: 150 }}
        >
          <MenuItem value="boxes">Boxes</MenuItem>
          <MenuItem value="numbers">Numbered lines</MenuItem>
        </TextField>
      </Stack>
    </Box>
  )
}