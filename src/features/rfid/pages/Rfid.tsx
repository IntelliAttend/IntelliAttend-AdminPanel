import { useMemo, useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow,
  Tabs, TextField, Typography, alpha, useTheme,
} from '@mui/material'
import {
  Radio, Link2, Package, ShieldCheck, History, RefreshCw, RotateCcw,
  Plus, Search, ScanLine, CheckCircle2, AlertTriangle, Wifi,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Reveal } from '@shared/components/Reveal'
import { useRfidStore, useUnsupportedPolicyRoles } from '../../id-cards/api/rfidViewModel'
import {
  cardKeys, useAssignUid, useRegisterUid, useReissueCard, useSetCredentialLifecycle,
  useSetReaderStatus, useSimulateScan,
} from '../../id-cards/api/hooks'
import { errorCode, errorMessage } from '../../id-cards/api/types'
import { eligibleCardsForPerson } from '../cardEligibility'
import { buildAssignScanRequest, scanErrorView, scanResultView, toAccessDecision } from '../scanFeedback'
import StatusChip from '../../id-cards/components/StatusChip'
import type { AccessDecision, LifecycleEventMock, RfidCredentialMock } from '../../id-cards/types'

const normaliseUid = (raw: string) => raw.replace(/[^0-9a-fA-F]/g, '').toUpperCase()

const CREDENTIAL_FILTERS = ['ALL', 'IN_STOCK', 'ASSIGNED', 'BLOCKED', 'BLACKLISTED', 'RETIRED']
const EVENT_TYPES = [
  'ALL', 'RFID_REGISTERED', 'CARD_BOOKED', 'CARD_APPROVED', 'CARD_GENERATED', 'CARD_ISSUED',
  'RFID_ASSIGNED', 'RFID_ACTIVATED', 'ACCESS_GRANTED', 'ACCESS_DENIED', 'CARD_BLOCKED',
  'CARD_BLACKLISTED', 'CARD_REPLACED', 'CARD_RETIRED', 'READER_ENABLED', 'READER_DISABLED',
]

const TABS = [
  { key: 0, label: 'Assign', icon: <Link2 size={15} /> },
  { key: 1, label: 'Inventory', icon: <Package size={15} /> },
  { key: 2, label: 'Zones & Readers', icon: <Radio size={15} /> },
  { key: 3, label: 'Lifecycle Log', icon: <History size={15} /> },
] as const

