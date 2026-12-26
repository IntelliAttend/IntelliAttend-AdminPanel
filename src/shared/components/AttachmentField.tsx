/** Reusable attachment picker. Uploads are deferred to the parent form. */
import { useRef } from 'react'
import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import { Paperclip, Trash2 } from 'lucide-react'

const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(1)} ${units[unit]}`
}

export default function AttachmentField({
  files,
  onFilesChange,
  label = 'Attachments',
  accept = '.pdf,.jpg,.jpeg,.png',
  maxBytes = 10 * 1024 * 1024,
  disabled = false,
}: {
  files: File[]
  onFilesChange: (next: File[]) => void
  label?: string
  accept?: string
  maxBytes?: number
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  const addFiles = (picked: FileList | null) => {
    if (!picked) return
    const accepted = Array.from(picked).filter(
      (file) => file.size > 0 && file.size <= maxBytes
    )
    onFilesChange([...files, ...accepted].slice(0, 5))
  }

  return (
    <Box>
      <Typography
        variant="caption"
        sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75, fontSize: '0.72rem' }}
      >
        {label}
      </Typography>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
        <Button
          size="small"
          variant="outlined"
          disabled={disabled || files.length >= 5}
          startIcon={<Paperclip size={16} />}
          onClick={() => inputRef.current?.click()}
          sx={{ fontSize: '0.75rem', textTransform: 'none' }}
        >
          Add files
        </Button>
        <input
          ref={inputRef}
          type="file"
          hidden
          multiple
          accept={accept}
          onChange={(event) => {
            addFiles(event.target.files)
            event.target.value = ''
          }}
        />
        {files.map((file, index) => (
          <Chip
            key={`${file.name}-${index}`}
            size="small"
            label={`${file.name} (${formatSize(file.size)})`}
            onDelete={() => onFilesChange(files.filter((_, i) => i !== index))}
            deleteIcon={<Trash2 size={14} />}
            sx={{ maxWidth: 260 }}
          />
        ))}
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
        Up to 5 files, {formatSize(maxBytes)} each. Stored securely on the server.
      </Typography>
    </Box>
  )
}
