import { Box, Button, IconButton, MenuItem, Paper, TextField, Tooltip } from '@mui/material'
import { Plus, Trash2 } from 'lucide-react'

export interface LineFieldDef {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select'
  options?: { value: string; label: string }[]
  required?: boolean
}

interface DocumentLineEditorProps<T extends Record<string, unknown>> {
  lines: T[]
  fields: LineFieldDef[]
  defaults: T
  onChange: (lines: T[]) => void
  addLabel?: string
}

export default function DocumentLineEditor<T extends Record<string, unknown>>({
  lines,
  fields,
  defaults,
  onChange,
  addLabel = 'Add line',
}: DocumentLineEditorProps<T>) {
  const update = (index: number, name: string, value: string) =>
    onChange(
      lines.map((line, lineIndex) =>
        lineIndex === index ? ({ ...line, [name]: value } as T) : line
      )
    )

  const remove = (index: number) => onChange(lines.filter((_, lineIndex) => lineIndex !== index))

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {lines.map((line, index) => (
        <Paper key={index} variant="outlined" sx={{ p: 1.5 }}>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: '1fr', sm: `repeat(${fields.length}, minmax(110px, 1fr)) 40px` },
              alignItems: 'center',
            }}
          >
            {fields.map((field) => {
              const value = line[field.name]
              if (field.type === 'select') {
                return (
                  <TextField
                    key={field.name}
                    select
                    fullWidth
                    size="small"
                    label={field.label}
                    value={value === undefined || value === null ? '' : String(value)}
                    onChange={(event) => update(index, field.name, event.target.value)}
                  >
                    {(field.options || []).map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </TextField>
                )
              }
              return (
                <TextField
                  key={field.name}
                  fullWidth
                  size="small"
                  type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                  label={field.label}
                  value={value === undefined || value === null ? '' : String(value)}
                  onChange={(event) => update(index, field.name, event.target.value)}
                  InputLabelProps={field.type === 'date' ? { shrink: true } : undefined}
                />
              )
            })}
            <Tooltip title="Remove line">
              <span>
                <IconButton aria-label="Remove line"
                  size="small"
                  color="error"
                  onClick={() => remove(index)}
                  disabled={lines.length === 1}
                >
                  <Trash2 size={16} />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        </Paper>
      ))}
      <Button
        size="small"
        startIcon={<Plus size={14} />}
        onClick={() => onChange([...lines, { ...defaults }])}
        sx={{ alignSelf: 'flex-start' }}
      >
        {addLabel}
      </Button>
    </Box>
  )
}
