import { useMemo, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { AlertTriangle, BellRing, CheckCircle2, CircleHelp, Eye, EyeOff, Info, KeyRound, Monitor, Send, ShieldCheck, Trash2 } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { SmartboardPreview } from '../../smartboards/components/SmartboardPreview'
import {
  useDeleteFacultyPin,
  useFacultyPinStatus,
  useFacultySmartBoards,
  useSendFacultySmartBoardNotification,
  useSetFacultyPin,
} from '../hooks/useFaculty'

const PIN_LENGTH = 6
const PIN_RE = /^\d{6}$/

type PinBoxesProps = {
  value: string
  onChange: (next: string) => void
  masked: boolean
  label: string
  error?: boolean
  disabled?: boolean
}

function PinBoxes({ value, onChange, masked, label, error, disabled }: PinBoxesProps) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const chars = Array.from({ length: PIN_LENGTH }, (_, i) => value[i] ?? '')
  const focusIndex = (i: number) => refs.current[Math.max(0, Math.min(PIN_LENGTH - 1, i))]?.focus()

  const setChar = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1)
    const next = chars.slice()
    next[i] = digit
    onChange(next.join('').slice(0, PIN_LENGTH))
    if (digit && i < PIN_LENGTH - 1) focusIndex(i + 1)
  }

  const borderColor = error
    ? alpha(theme.palette.error.main, 0.75)
    : isDark ? alpha('#fff', 0.18) : alpha('#0f172a', 0.16)
  const idleBg = isDark ? alpha('#fff', 0.045) : alpha('#0f172a', 0.035)

  return (
    <Box sx={{ minWidth: 0, width: '100%' }}>
      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary', mb: 1 }}>
        {label}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${PIN_LENGTH}, minmax(0, 1fr))`, gap: { xs: 0.75, sm: 1 } }}>
        {chars.map((ch, i) => (
          <Box
            key={i}
            component="input"
            ref={(el: HTMLInputElement | null) => { refs.current[i] = el }}
            value={masked && ch ? '•' : ch}
            inputMode="numeric"
            autoComplete="one-time-code"
            disabled={disabled}
            aria-label={`${label} digit ${i + 1}`}
            placeholder="·"
            onChange={(e) => setChar(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace') {
                e.preventDefault()
                if (chars[i]) setChar(i, '')
                else if (i > 0) { focusIndex(i - 1); const next = chars.slice(); next[i - 1] = ''; onChange(next.join('')) }
              } else if (e.key === 'ArrowLeft') { e.preventDefault(); focusIndex(i - 1) }
              else if (e.key === 'ArrowRight') { e.preventDefault(); focusIndex(i + 1) }
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, PIN_LENGTH)
              if (!text) return
              e.preventDefault()
              const next = chars.slice()
              for (let j = 0; j < PIN_LENGTH; j++) next[j] = text[j] ?? next[j] ?? ''
              onChange(next.join('').slice(0, PIN_LENGTH))
              focusIndex(Math.min(text.length, PIN_LENGTH - 1))
            }}
            onFocus={(e) => e.currentTarget.select()}
            sx={{
              width: '100%',
              aspectRatio: '1 / 1.18',
              minHeight: { xs: 48, sm: 56 },
              borderRadius: { xs: 1.75, sm: 2.25 },
              border: '1.5px solid',
              borderColor,
              bgcolor: ch ? (isDark ? alpha(theme.palette.primary.main, 0.12) : alpha(theme.palette.primary.main, 0.06)) : idleBg,
              color: 'text.primary',
              textAlign: 'center',
              fontSize: { xs: '1.2rem', sm: '1.45rem' },
              fontWeight: 700,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              outline: 'none',
              transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease, transform 140ms ease',
              '&::placeholder': { color: isDark ? alpha('#fff', 0.22) : alpha('#0f172a', 0.22), opacity: 1 },
              '&:hover:not(:disabled)': {
                borderColor: error ? theme.palette.error.main : alpha(theme.palette.primary.main, 0.5),
                bgcolor: ch ? (isDark ? alpha(theme.palette.primary.main, 0.14) : alpha(theme.palette.primary.main, 0.08)) : (isDark ? alpha('#fff', 0.06) : alpha('#0f172a', 0.045)),
              },
              '&:focus': {
                borderColor: error ? theme.palette.error.main : theme.palette.primary.main,
                boxShadow: `0 0 0 4px ${alpha(error ? theme.palette.error.main : theme.palette.primary.main, 0.14)}`,
                bgcolor: isDark ? alpha(theme.palette.primary.main, 0.16) : '#fff',
                transform: 'translateY(-1px)',
              },
              '&:disabled': { opacity: 0.45, cursor: 'not-allowed' },
            }}
          />
        ))}
      </Box>
    </Box>
  )
}

export default function FacultyPin() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const brandTeal = '#0d9488'

  const { data: status, isLoading, isError } = useFacultyPinStatus()
  const setPin = useSetFacultyPin()
  const deletePin = useDeleteFacultyPin()
  const { data: boardsData, isLoading: boardsLoading } = useFacultySmartBoards()
  const sendNotification = useSendFacultySmartBoardNotification()

  const [pin, setPinValue] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [masked, setMasked] = useState(true)
  const [editing, setEditing] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [localSuccess, setLocalSuccess] = useState<string | null>(null)

  const [notifTitle, setNotifTitle] = useState('')
  const [notifBody, setNotifBody] = useState('')
  const [notifPriority, setNotifPriority] = useState<'P1' | 'P2' | 'P3'>('P2')
  const [notifDuration, setNotifDuration] = useState<number>(30)
  const [selectedBoardIds, setSelectedBoardIds] = useState<string[]>([])
  const [notifError, setNotifError] = useState<string | null>(null)
  const [notifSuccess, setNotifSuccess] = useState<string | null>(null)
  const [userTouchedBoards, setUserTouchedBoards] = useState(false)

  const busy = setPin.isPending || deletePin.isPending
  const hasPin = !!status?.has_pin
  const pinValid = PIN_RE.test(pin)
  const confirmValid = PIN_RE.test(confirmPin)
  const mismatch = confirmPin.length > 0 && pin !== confirmPin
  const canSave = !busy && pinValid && confirmValid && pin === confirmPin
  const showForm = !hasPin || editing

  const resetMessages = () => { setLocalError(null); setLocalSuccess(null) }
  const resetForm = () => { setPinValue(''); setConfirmPin(''); setMasked(true) }

  const handleSetPin = async () => {
    resetMessages()
    if (!pinValid) return setLocalError('Enter a 6-digit PIN.')
    if (pin !== confirmPin) return setLocalError('PIN confirmation does not match.')
    try {
      const result = await setPin.mutateAsync({ pin, confirm_pin: confirmPin })
      resetForm()
      setEditing(false)
      setLocalSuccess(
        result?.pin
          ? `PIN saved: ${result.pin} — save it now, it cannot be shown again.`
          : hasPin ? 'PIN changed successfully.' : 'PIN created successfully.',
      )
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: { message?: string }; message?: string } }; message?: string }
      setLocalError(e.response?.data?.detail?.message || e.response?.data?.message || e.message || 'Failed to save PIN.')
    }
  }

  const handleDelete = async () => {
    resetMessages()
    try {
      await deletePin.mutateAsync()
      setDeleteOpen(false)
      resetForm()
      setEditing(true)
      setLocalSuccess('PIN revoked. Create a new PIN to continue.')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: { message?: string }; message?: string } }; message?: string }
      setLocalError(e.response?.data?.detail?.message || e.response?.data?.message || e.message || 'Failed to revoke PIN.')
    }
  }

  const boards = useMemo(() => boardsData?.boards ?? [], [boardsData])
  const notifyPriorities: Array<{ value: 'P1' | 'P2' | 'P3'; label: string; color: string }> = [
    { value: 'P1', label: 'Alert', color: '#d97706' },
    { value: 'P2', label: 'Notice', color: brandTeal },
    { value: 'P3', label: 'Info', color: '#0284c7' },
  ]
  const effectiveSelectedBoardIds = userTouchedBoards ? selectedBoardIds : boards.map((b) => b.board_id)

  const toggleBoard = (boardId: string) => {
    const base = userTouchedBoards ? selectedBoardIds : boards.map((b) => b.board_id)
    setUserTouchedBoards(true)
    setSelectedBoardIds(base.includes(boardId) ? base.filter((id) => id !== boardId) : [...base, boardId])
  }

  const toggleAllBoards = () => {
    setUserTouchedBoards(true)
    setSelectedBoardIds(effectiveSelectedBoardIds.length === boards.length ? [] : boards.map((b) => b.board_id))
  }

  const handleSendNotification = async () => {
    setNotifError(null)
    setNotifSuccess(null)
    const title = notifTitle.trim()
    const body = notifBody.trim()
    if (!title || !body) { setNotifError('Title and message are required.'); return }
    if (effectiveSelectedBoardIds.length === 0) { setNotifError('Select at least one SmartBoard.'); return }
    try {
      const res = await sendNotification.mutateAsync({
        title,
        body,
        priority: notifPriority,
        target_board_ids: effectiveSelectedBoardIds,
        duration_seconds: notifDuration,
      })
      setNotifSuccess(`Sent to ${res.sent_count} board${res.sent_count === 1 ? '' : 's'} (${res.ws_delivered_count} live, ${res.rest_fallback_count} queued).`)
      setNotifTitle('')
      setNotifBody('')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string | { message?: string } } }; message?: string }
      const detail = e.response?.data?.detail
      setNotifError(typeof detail === 'string' ? detail : detail?.message || (err as Error)?.message || 'Failed to send notification.')
    }
  }

  return (
    <Box sx={{ px: { xs: 2, sm: 3, md: 3.5 }, py: { xs: 2.5, md: 3.5 }, width: '100%' }}>
      <Reveal>
        <Stack spacing={2.5}>
          <Box>
            <Typography sx={{ fontWeight: 760, letterSpacing: '-0.025em', fontSize: { xs: '1.6rem', sm: '2rem' }, lineHeight: 1.1 }}>
              My SmartBoard
            </Typography>
            <Typography sx={{ mt: 0.75, color: 'text.secondary', fontSize: '0.92rem', lineHeight: 1.6 }}>
              Manage your SmartBoard PIN and send notifications to your assigned classrooms.
            </Typography>
          </Box>

          <Stack spacing={2.5}>
          <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: border, bgcolor: isDark ? alpha('#fff', 0.02) : '#fff', boxShadow: 'none' }}>
            <Box sx={{ p: { xs: 2.25, sm: 3 } }}>
              <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ mb: 2.5 }}>
                <Box sx={{ width: 40, height: 40, borderRadius: 2.5, display: 'grid', placeItems: 'center', flexShrink: 0, bgcolor: alpha(brandTeal, isDark ? 0.16 : 0.1), color: brandTeal }}>
                  <BellRing size={19} />
                </Box>
                <Box minWidth={0}>
                  <Typography sx={{ fontWeight: 700, fontSize: { xs: '1.02rem', sm: '1.12rem' }, lineHeight: 1.2 }}>Send Notification</Typography>
                </Box>
              </Stack>

              {notifError && <Alert severity="error" onClose={() => setNotifError(null)} sx={{ borderRadius: 2, mb: 2 }}>{notifError}</Alert>}
              {notifSuccess && <Alert severity="success" onClose={() => setNotifSuccess(null)} sx={{ borderRadius: 2, mb: 2 }}>{notifSuccess}</Alert>}

              {boardsLoading ? (
                <Box sx={{ py: 4, display: 'grid', placeItems: 'center' }}><CircularProgress size={22} sx={{ color: brandTeal }} /></Box>
              ) : boards.length === 0 ? (
                <Alert severity="info" sx={{ borderRadius: 2 }}>No SmartBoards found for your assigned classrooms.</Alert>
              ) : (
                <Grid container spacing={{ xs: 1.5, md: 2 }} alignItems="flex-start">
                  <Grid size={{ xs: 12, md: 7 }}>
                    <Stack spacing={2}>
                      <Card sx={{ p: 1.5, borderRadius: 2, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? alpha('#fff', 0.015) : '#fafafa' }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                          Broadcast Priority Level
                        </Typography>
                        <Grid container spacing={1.25}>
                          {notifyPriorities.map((tier) => {
                            const isSelected = notifPriority === tier.value
                            const Icon = tier.value === 'P1' ? AlertTriangle : tier.value === 'P2' ? BellRing : Info
                            return (
                              <Grid key={tier.value} size={{ xs: 4 }}>
                                <Box
                                  role="button"
                                  tabIndex={0}
                                  aria-pressed={isSelected}
                                  onClick={() => setNotifPriority(tier.value)}
                                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setNotifPriority(tier.value) } }}
                                  sx={{
                                    position: 'relative', p: 1.5, height: '100%', cursor: 'pointer', userSelect: 'none',
                                    borderRadius: 2, border: '1.5px solid', borderColor: isSelected ? tier.color : border,
                                    bgcolor: isSelected ? alpha(tier.color, isDark ? 0.14 : 0.07) : (isDark ? alpha('#fff', 0.02) : '#fff'),
                                    boxShadow: isSelected ? `0 10px 22px -16px ${alpha(tier.color, 0.9)}, inset 0 0 0 1px ${alpha(tier.color, 0.22)}` : 'none',
                                    transform: isSelected ? 'translateY(-1px)' : 'none',
                                    transition: 'all 0.18s ease', outline: 'none',
                                    '&:hover': { borderColor: tier.color, transform: 'translateY(-1px)' },
                                    '&:focus-visible': { boxShadow: `0 0 0 3px ${alpha(tier.color, 0.28)}` },
                                  }}
                                >
                                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
                                    <Box sx={{ width: 26, height: 26, borderRadius: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(tier.color, isSelected ? 0.16 : 0.08), border: '1px solid', borderColor: alpha(tier.color, isSelected ? 0.35 : 0.14), color: isSelected ? tier.color : 'text.secondary' }}>
                                      <Icon size={14} />
                                    </Box>
                                    {isSelected && <CheckCircle2 size={14} color={tier.color} />}
                                  </Box>
                                  <Typography sx={{ fontWeight: isSelected ? 700 : 600, fontSize: '0.74rem', lineHeight: 1.2, color: isSelected ? tier.color : 'text.primary' }}>
                                    {tier.label}
                                  </Typography>
                                </Box>
                              </Grid>
                            )
                          })}
                        </Grid>
                      </Card>

                      <Card sx={{ p: 1.5, borderRadius: 2, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? alpha('#fff', 0.015) : '#fafafa' }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                          Message Content
                        </Typography>
                        <Stack spacing={1.5}>
                          <TextField label="Broadcast Title" fullWidth size="small" required value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder="e.g. Schedule adjustment announcement" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }} />
                          <TextField label="Message Body" fullWidth required multiline rows={4} value={notifBody} onChange={(e) => setNotifBody(e.target.value)} placeholder="Message shown on classroom SmartBoard displays..." slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }} />
                          <TextField label="Duration (seconds)" type="number" size="small" value={notifDuration} onChange={(e) => setNotifDuration(Math.max(5, Math.min(300, Number(e.target.value) || 30)))} inputProps={{ min: 5, max: 300 }} sx={{ maxWidth: 220 }} slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }} />
                        </Stack>
                      </Card>
                    </Stack>
                  </Grid>

                  <Grid size={{ xs: 12, md: 5 }}>
                    <Stack spacing={2}>
                      <SmartboardPreview priority={notifPriority} title={notifTitle} body={notifBody} durationSeconds={notifDuration} onDismiss={() => {}} />

                      <Card sx={{ p: 1.5, borderRadius: 2, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? alpha('#fff', 0.015) : '#fafafa' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                            Target SmartBoards
                          </Typography>
                          <Chip icon={<Monitor size={12} />} label={`${effectiveSelectedBoardIds.length} selected`} size="small" sx={{ height: 22, fontSize: '0.66rem', fontWeight: 700, bgcolor: alpha(brandTeal, isDark ? 0.16 : 0.08), color: brandTeal, border: '1px solid', borderColor: alpha(brandTeal, 0.22), '& .MuiChip-icon': { color: brandTeal, ml: 0.75 } }} />
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1, ml: -0.5 }}>
                          <Checkbox
                            size="small"
                            checked={boards.length > 0 && effectiveSelectedBoardIds.length === boards.length}
                            indeterminate={effectiveSelectedBoardIds.length > 0 && effectiveSelectedBoardIds.length < boards.length}
                            onChange={toggleAllBoards}
                            sx={{ color: 'text.secondary', '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: brandTeal }, p: 0.5 }}
                          />
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, cursor: 'pointer' }} onClick={toggleAllBoards}>
                            Select all
                          </Typography>
                        </Box>
                        <Stack spacing={0.75}>
                          {boards.map((b) => {
                            const selected = effectiveSelectedBoardIds.includes(b.board_id)
                            const label = [b.room_number ? `Room ${b.room_number}` : null, b.building || null].filter(Boolean).join(' · ') || b.device_name || b.board_id
                            const sub = [b.device_name, b.course_codes.join(', ')].filter(Boolean).join(' · ')
                            return (
                              <Box key={b.board_id} onClick={() => toggleBoard(b.board_id)} sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid', borderColor: selected ? alpha(brandTeal, 0.35) : border, bgcolor: selected ? alpha(brandTeal, isDark ? 0.12 : 0.05) : 'transparent', cursor: 'pointer', transition: 'all 0.15s ease', '&:hover': { borderColor: alpha(brandTeal, 0.4) } }}>
                                <Stack direction="row" spacing={1} alignItems="center">
                                  <Box sx={{ width: 18, height: 18, borderRadius: 0.75, border: '1.5px solid', borderColor: selected ? brandTeal : 'text.disabled', bgcolor: selected ? brandTeal : 'transparent', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                                    {selected && <CheckCircle2 size={12} color="#fff" />}
                                  </Box>
                                  <Box minWidth={0}>
                                    <Typography sx={{ fontSize: '0.8rem', fontWeight: 650, lineHeight: 1.3, color: selected ? 'text.primary' : 'text.secondary' }} noWrap>{label}</Typography>
                                    {sub && <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{sub}</Typography>}
                                  </Box>
                                </Stack>
                              </Box>
                            )
                          })}
                        </Stack>
                      </Card>

                      <Button
                        fullWidth
                        variant="contained"
                        onClick={handleSendNotification}
                        disabled={sendNotification.isPending || effectiveSelectedBoardIds.length === 0 || !notifTitle.trim() || !notifBody.trim()}
                        startIcon={sendNotification.isPending ? <CircularProgress size={16} color="inherit" /> : <Send size={16} />}
                        sx={{ textTransform: 'none', borderRadius: 2, minHeight: 46, px: 2.5, fontWeight: 700, bgcolor: brandTeal, boxShadow: 'none', '&:hover': { bgcolor: '#0f766e', boxShadow: 'none' }, '&.Mui-disabled': { bgcolor: isDark ? alpha('#fff', 0.08) : alpha('#0f172a', 0.08) } }}
                      >
                        {sendNotification.isPending ? 'Sending...' : 'Send Notification'}
                      </Button>
                    </Stack>
                  </Grid>
                </Grid>
              )}
            </Box>
          </Card>
          <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: border, bgcolor: isDark ? alpha('#fff', 0.02) : '#fff', boxShadow: 'none', overflow: 'hidden' }}>
            <Stack spacing={0}>
              <Box sx={{ px: { xs: 1.5, sm: 2 }, pt: { xs: 1.5, sm: 2 }, pb: { xs: 1, sm: 1.5 } }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
                  <Stack direction="row" spacing={1.5} alignItems="flex-start" minWidth={0}>
                    <Box sx={{ width: 42, height: 42, borderRadius: 2.5, display: 'grid', placeItems: 'center', flexShrink: 0, bgcolor: alpha(brandTeal, isDark ? 0.16 : 0.1), color: brandTeal }}>
                      <KeyRound size={20} />
                    </Box>
                    <Box minWidth={0}>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <Typography sx={{ fontWeight: 700, fontSize: { xs: '1.05rem', sm: '1.15rem' }, lineHeight: 1.2 }}>SmartBoard PIN</Typography>
                        <Tooltip
                          placement="right"
                          arrow
                          title={
                            <Box sx={{ p: 0.25 }}>
                              <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, mb: 0.5 }}>Security</Typography>
                              <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.6 }}>
                                6-digit private PIN. Verified with salted PBKDF2 hash. Never stored or logged in plaintext. Only you can create, change, or revoke it.
                              </Typography>
                            </Box>
                          }
                        >
                          <IconButton size="small" aria-label="PIN security info" sx={{ color: 'text.secondary', mt: -0.25 }}>
                            <CircleHelp size={17} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                      <Typography sx={{ mt: 0.35, color: 'text.secondary', fontSize: '0.84rem', lineHeight: 1.5 }}>
                        Use this PIN to start your class on the SmartBoard.
                      </Typography>
                    </Box>
                  </Stack>

                  {hasPin && !isLoading && (
                    <Chip
                      size="small"
                      label="Active"
                      sx={{ fontWeight: 700, fontSize: '0.7rem', height: 24, flexShrink: 0, bgcolor: alpha('#22c55e', isDark ? 0.16 : 0.1), color: isDark ? '#4ade80' : '#16a34a', border: '1px solid', borderColor: alpha('#22c55e', isDark ? 0.22 : 0.18) }}
                    />
                  )}
                </Stack>
              </Box>

              <Box sx={{ px: { xs: 2.25, sm: 3 }, pb: { xs: 2.25, sm: 3 } }}>
                <Stack spacing={2.25}>
                  {localError && <Alert severity="error" onClose={() => setLocalError(null)} sx={{ borderRadius: 2 }}>{localError}</Alert>}
                  {localSuccess && <Alert severity="success" onClose={() => setLocalSuccess(null)} sx={{ borderRadius: 2 }}>{localSuccess}</Alert>}

                  {isLoading ? (
                    <Box sx={{ py: 4, display: 'grid', placeItems: 'center' }}><CircularProgress size={24} sx={{ color: brandTeal }} /></Box>
                  ) : isError ? (
                    <Alert severity="error" sx={{ borderRadius: 2 }}>Could not load PIN status.</Alert>
                  ) : (
                    <>
                      <Box sx={{ px: 2, py: 1.5, borderRadius: 2.5, border: '1px solid', borderColor: isDark ? alpha('#fff', 0.06) : alpha('#0f172a', 0.06), bgcolor: isDark ? alpha('#fff', 0.025) : alpha('#0f172a', 0.018) }}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between">
                          <Stack direction="row" spacing={1.25} alignItems="center" minWidth={0}>
                            <Box sx={{ width: 36, height: 36, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: hasPin ? alpha(brandTeal, isDark ? 0.14 : 0.08) : (isDark ? alpha('#fff', 0.05) : alpha('#0f172a', 0.04)), color: hasPin ? brandTeal : 'text.secondary', flexShrink: 0 }}>
                              <ShieldCheck size={18} />
                            </Box>
                            <Box minWidth={0}>
                              <Typography sx={{ fontSize: '0.875rem', fontWeight: 650, lineHeight: 1.3 }}>{hasPin ? 'PIN is active' : 'No PIN set'}</Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.4 }}>{hasPin ? 'Change or revoke it anytime.' : 'Create a PIN to start classes on SmartBoard.'}</Typography>
                            </Box>
                          </Stack>

                          <Stack direction="row" spacing={1} sx={{ width: { xs: '100%', sm: 'auto' } }}>
                            {hasPin && !editing && (
                              <Button variant="contained" onClick={() => { resetMessages(); resetForm(); setEditing(true) }} disabled={busy} sx={{ textTransform: 'none', borderRadius: 2, minHeight: 40, px: 2, flex: { xs: 1, sm: 'unset' }, bgcolor: brandTeal, boxShadow: 'none', fontWeight: 650, '&:hover': { bgcolor: '#0f766e', boxShadow: 'none' } }}>
                                Change PIN
                              </Button>
                            )}
                            {hasPin && (
                              <Button color="error" variant="outlined" onClick={() => setDeleteOpen(true)} disabled={busy} startIcon={<Trash2 size={15} />} sx={{ textTransform: 'none', borderRadius: 2, minHeight: 40, px: 1.75, flex: { xs: 1, sm: 'unset' } }}>
                                Revoke
                              </Button>
                            )}
                          </Stack>
                        </Stack>
                      </Box>

                      {showForm && (
                        <Stack spacing={2.25}>
                          <Stack spacing={2}>
                            <PinBoxes value={pin} onChange={setPinValue} masked={masked} label="New PIN" disabled={busy} />
                            <PinBoxes value={confirmPin} onChange={setConfirmPin} masked={masked} label="Confirm PIN" error={mismatch} disabled={busy} />
                          </Stack>

                          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} justifyContent="space-between" alignItems={{ sm: 'center' }}>
                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: { xs: '100%', sm: 'auto' } }}>
                              <Button variant="contained" onClick={handleSetPin} disabled={!canSave} startIcon={setPin.isPending ? <CircularProgress size={16} color="inherit" /> : <ShieldCheck size={16} />} sx={{ textTransform: 'none', borderRadius: 2, minHeight: 44, px: 2.5, fontWeight: 650, bgcolor: brandTeal, boxShadow: 'none', '&:hover': { bgcolor: '#0f766e', boxShadow: 'none' }, '&.Mui-disabled': { bgcolor: isDark ? alpha('#fff', 0.08) : alpha('#0f172a', 0.08) } }}>
                                {hasPin ? 'Save new PIN' : 'Create PIN'}
                              </Button>
                              <Button variant="text" onClick={() => setMasked((m) => !m)} startIcon={masked ? <Eye size={16} /> : <EyeOff size={16} />} sx={{ textTransform: 'none', borderRadius: 2, minHeight: 44, color: 'text.secondary', px: 1.5 }}>
                                {masked ? 'Show digits' : 'Hide digits'}
                              </Button>
                              {hasPin && editing && (
                                <Button variant="text" onClick={() => { resetForm(); setEditing(false); resetMessages() }} disabled={busy} sx={{ textTransform: 'none', borderRadius: 2, minHeight: 44, color: 'text.secondary' }}>
                                  Cancel
                                </Button>
                              )}
                              {!hasPin && (pin.length > 0 || confirmPin.length > 0) && (
                                <Button variant="text" onClick={() => { resetForm(); resetMessages() }} disabled={busy} sx={{ textTransform: 'none', borderRadius: 2, minHeight: 44, color: 'text.secondary' }}>
                                  Clear
                                </Button>
                              )}
                            </Stack>
                            <Typography variant="caption" sx={{ fontWeight: 600, color: mismatch ? 'error.main' : (pinValid && confirmValid && pin === confirmPin ? 'success.main' : 'text.secondary'), px: { xs: 0.25, sm: 0 } }}>
                              {mismatch ? 'PINs do not match' : pinValid && confirmValid && pin === confirmPin ? 'PINs match' : 'Enter 6 digits in both fields'}
                            </Typography>
                          </Stack>
                        </Stack>
                      )}
                    </>
                  )}
                </Stack>
              </Box>
            </Stack>
          </Card>
          </Stack>
        </Stack>
      </Reveal>

      <Dialog open={deleteOpen} onClose={() => !busy && setDeleteOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3, m: 2 } }}>
        <DialogTitle sx={{ fontWeight: 680, pb: 1 }}>Revoke PIN?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
            This will remove your current PIN. You’ll need to create a new one before using PIN on the SmartBoard.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setDeleteOpen(false)} disabled={busy} sx={{ textTransform: 'none', minHeight: 42 }}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDelete} disabled={busy} startIcon={deletePin.isPending ? <CircularProgress size={16} color="inherit" /> : undefined} sx={{ textTransform: 'none', borderRadius: 2, minHeight: 42, boxShadow: 'none' }}>
            Revoke PIN
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
