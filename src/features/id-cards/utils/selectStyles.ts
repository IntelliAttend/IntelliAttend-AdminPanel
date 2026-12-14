const flatSelectStyle = {
  height: 36,
  borderRadius: 2,
  fontSize: '0.8rem',
  bgcolor: 'background.paper',
  border: '1px solid',
  borderColor: 'divider',
  '& fieldset': { border: 'none' },
  '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' },
} as const

/** For <TextField select ... /> — sx lands on the FormControl root. */
export const compactSelectSx = {
  minWidth: 150,
  '& .MuiInputBase-root': flatSelectStyle,
  '& .MuiSelect-select': { fontSize: '0.8rem' },
} as const

/** For a bare <Select ... /> — sx lands on the input root itself. */
export const compactBareSelectSx = {
  minWidth: 150,
  ...flatSelectStyle,
} as const

export const compactMenuItemSx = { fontSize: '0.8rem' } as const
