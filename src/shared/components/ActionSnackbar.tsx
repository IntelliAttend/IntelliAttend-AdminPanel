import { Alert, Snackbar } from '@mui/material'

export interface SnackbarMessage {
  message: string
  severity: 'success' | 'error' | 'info' | 'warning'
}

/**
 * The one snackbar every feature uses.
 *
 * Every page in this console reports the same way: a filled alert in the
 * bottom-right, gone after four seconds. Keeping it in one place means the
 * behaviour is identical everywhere, and a page only has to hold the message.
 */
export default function ActionSnackbar({
  snack,
  onClose,
}: {
  snack: SnackbarMessage | null
  onClose: () => void
}) {
  return (
    <Snackbar
      open={Boolean(snack)}
      autoHideDuration={4000}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
    >
      {snack ? (
        <Alert severity={snack.severity} onClose={onClose} variant="filled">
          {snack.message}
        </Alert>
      ) : undefined}
    </Snackbar>
  )
}