export default function Rfid() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const cardBg = isDark ? '#121212' : '#ffffff'
  const brandTeal = '#0d9488'

  const queryClient = useQueryClient()
  const { store, loading: storeLoading, error: storeError } = useRfidStore()
  const unsupportedRoles = useUnsupportedPolicyRoles()
  const directory = store.people
  const registerMutation = useRegisterUid()
  const assignMutation = useAssignUid()
  const lifecycleMutation = useSetCredentialLifecycle()
  const reissueMutation = useReissueCard()
  const readerMutation = useSetReaderStatus()
  const scanMutation = useSimulateScan()
  const [tab, setTab] = useState(0)
  const [personId, setPersonId] = useState('')
  const [cardId, setCardId] = useState('')
  const [uidInput, setUidInput] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const [newUid, setNewUid] = useState('')
  const [cardType, setCardType] = useState('MIFARE 1K')
  const [inventorySearch, setInventorySearch] = useState('')
  const [inventoryFilter, setInventoryFilter] = useState('ALL')
  const [detailUid, setDetailUid] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [zoneId, setZoneId] = useState(store.zones[0]?.id ?? '')
  const [readerId, setReaderId] = useState('')
  const [scanUid, setScanUid] = useState('')
  const [decision, setDecision] = useState<AccessDecision | null>(null)
  const [logFilter, setLogFilter] = useState('ALL')
  const [isRefreshing, setIsRefreshing] = useState(false)

  const show = (text: string, error = false) => setFeedback({ text, error })
  const eligibleCards = eligibleCardsForPerson(store.cards, personId)
  const selectedCredential = store.inventory.find((item) => item.uid === detailUid)
  const selectedZone = store.zones.find((zone) => zone.id === zoneId)
  const zoneReaders = store.readers.filter((reader) => reader.zoneId === zoneId)

  const metrics = useMemo(() => ({
    total: store.inventory.length,
    active: store.assignments.filter((a) => a.status === 'ACTIVE').length,
    blocked: store.inventory.filter((i) => ['BLOCKED', 'BLACKLISTED'].includes(i.status)).length,
    accesses: store.events.filter((e) => e.type === 'ACCESS_GRANTED' || e.type === 'ACCESS_DENIED').length,
  }), [store.inventory, store.assignments, store.events])

  const METRIC_CARDS = [
    { label: 'Total Credentials', value: metrics.total, icon: <Package size={18} />, color: '#0d9488' },
    { label: 'Active Assignments', value: metrics.active, icon: <CheckCircle2 size={18} />, color: '#10b981' },
    { label: 'Blocked / Blacklisted', value: metrics.blocked, icon: <AlertTriangle size={18} />, color: '#f59e0b' },
    { label: 'Access Scans', value: metrics.accesses, icon: <ScanLine size={18} />, color: '#0284c7' },
  ]

  const filteredInventory: RfidCredentialMock[] = useMemo(() => store.inventory.filter((item) => {
    const q = inventorySearch.toLowerCase()
    const personName = directory.find((p) => p.id === item.personId)?.name ?? ''
    const matchesSearch = !q || [item.uid, item.personId ?? '', personName, item.cardId ?? '']
      .some((value) => value.toLowerCase().includes(q))
    const matchesStatus = inventoryFilter === 'ALL' || item.status === inventoryFilter
    return matchesSearch && matchesStatus
  }), [store.inventory, directory, inventorySearch, inventoryFilter])

  const filteredEvents: LifecycleEventMock[] = useMemo(() =>
    store.events.filter((event) => logFilter === 'ALL' || event.type === logFilter),
  [store.events, logFilter])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await queryClient.invalidateQueries({ queryKey: cardKeys.all })
    setIsRefreshing(false)
    show('Data reloaded from server.')
  }

  const onBind = async () => {
    const person = directory.find((item) => item.id === personId)
    if (!person?.backendRole) {
      show('Select a valid person with a backend role from the directory.', true)
      return
    }
    if (!cardId || !eligibleCards.some((card) => card.id === cardId)) {
      show('Select an issued or active card that belongs to the selected person.', true)
      setCardId('')
      return
    }
    try {
      const result = await assignMutation.mutateAsync({
        uid: uidInput,
        person_id: person.id,
        person_role: person.backendRole,
        card_id: Number(cardId),
      })
      show(`UID ${result.physical_card_id} bound and activated.`)
      setUidInput('')
    } catch (error) {
      const code = errorCode(error)
      show(
        code === 'CARD_MISMATCH'
          ? 'That card belongs to a different person. Select a card for the selected person.'
          : errorMessage(error),
        true,
      )
    }
  }

  const onSimulateReader = async () => {
    const payload = buildAssignScanRequest(zoneId, readerId, uidInput)
    if (!payload) {
      show('Choose a zone and enter a UID before scanning.', true)
      return
    }
    setDecision(null)
    try {
      const result = await scanMutation.mutateAsync(payload)
      setDecision(toAccessDecision(result, selectedZone?.name))
      const view = scanResultView(result)
      show(view.title, result.decision === 'DENY')
    } catch (error) {
      setDecision(null)
      show(scanErrorView(error), true)
    }
  }

  const onRegister = async () => {
    try {
      const result = await registerMutation.mutateAsync({ uid: newUid, technology: cardType })
      show(`RFID ${result.uid} registered.`)
      setNewUid('')
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onStatusChange = async (status: 'BLOCKED' | 'RETIRED') => {
    if (!detailUid) return
    try {
      await lifecycleMutation.mutateAsync({
        uid: detailUid,
        payload: {
          reason: reason || `Changed from admin console to ${status}`,
          target_state: status,
        },
      })
      show(`Credential is now ${status}.`)
      setReason('')
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onLost = async () => {
    if (!selectedCredential?.cardId) {
      show('This credential has no linked logical card.', true)
      return
    }
    try {
      const result = await reissueMutation.mutateAsync({
        cardId: selectedCredential.cardId,
        reason: reason || 'Reported lost from RFID console',
      })
      show(`Card blocked; replacement ${result.card_number} created.`)
      setReason('')
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onScan = async () => {
    if (!zoneId || !scanUid) {
      show('Choose a zone and enter or scan a UID.', true)
      return
    }
    setDecision(null)
    try {
      const result = await scanMutation.mutateAsync({
        zone_id: Number(zoneId),
        reader_id: readerId ? Number(readerId) : null,
        uid: scanUid,
      })
      const view: AccessDecision = {
        decision: result.decision,
        reason: result.reason,
        detail: result.reason,
        readerLabel: result.reader_label ?? undefined,
        readerDeviceUid: result.reader_device_uid ?? undefined,
        zone: selectedZone?.name,
        personId: result.person_id ?? undefined,
        cardId: result.card_id !== null ? String(result.card_id) : undefined,
      }
      setDecision(view)
      show(`${result.decision} — ${result.reason}`, result.decision === 'DENY')
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onToggleReader = async (readerId: string, current: 'ACTIVE' | 'DISABLED') => {
    setDecision(null)
    try {
      const result = await readerMutation.mutateAsync({
        readerId,
        status: current === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
      })
      show(`Reader is now ${result.status}.`)
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const fieldSx = { '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.84rem' } }
  const primaryBtn = {
    borderRadius: 2, fontSize: '0.78rem', fontWeight: 600, bgcolor: brandTeal,
    '&:hover': { bgcolor: '#0f766e' },
  }
  const outlineBtn = {
    borderRadius: 2, fontSize: '0.78rem', fontWeight: 500, borderColor: border,
    color: 'text.secondary', '&:hover': { borderColor: brandTeal, color: brandTeal },
  }
  const tableHeadSx = { bgcolor: isDark ? '#1c1c1e' : '#f8fafc' }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Page Header */}
      <Reveal as="div" delay={0.05} y={9}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
              RFID Credential Management
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
              Bind physical credentials, manage inventory, configure zone access and audit every scan.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Button
              variant="outlined" size="small" startIcon={<RefreshCw size={14} className={isRefreshing ? 'spin' : ''} />}
              onClick={handleRefresh} disabled={isRefreshing} sx={outlineBtn}
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
            <Button
              variant="outlined" size="small" startIcon={<RotateCcw size={14} />}
              onClick={() => {
                setPersonId('')
                setCardId('')
                setUidInput('')
                setNewUid('')
                setDetailUid(null)
                setDecision(null)
                setReason('')
                setInventorySearch('')
                setInventoryFilter('ALL')
                void handleRefresh()
              }}
              sx={{ ...outlineBtn, '&:hover': { borderColor: '#ef4444', color: '#ef4444' } }}
            >
              Reset View
            </Button>
            <Button
              variant="contained" size="small" startIcon={<Link2 size={15} />}
              onClick={() => setTab(0)} sx={primaryBtn}
            >
              Assign RFID
            </Button>
          </Stack>
        </Box>
      </Reveal>

      {feedback && (
        <Reveal as="div" delay={0.08} y={6}>
          <Alert
            severity={feedback.error ? 'error' : 'success'}
            onClose={() => setFeedback(null)}
            sx={{ borderRadius: 2, fontSize: '0.84rem' }}
          >
            {feedback.text}
          </Alert>
        </Reveal>
      )}

      {storeLoading && (
        <Alert severity="info" sx={{ borderRadius: 2, fontSize: '0.84rem' }}>
          Loading credentials and readers from the server…
        </Alert>
      )}
      {storeError && (
        <Alert severity="error" sx={{ borderRadius: 2, fontSize: '0.84rem' }}>
          Unable to load RFID data. Use Refresh to try again.
        </Alert>
      )}
      {unsupportedRoles.length > 0 && (
        <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.84rem' }}>
          Unsupported role values returned by the API: {unsupportedRoles.join(', ')}. They are ignored for access decisions.
        </Alert>
      )}

      {/* KPI strip */}
      <Reveal as="div" delay={0.12} y={9}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
          {METRIC_CARDS.map((m) => (
            <Card key={m.label} sx={{
              p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid',
              borderColor: border, bgcolor: cardBg, display: 'flex', alignItems: 'center', gap: 1.75,
            }}>
              <Box sx={{
                width: 38, height: 38, borderRadius: 2, bgcolor: alpha(m.color, 0.12),
                color: m.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                {m.icon}
              </Box>
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.1, mb: 0.25 }}>{m.value}</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.72rem' }}>
                  {m.label}
                </Typography>
              </Box>
            </Card>
          ))}
        </Box>
      </Reveal>

      {/* Tabs */}
      <Reveal as="div" delay={0.16} y={9}>
        <Box sx={{ borderBottom: '1px solid', borderColor: border }}>
          <Tabs
            value={tab}
            onChange={(_event, value: number) => setTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 38,
              '& .MuiTab-root': {
                textTransform: 'none', fontWeight: 500, fontSize: '0.82rem', minHeight: 38,
                py: 0.5, px: 2, color: 'text.secondary',
                '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 },
              },
              '& .MuiTabs-indicator': { height: 2, bgcolor: brandTeal },
            }}
          >
            {TABS.map((item) => (
              <Tab key={item.key} value={item.key} label={item.label} icon={item.icon} iconPosition="start" />
            ))}
          </Tabs>
        </Box>
      </Reveal>

      <Reveal as="div" delay={0.2} y={9}>
        {/* ASSIGN */}
        {tab === 0 && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
            <Card sx={{
              p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid',
              borderColor: border, bgcolor: cardBg,
            }}>
              <Typography sx={{ fontWeight: 700, mb: 2 }}>Bind a credential</Typography>
              <Stack spacing={2}>
                <TextField
                  select label="Person" value={personId}
                  onChange={(event) => {
                    setPersonId(event.target.value)
                    setCardId('')
                  }}
                  SelectProps={{ native: true }} sx={fieldSx} fullWidth
                >
                  <option value="">— select person —</option>
                  {directory.map((person) => (
                    <option key={person.id} value={person.id}>{person.name} ({person.type})</option>
                  ))}
                </TextField>
                <TextField
                  select label="Issued ID card" value={cardId} onChange={(event) => setCardId(event.target.value)}
                  SelectProps={{ native: true }} sx={fieldSx} fullWidth
                >
                  <option value="">— select issued card —</option>
                  {eligibleCards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.id} · {directory.find((p) => p.id === card.personId)?.name ?? card.personId} · {card.status}
                    </option>
                  ))}
                </TextField>
                <TextField
                  label="RFID UID" value={uidInput}
                  onChange={(event) => {
                    setUidInput(event.target.value)
                    setDecision(null)
                  }}
                  placeholder="e.g. A1B2C301" sx={fieldSx} fullWidth
                  InputProps={{
                    endAdornment: (
                      <Button
                        size="small"
                        onClick={onSimulateReader}
                        disabled={scanMutation.isPending || !zoneId || !uidInput.trim()}
                        startIcon={scanMutation.isPending
                          ? <CircularProgress size={13} color="inherit" />
                          : <ScanLine size={13} />}
                      >
                        {scanMutation.isPending ? 'Scanning…' : 'Simulate scan'}
                      </Button>
                    ),
                  }}
                />
                {decision && (
                  <Alert
                    severity={decision.decision === 'ALLOW' ? 'success' : 'error'}
                    sx={{ borderRadius: 2, fontSize: '0.8rem' }}
                  >
                    <strong>{decision.decision} · {decision.reason}</strong>
                    <Typography variant="body2" sx={{ mt: 0.4 }}>{decision.detail}</Typography>
                    {decision.readerLabel && (
                      <Typography variant="caption" display="block" sx={{ mt: 0.4 }}>
                        Reader: {decision.readerLabel} ({decision.readerDeviceUid ?? '—'})
                      </Typography>
                    )}
                  </Alert>
                )}
                <Button variant="contained" onClick={onBind} disabled={!personId || !cardId || !uidInput} sx={primaryBtn}>
                  Bind Card
                </Button>
                <Divider />
                <Typography sx={{ fontWeight: 700, fontSize: '0.86rem' }}>Register a new physical credential</Typography>
                <TextField label="New UID" value={newUid} onChange={(event) => setNewUid(event.target.value)} sx={fieldSx} fullWidth />
                <TextField
                  select label="Card type" value={cardType} onChange={(event) => setCardType(event.target.value)}
                  SelectProps={{ native: true }} sx={fieldSx} fullWidth
                >
                  <option value="MIFARE 1K">MIFARE 1K</option>
                  <option value="DESFire">DESFire</option>
                  <option value="NTAG 213">NTAG 213</option>
                </TextField>
                <Button variant="outlined" startIcon={<Plus size={14} />} onClick={onRegister} disabled={!newUid} sx={outlineBtn}>
                  Register UID
                </Button>
              </Stack>
            </Card>

            <Card sx={{
              p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid',
              borderColor: border, bgcolor: cardBg,
            }}>
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
                <Box sx={{
                  width: 36, height: 36, borderRadius: 2, bgcolor: alpha(brandTeal, 0.12),
                  color: brandTeal, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <ShieldCheck size={18} />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.92rem' }}>Assignment checks</Typography>
                  <Typography variant="caption" color="text.secondary">Validated before a UID is bound</Typography>
                </Box>
              </Stack>
              <Divider sx={{ mb: 2 }} />
              {[
                'UID exists in local inventory',
                'UID status is IN_STOCK',
                'Logical card is issued and valid',
                'UID is not assigned or blacklisted',
                'Selected person matches the logical card',
              ].map((text) => (
                <Stack key={text} direction="row" spacing={1} alignItems="center" sx={{ py: 0.65 }}>
                  <CheckCircle2 size={15} color={brandTeal} />
                  <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>{text}</Typography>
                </Stack>
              ))}
              <Divider sx={{ my: 2 }} />
              <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>
                <strong>Selected person:</strong> {directory.find((p) => p.id === personId)?.name ?? '—'}
              </Typography>
              <Typography variant="body2" sx={{ fontSize: '0.82rem', mt: 0.6 }}>
                <strong>Credential status:</strong>{' '}
                {store.inventory.find((i) => i.uid === normaliseUid(uidInput))?.status ?? '—'}
              </Typography>
            </Card>
          </Box>
        )}

        {/* INVENTORY */}
        {tab === 1 && (
          <Card sx={{
            p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid',
            borderColor: border, bgcolor: cardBg,
          }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2.5 }}>
              <TextField
                label="Search UID or person" value={inventorySearch}
                onChange={(event) => setInventorySearch(event.target.value)}
                sx={fieldSx} fullWidth
                InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 8, opacity: 0.6 }} /> }}
              />
              <TextField
                select label="Status" value={inventoryFilter}
                onChange={(event) => setInventoryFilter(event.target.value)}
                SelectProps={{ native: true }} sx={{ ...fieldSx, minWidth: 180 }}
              >
                {CREDENTIAL_FILTERS.map((status) => <option key={status} value={status}>{status}</option>)}
              </TextField>
            </Stack>
            <Table size="small">
              <TableHead>
                <TableRow sx={tableHeadSx}>
                  <TableCell sx={{ fontWeight: 700 }}>UID</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Card type</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Registered</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Assigned person</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Linked card</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredInventory.length === 0 && (
                  <TableRow><TableCell colSpan={7}>
                    <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No credentials match.</Typography>
                  </TableCell></TableRow>
                )}
                {filteredInventory.map((item) => (
                  <TableRow key={item.uid} hover>
                    <TableCell>{item.uid}</TableCell>
                    <TableCell>{item.cardType}</TableCell>
                    <TableCell>{item.registeredAt.slice(0, 10)}</TableCell>
                    <TableCell>{directory.find((p) => p.id === item.personId)?.name ?? '—'}</TableCell>
                    <TableCell>{item.cardId ?? '—'}</TableCell>
                    <TableCell><StatusChip status={item.status} /></TableCell>
                    <TableCell>
                      <Button size="small" onClick={() => setDetailUid(item.uid)} sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* ZONES & READERS */}
        {tab === 2 && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
            <Card sx={{
              p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid',
              borderColor: border, bgcolor: cardBg,
            }}>
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
                <Box sx={{
                  width: 36, height: 36, borderRadius: 2, bgcolor: alpha(brandTeal, 0.12),
                  color: brandTeal, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Wifi size={18} />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.92rem' }}>Simulated reader</Typography>
                  <Typography variant="caption" color="text.secondary">Test a UID against a zone policy</Typography>
                </Box>
              </Stack>
              <Divider sx={{ mb: 2.5 }} />
              <Stack spacing={2}>
                <TextField
                  select label="Zone" value={zoneId}
                  onChange={(event) => {
                    setZoneId(event.target.value)
                    setReaderId('')
                    setDecision(null)
                  }}
                  SelectProps={{ native: true }} sx={fieldSx} fullWidth
                >
                  <option value="">— select zone —</option>
                  {store.zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>{zone.name} ({zone.type})</option>
                  ))}
                </TextField>
                <TextField
                  select label="Reader (optional)" value={readerId}
                  onChange={(event) => {
                    setReaderId(event.target.value)
                    setDecision(null)
                  }}
                  SelectProps={{ native: true }} sx={fieldSx} fullWidth
                >
                  <option value="">— auto-select an active reader —</option>
                  {zoneReaders.map((reader) => (
                    <option key={reader.id} value={reader.id}>
                      {reader.name} · {reader.status}
                    </option>
                  ))}
                </TextField>
                <TextField
                  label="UID to scan" value={scanUid}
                  onChange={(event) => {
                    setScanUid(event.target.value)
                    setDecision(null)
                  }}
                  sx={fieldSx} fullWidth
                />
                <Button variant="contained" startIcon={<ScanLine size={15} />} onClick={onScan} sx={primaryBtn}>
                  Simulate scan
                </Button>
                {decision && (
                  <Alert severity={decision.decision === 'ALLOW' ? 'success' : 'error'} sx={{ borderRadius: 2, fontSize: '0.84rem' }}>
                    <strong>{decision.decision} · {decision.reason}</strong>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>{decision.detail}</Typography>
                    {decision.readerLabel && (
                      <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                        Reader: {decision.readerLabel} ({decision.readerDeviceUid ?? '—'})
                      </Typography>
                    )}
                  </Alert>
                )}
                {selectedZone && (
                  <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: border, bgcolor: isDark ? '#1a1a1c' : '#f8fafc' }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.86rem', mb: 0.5 }}>{selectedZone.name} policy</Typography>
                    <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>{selectedZone.policy.description}</Typography>
                    <Typography variant="body2" sx={{ fontSize: '0.82rem', mt: 0.6 }}>
                      <strong>Allowed:</strong> {selectedZone.policy.allowedPersonTypes.join(', ')}
                    </Typography>
                    <Typography variant="body2" sx={{ fontSize: '0.82rem', mt: 0.4 }}>
                      <strong>Time window:</strong> {selectedZone.policy.allowedFrom ?? 'any'} – {selectedZone.policy.allowedUntil ?? 'any'}
                    </Typography>
                  </Box>
                )}
              </Stack>
            </Card>

            <Card sx={{
              p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid',
              borderColor: border, bgcolor: cardBg,
            }}>
              <Typography sx={{ fontWeight: 700, mb: 2 }}>Readers</Typography>
              <Table size="small">
                <TableHead>
                  <TableRow sx={tableHeadSx}>
                    <TableCell sx={{ fontWeight: 700 }}>Reader</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Zone</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {store.readers.map((reader) => (
                    <TableRow key={reader.id} hover>
                      <TableCell>{reader.name}</TableCell>
                      <TableCell>{store.zones.find((zone) => zone.id === reader.zoneId)?.name ?? '—'}</TableCell>
                      <TableCell><StatusChip status={reader.status} /></TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          onClick={() => onToggleReader(reader.id, reader.status)}
                          sx={{ textTransform: 'none', fontSize: '0.74rem' }}
                        >
                          {reader.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </Box>
        )}

        {/* LIFECYCLE LOG */}
        {tab === 3 && (
          <Card sx={{
            p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid',
            borderColor: border, bgcolor: cardBg, display: 'flex', flexDirection: 'column', gap: 2.5,
          }}>
            <TextField
              select label="Event type" value={logFilter}
              onChange={(event) => setLogFilter(event.target.value)}
              SelectProps={{ native: true }} sx={{ ...fieldSx, maxWidth: 280 }}
            >
              {EVENT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </TextField>
            <Table size="small">
              <TableHead>
                <TableRow sx={tableHeadSx}>
                  {['Event', 'Date & time', 'UID', 'Person', 'Card ID', 'Zone', 'Result', 'Description'].map((head) => (
                    <TableCell key={head} sx={{ fontWeight: 700 }}>{head}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredEvents.length === 0 && (
                  <TableRow><TableCell colSpan={8}>
                    <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No events yet.</Typography>
                  </TableCell></TableRow>
                )}
                {filteredEvents.map((event) => (
                  <TableRow key={event.id} hover>
                    <TableCell>
                      <Chip size="small" label={event.type} sx={{ borderRadius: 1.5, fontSize: '0.68rem', fontWeight: 600 }} />
                    </TableCell>
                    <TableCell>{new Date(event.at).toLocaleString()}</TableCell>
                    <TableCell>{event.uid ?? '—'}</TableCell>
                    <TableCell>{event.personId ?? '—'}</TableCell>
                    <TableCell>{event.cardId ?? '—'}</TableCell>
                    <TableCell>{event.zone ?? '—'}</TableCell>
                    <TableCell><StatusChip status={event.result} /></TableCell>
                    <TableCell>{event.description}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </Reveal>

      {/* Credential detail dialog */}
      <Dialog open={Boolean(selectedCredential)} onClose={() => setDetailUid(null)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Credential details — {detailUid}
          <Typography variant="caption" color="text.secondary" display="block">
            View status and manage this physical credential
          </Typography>
        </DialogTitle>
        <Divider />
        <DialogContent dividers>
          {selectedCredential && (
            <Stack spacing={1.25}>
              <Typography variant="body2" sx={{ fontSize: '0.84rem' }}><strong>UID:</strong> {selectedCredential.uid}</Typography>
              <Typography variant="body2" sx={{ fontSize: '0.84rem' }}><strong>Type:</strong> {selectedCredential.cardType}</Typography>
              <Typography variant="body2" sx={{ fontSize: '0.84rem' }}><strong>Status:</strong> {selectedCredential.status}</Typography>
              <Typography variant="body2" sx={{ fontSize: '0.84rem' }}>
                <strong>Registered:</strong> {new Date(selectedCredential.registeredAt).toLocaleString()}
              </Typography>
              <Typography variant="body2" sx={{ fontSize: '0.84rem' }}><strong>Person:</strong> {directory.find((p) => p.id === selectedCredential.personId)?.name ?? selectedCredential.personId ?? '—'}</Typography>
              <Typography variant="body2" sx={{ fontSize: '0.84rem' }}><strong>Linked card:</strong> {selectedCredential.cardId ?? '—'}</Typography>
              {selectedCredential.note && (
                <Typography variant="body2" sx={{ fontSize: '0.84rem' }}><strong>Note:</strong> {selectedCredential.note}</Typography>
              )}
              <TextField label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} sx={fieldSx} fullWidth />
            </Stack>
          )}
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDetailUid(null)} sx={{ textTransform: 'none', fontSize: '0.8rem' }}>Close</Button>
          <Button color="warning" onClick={() => onStatusChange('BLOCKED')} sx={{ textTransform: 'none', fontSize: '0.8rem' }}>Block</Button>
          <Button color="error" onClick={onLost} sx={{ textTransform: 'none', fontSize: '0.8rem' }}>Report lost / replace</Button>
          <Button color="inherit" onClick={() => onStatusChange('RETIRED')} sx={{ textTransform: 'none', fontSize: '0.8rem' }}>Retire</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
