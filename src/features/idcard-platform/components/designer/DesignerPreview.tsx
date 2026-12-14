import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography,
} from '@mui/material'
import CardDesignRenderer from '../../../id-cards/components/CardDesignRenderer'
import {
  DESIGN_PERSONAS, DESIGN_PREVIEW_CARD, DESIGN_PREVIEW_INSTITUTION,
} from '../../../id-cards/design/sampleData'
import type { BlueprintFormValues } from '../../types'
import type { DesignSide } from '../../../id-cards/design/types'
import { formToPreviewTemplate } from '../../utils/blueprintForm'

interface Props {
  open: boolean
  onClose: () => void
  form: BlueprintFormValues
  personaId: string
  onPersonaChange: (id: string) => void
}

export default function DesignerPreview({
  open, onClose, form, personaId, onPersonaChange,
}: Props) {
  const design = form.design
  const persona = DESIGN_PERSONAS.find((item) => item.id === personaId) ?? DESIGN_PERSONAS[0]
  const template = formToPreviewTemplate(form)
  const previewSides: DesignSide[] = design?.meta.card_style === 'FRONT' ? ['front'] : ['front', 'back']

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Template preview</DialogTitle>
      <DialogContent dividers>
        {!design ? (
          <Typography color="text.secondary">This template has no data-driven design yet.</Typography>
        ) : (
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {DESIGN_PERSONAS.map((item) => (
                <Chip
                  key={item.id}
                  label={item.label}
                  color={item.id === persona.id ? 'primary' : 'default'}
                  variant={item.id === persona.id ? 'filled' : 'outlined'}
                  onClick={() => onPersonaChange(item.id)}
                  size="small"
                />
              ))}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {persona.hint} · values are sample data; real records are only used at the institution step.
            </Typography>
            <Box
              sx={{
                display: 'flex',
                flexDirection: design.orientation === 'LANDSCAPE' ? 'column' : 'row',
                alignItems: 'center',
                gap: 3,
                flexWrap: 'wrap',
                justifyContent: 'center',
              }}
            >
              {previewSides.map((side) => (
                <Box key={side} sx={{ width: design.orientation === 'LANDSCAPE' ? 340 : 260 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 1 }}>
                    {side}
                  </Typography>
                  <CardDesignRenderer
                    side={side}
                    card={DESIGN_PREVIEW_CARD}
                    person={persona.person}
                    template={template}
                    institution={DESIGN_PREVIEW_INSTITUTION}
                    design={design}
                    qrValue={DESIGN_PREVIEW_CARD.verificationRef}
                  />
                </Box>
              ))}
            </Box>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ textTransform: 'none' }}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}
