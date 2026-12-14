import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert, Autocomplete, Box, Button, Card, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControlLabel, FormHelperText, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow,
  MenuItem, Tabs, TextField, Typography, alpha, useTheme,
} from '@mui/material'
import {
  Radio, Link2, Package, ShieldCheck, History, RefreshCw,
  Plus, Search, ScanLine, CheckCircle2, AlertTriangle, Wifi, Download, Copy, KeyRound, Wrench,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Reveal } from '@shared/components/Reveal'
import { useFeedback } from '@shared/hooks/useFeedback'
import { useRfidStore, useUnsupportedPolicyRoles } from '../../id-cards/api/rfidViewModel'
import {
  cardKeys, useAssignUid, useCreateReader, useDisablePolicy, useImportCredentials, usePolicies,
  useLatestReaderScan, useRegisterUid, useReissueCard, useRotateReaderSecret, useRfidSettings,
  useSetCredentialLifecycle, useSetReaderStatus, useSimulateScan, useUpdatePolicy,
  useUpdateRfidSettings, useUpdateZoneEnabled,
} from '../../id-cards/api/hooks'
import { errorCode, errorMessage } from '../../id-cards/api/types'
import type { ImportCredentialsResult } from '../../id-cards/api/types'
import { eligibleCardsForPerson } from '../cardEligibility'
import { downloadCsv } from '../../id-cards/utils/ordersCsv'
import { buildRfidInventoryCsv, buildRfidLogCsv } from '../utils/rfidCsv'
import { isValidUidFormat, parseUidList } from '../utils/uidImport'
import {
  availableTransitions, blacklistIsForced, canReplace, LIFECYCLE_LABELS,
} from '../lifecycleTransitions'
import { buildAssignScanRequest, scanErrorView, scanResultView, toAccessDecision } from '../scanFeedback'
import StatusChip from '../../id-cards/components/StatusChip'
import type { AccessDecision, LifecycleEventMock, RfidCredentialMock } from '../../id-cards/types'

import { compactSelectSx, compactMenuItemSx } from '../../id-cards/utils/selectStyles'
const normaliseUid = (raw: string) => raw.replace(/[^0-9a-fA-F]/g, '').toUpperCase()

/** Searchable label for the person picker: name, roll/employee id and email. */
function personOptionLabel(person: {
  name: string; type: string; rollNumber?: string; email?: string
}): string {
  return [`${person.name} (${person.type})`, person.rollNumber, person.email]
    .filter(Boolean)
    .join(' · ')
}

/** High-entropy pairing secret for a new reader (48 hex characters). */
function generatePairingSecret(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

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
  const importMutation = useImportCredentials()
  const assignMutation = useAssignUid()
  const lifecycleMutation = useSetCredentialLifecycle()
  const reissueMutation = useReissueCard()
  const readerMutation = useSetReaderStatus()
  const createReaderMutation = useCreateReader()
  const rotateSecretMutation = useRotateReaderSecret()
  const scanMutation = useSimulateScan()
  const rfidSettings = useRfidSettings()
  const policies = usePolicies()
  const updateRfidSettings = useUpdateRfidSettings()
  const updateZone = useUpdateZoneEnabled()
  const updatePolicy = useUpdatePolicy()
  const disablePolicy = useDisablePolicy()
  const [policyRoles, setPolicyRoles] = useState('student, faculty')
  const [policyFrom, setPolicyFrom] = useState('')
  const [policyUntil, setPolicyUntil] = useState('')
  const [configReason, setConfigReason] = useState('')
  const configReasonValid = configReason.trim().length >= 3
  const [tab, setTab] = useState(0)
  const [personId, setPersonId] = useState('')
  const [cardId, setCardId] = useState('')
  const [uidInput, setUidInput] = useState('')
  const { feedback, show, clear: clearFeedback } = useFeedback()
  const [newUid, setNewUid] = useState('')
  const [registerError, setRegisterError] = useState('')
  const [cardType, setCardType] = useState('MIFARE 1K')
  const [inventorySearch, setInventorySearch] = useState('')
  const [inventoryFilter, setInventoryFilter] = useState('ALL')
  const [detailUid, setDetailUid] = useState<string | null>(null)
  const [lifecycleOpen, setLifecycleOpen] = useState(false)
  const [lifecycleAction, setLifecycleAction] = useState('')
  const [lifecycleReason, setLifecycleReason] = useState('')
  const [lifecycleBlacklist, setLifecycleBlacklist] = useState(false)
  const [zoneId, setZoneId] = useState(store.zones[0]?.id ?? '')
  const [readerId, setReaderId] = useState('')
  const [scanUid, setScanUid] = useState('')
  const [decision, setDecision] = useState<AccessDecision | null>(null)
  const [logFilter, setLogFilter] = useState('ALL')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [readerDialogOpen, setReaderDialogOpen] = useState(false)
  const [newReaderLabel, setNewReaderLabel] = useState('')
  const [newReaderDeviceUid, setNewReaderDeviceUid] = useState('')
  const [newReaderZoneId, setNewReaderZoneId] = useState('')
  const [newReaderSecret, setNewReaderSecret] = useState('')
  const [secretDialog, setSecretDialog] = useState<{
    deviceUid: string; secret: string; title: string
  } | null>(null)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [bulkTechnology, setBulkTechnology] = useState('MIFARE')
  const [bulkBatch, setBulkBatch] = useState('')
  const [bulkVendor, setBulkVendor] = useState('')
  const [bulkResult, setBulkResult] = useState<ImportCredentialsResult | null>(null)
  const [assignReaderId, setAssignReaderId] = useState('')
  const [readerScanActive, setReaderScanActive] = useState(false)
  const lastSeenScanRef = useRef('')
  const latestScan = useLatestReaderScan(assignReaderId, readerScanActive)

  // Zones arrive asynchronously; derive the default during render (the
  // operator's explicit pick always wins) instead of seeding state from an
  // effect, which cascades renders.
  const selectedZoneId = zoneId || store.zones[0]?.id || ''

  // A physical reader scan fills the UID field once, then polling stops.
  useEffect(() => {
    const scan = latestScan.data?.scan
    if (!readerScanActive || !scan?.uid) return
    const key = `${scan.device_uid}:${scan.scanned_at}`
    if (key === lastSeenScanRef.current) return
    lastSeenScanRef.current = key
    // The scan arrived from the polling subscription (an external system);
    // apply its state updates from the subscription callback rather than
    // synchronously inside the effect body to avoid cascading renders.
    queueMicrotask(() => {
      setUidInput(scan.uid)
      setReaderScanActive(false)
      show(`UID ${scan.uid} received from reader.`)
    })
  }, [latestScan.data, readerScanActive])

  const eligibleCards = eligibleCardsForPerson(store.cards, personId)
  const selectedCredential = store.inventory.find((item) => item.uid === detailUid)
  const selectedZone = store.zones.find((zone) => zone.id === selectedZoneId)
  const zoneReaders = store.readers.filter((reader) => reader.zoneId === selectedZoneId)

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

  // Only offer filters that can actually return rows. The old hardcoded lists
  // contained statuses/event types the backend never emits (e.g. BLACKLISTED).
  const credentialFilterOptions = useMemo(() => {
    const present = new Set<string>(store.inventory.map((item) => item.status))
    present.add(inventoryFilter)
    return ['ALL', ...present]
  }, [store.inventory, inventoryFilter])
  const eventTypeOptions = useMemo(() => {
    const present = new Set<string>(store.events.map((event) => event.type))
    present.add(logFilter)
    return ['ALL', ...present]
  }, [store.events, logFilter])

  // CSV exports reflect exactly what is on screen: active search/status filter
  // for Inventory and the selected event type for the Lifecycle Log.
  const downloadInventoryCsv = () => downloadCsv(
    buildRfidInventoryCsv(filteredInventory, directory),
    `rfid-inventory-${inventoryFilter.toLowerCase()}.csv`,
  )
  const downloadLogCsv = () => downloadCsv(
    buildRfidLogCsv(filteredEvents),
    `rfid-lifecycle-${logFilter.toLowerCase()}.csv`,
  )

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
    const existing = store.inventory.find((item) => item.uid === normaliseUid(uidInput))
    if (existing?.status === 'ASSIGNED') {
      const holder = directory.find((p) => p.id === existing.personId)?.name ?? existing.personId
      show(`UID ${existing.uid} already exists and is assigned to ${holder ?? 'another person'}. Release or block it before binding again.`, true)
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
      const message = errorMessage(error)
      const friendly =
        code === 'CARD_MISMATCH'
          ? 'That card belongs to a different person. Select a card for the selected person.'
          : code === 'ACTIVE_CARD_EXISTS'
            ? `UID ${uidInput} is already bound to a person. Release or block it before binding again.`
            : code === 'UNKNOWN_UID'
              ? `UID ${uidInput} is not registered. Register it in Inventory first.`
              : code === 'INVALID_STATE'
                ? `UID ${uidInput} cannot be bound in its current state.`
                : message
      show(friendly, true)
    }
  }

  const onSimulateReader = async () => {
    const payload = buildAssignScanRequest(selectedZoneId, readerId, uidInput)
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
    const uid = normaliseUid(newUid)
    const duplicateMessage =
      `UID ${uid || newUid} is already registered. Use the RFID UID field above to bind it to a person.`

    // The inventory is already on screen — catch duplicates locally so the user
    // gets an immediate, specific message instead of a generic top-of-page error.
    if (store.inventory.some((item) => item.uid === uid)) {
      setRegisterError(duplicateMessage)
      show(duplicateMessage, true)
      return
    }

    setRegisterError('')
    try {
      const result = await registerMutation.mutateAsync({ uid: newUid, technology: cardType })
      show(`RFID ${result.uid} registered.`)
      setNewUid('')
    } catch (error) {
      const code = errorCode(error)
      const message = errorMessage(error)
      if (code === 'UID_CONFLICT' || /already registered/i.test(message)) {
        setRegisterError(duplicateMessage)
        show(duplicateMessage, true)
        return
      }
      show(message, true)
    }
  }

  const uidsToImport = useMemo(() => parseUidList(bulkText), [bulkText])
  const malformedCount = uidsToImport.filter((uid) => !isValidUidFormat(uid)).length

  const openBulkDialog = () => {
    setBulkText('')
    setBulkResult(null)
    setBulkOpen(true)
  }

  const onBulkImport = async () => {
    if (uidsToImport.length === 0) {
      show('Paste at least one UID.', true)
      return
    }
    try {
      const result = await importMutation.mutateAsync({
        uids: uidsToImport,
        technology: bulkTechnology,
        batch: bulkBatch.trim() || null,
        vendor: bulkVendor.trim() || null,
      })
      setBulkResult(result)
      show(`Created ${result.created.length}, already registered ${result.conflicts.length}, invalid ${result.invalid.length}.`)
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const openLifecycle = () => {
    setLifecycleAction('')
    setLifecycleReason('')
    setLifecycleBlacklist(false)
    setLifecycleOpen(true)
  }

  const onApplyLifecycle = async () => {
    if (!detailUid || !selectedCredential) return
    if (!lifecycleAction) {
      show('Choose a lifecycle action.', true)
      return
    }
    if (lifecycleReason.trim().length < 3) {
      show('Enter a reason of at least 3 characters.', true)
      return
    }
    const trimmed = lifecycleReason.trim()
    try {
      if (lifecycleAction === 'REPLACE') {
        if (!selectedCredential.cardId) {
          show('This credential has no linked logical card to replace.', true)
          return
        }
        const result = await reissueMutation.mutateAsync({
          cardId: selectedCredential.cardId,
          reason: trimmed,
        })
        show(`Old card blocked; replacement ${result.card_number} created.`)
      } else {
        await lifecycleMutation.mutateAsync({
          uid: detailUid,
          payload: {
            reason: trimmed,
            target_state: lifecycleAction,
            blacklist: blacklistIsForced(lifecycleAction) || lifecycleBlacklist,
          },
        })
        show(`Credential moved to ${lifecycleAction}.`)
      }
      setLifecycleOpen(false)
      setDetailUid(null)
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onScan = async () => {
    if (!selectedZoneId || !scanUid) {
      show('Choose a zone and enter or scan a UID.', true)
      return
    }
    setDecision(null)
    try {
      const result = await scanMutation.mutateAsync({
        zone_id: Number(selectedZoneId),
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

  const openReaderDialog = () => {
    setNewReaderLabel('')
    setNewReaderDeviceUid('')
    setNewReaderZoneId(store.zones[0]?.id ?? '')
    setNewReaderSecret(generatePairingSecret())
    setReaderDialogOpen(true)
  }

  const onCreateReader = async () => {
    const deviceUid = newReaderDeviceUid.trim().toUpperCase()
    if (!deviceUid || !newReaderSecret.trim()) {
      show('Enter a device UID and a pairing secret.', true)
      return
    }
    try {
      await createReaderMutation.mutateAsync({
        device_uid: deviceUid,
        pairing_secret: newReaderSecret.trim(),
        label: newReaderLabel.trim() || null,
        zone_id: newReaderZoneId ? Number(newReaderZoneId) : null,
      })
      setReaderDialogOpen(false)
      setSecretDialog({ deviceUid, secret: newReaderSecret.trim(), title: 'Reader created' })
      show('Reader created. Save its pairing secret now — it is shown only once.')
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onRotateSecret = async (readerId: string) => {
    try {
      const result = await rotateSecretMutation.mutateAsync(readerId)
      setSecretDialog({
        deviceUid: result.device_uid,
        secret: result.pairing_secret,
        title: 'Pairing secret rotated',
      })
      show('Pairing secret rotated. The old secret no longer works.')
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const copySecret = async () => {
    if (!secretDialog) return
    try {
      await navigator.clipboard.writeText(secretDialog.secret)
      show('Pairing secret copied to clipboard.')
    } catch {
      show('Could not copy automatically — select and copy the text manually.', true)
    }
  }

  const onToggleZone = async (zoneId: string, enabled: boolean) => {
    if (configReason.trim().length < 3) { show('Enter a reason of at least 3 characters.', true); return }
    try {
      await updateZone.mutateAsync({ zoneId, enabled, reason: configReason.trim() })
      show(`Zone is now ${enabled ? 'enabled' : 'disabled'} (other zones unchanged).`)
      setConfigReason('')
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onSavePolicy = async (policyId: string, zoneId: number, enabled: boolean) => {
    if (configReason.trim().length < 3) { show('Enter a reason of at least 3 characters.', true); return }
    try {
      await updatePolicy.mutateAsync({
        policyId,
        payload: {
          zone_id: zoneId,
          allowed_roles: policyRoles.split(',').map((role) => role.trim()).filter(Boolean),
          allowed_from: policyFrom.trim() || null,
          allowed_until: policyUntil.trim() || null,
          require_active_card: true,
          priority: 0,
          enabled,
          reason: configReason.trim(),
        },
      })
      show('New local policy version created; the previous version is disabled.')
      setConfigReason('')
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onToggleRfid = async (enabled: boolean) => {
    if (configReason.trim().length < 3) { show('Enter a reason of at least 3 characters.', true); return }
    try {
      await updateRfidSettings.mutateAsync({ rfid_enabled: enabled, reason: configReason.trim() })
      show(`RFID is now ${enabled ? 'enabled' : 'disabled'} for this institution.`)
      setConfigReason('')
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
          </Stack>
        </Box>
      </Reveal>

      {feedback && (
        <Reveal as="div" delay={0.08} y={6}>
          <Alert
            severity={feedback.error ? 'error' : 'success'}
            onClose={clearFeedback}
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
                <Autocomplete
                  size="small"
                  fullWidth
                  options={directory}
                  value={directory.find((person) => person.id === personId) ?? null}
                  getOptionLabel={personOptionLabel}
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  onChange={(_event, person) => {
                    setPersonId(person?.id ?? '')
                    setCardId('')
                  }}
                  noOptionsText="No matching person"
                  ListboxProps={{ sx: { maxHeight: 280 } }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Person"
                      placeholder="Search by name, roll number or email"
                      InputLabelProps={{ shrink: true }}
                      sx={fieldSx}
                    />
                  )}
                />
                <TextField
                  select label="Issued ID card" value={cardId} onChange={(event) => setCardId(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                  sx={compactSelectSx} fullWidth
                >
                  <MenuItem value="" sx={compactMenuItemSx}>— select issued card —</MenuItem>
                  {eligibleCards.map((card) => (
                    <MenuItem key={card.id} value={card.id} sx={compactMenuItemSx}>
                      {card.id} · {directory.find((p) => p.id === card.personId)?.name ?? card.personId} · {card.status}
                    </MenuItem>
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
                        disabled={scanMutation.isPending || !selectedZoneId || !uidInput.trim()}
                        startIcon={scanMutation.isPending
                          ? <CircularProgress size={13} color="inherit" />
                          : <ScanLine size={13} />}
                        sx={{ whiteSpace: 'nowrap', fontSize: '0.72rem', textTransform: 'none', minWidth: 'auto', px: 1 }}
                      >
                        {scanMutation.isPending ? 'Scanning…' : 'Simulate scan'}
                      </Button>
                    ),
                  }}
                />
                <Stack direction="row" spacing={1} alignItems="center">
                  <Button
                    size="small"
                    variant={readerScanActive ? 'contained' : 'outlined'}
                    startIcon={<Wifi size={13} />}
                    onClick={() => {
                      if (readerScanActive) {
                        setReaderScanActive(false)
                        return
                      }
                      if (!assignReaderId && store.readers.length > 0) setAssignReaderId(store.readers[0].id)
                      setReaderScanActive(true)
                    }}
                    disabled={store.readers.length === 0}
                    sx={{ textTransform: 'none', fontSize: '0.74rem', whiteSpace: 'nowrap' }}
                  >
                    {readerScanActive ? 'Waiting for scan…' : 'Use reader scan'}
                  </Button>
                </Stack>
                {readerScanActive && (
                  <>
                    <TextField
                      select label="Reader" value={assignReaderId}
                      onChange={(event) => setAssignReaderId(event.target.value)}
                      InputLabelProps={{ shrink: true }}
                      sx={compactSelectSx} fullWidth
                    >
                      {store.readers.map((reader) => (
                        <MenuItem key={reader.id} value={reader.id} sx={compactMenuItemSx}>
                          {reader.name} · {reader.status}
                        </MenuItem>
                      ))}
                    </TextField>
                    <Alert severity="info" sx={{ borderRadius: 2, fontSize: '0.8rem' }}>
                      Tap the card on the selected reader. The UID will fill in automatically.
                    </Alert>
                  </>
                )}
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
                <TextField
                  label="New UID" value={newUid}
                  onChange={(event) => {
                    setNewUid(event.target.value)
                    setRegisterError('')
                  }}
                  error={Boolean(registerError)}
                  sx={fieldSx} fullWidth
                />
                {registerError && (
                  <FormHelperText error sx={{ mx: 0, mt: '-1.5px', fontSize: '0.76rem' }}>
                    {registerError}
                  </FormHelperText>
                )}
                <TextField
                  select label="Card type" value={cardType} onChange={(event) => setCardType(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                  sx={compactSelectSx} fullWidth
                >
                  <MenuItem value="MIFARE 1K" sx={compactMenuItemSx}>MIFARE 1K</MenuItem>
                  <MenuItem value="DESFire" sx={compactMenuItemSx}>DESFire</MenuItem>
                  <MenuItem value="NTAG 213" sx={compactMenuItemSx}>NTAG 213</MenuItem>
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
                InputLabelProps={{ shrink: true }}
                sx={compactSelectSx}
              >
                {credentialFilterOptions.map((status) => <MenuItem key={status} value={status} sx={compactMenuItemSx}>{status}</MenuItem>)}
              </TextField>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Plus size={14} />}
                onClick={openBulkDialog}
                sx={{ ...outlineBtn, whiteSpace: 'nowrap' }}
              >
                Bulk register
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Download size={14} />}
                onClick={downloadInventoryCsv}
                disabled={filteredInventory.length === 0}
                sx={{ ...outlineBtn, whiteSpace: 'nowrap' }}
              >
                Download CSV
              </Button>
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
          <>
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
                  select label="Zone" value={selectedZoneId}
                  onChange={(event) => {
                    setZoneId(event.target.value)
                    setReaderId('')
                    setDecision(null)
                  }}
                  InputLabelProps={{ shrink: true }}
                  sx={compactSelectSx} fullWidth
                >
                  <MenuItem value="" sx={compactMenuItemSx}>— select zone —</MenuItem>
                  {store.zones.map((zone) => (
                    <MenuItem key={zone.id} value={zone.id} sx={compactMenuItemSx}>{zone.name} ({zone.type})</MenuItem>
                  ))}
                </TextField>
                <TextField
                  select label="Reader (optional)" value={readerId}
                  onChange={(event) => {
                    setReaderId(event.target.value)
                    setDecision(null)
                  }}
                  InputLabelProps={{ shrink: true }}
                  sx={compactSelectSx} fullWidth
                >
                  <MenuItem value="" sx={compactMenuItemSx}>— auto-select an active reader —</MenuItem>
                  {zoneReaders.map((reader) => (
                    <MenuItem key={reader.id} value={reader.id} sx={compactMenuItemSx}>
                      {reader.name} · {reader.status}
                    </MenuItem>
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
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
                <Typography sx={{ fontWeight: 700 }}>Readers</Typography>
                <Button
                  size="small"
                  startIcon={<Plus size={14} />}
                  onClick={openReaderDialog}
                  sx={{ textTransform: 'none', fontSize: '0.74rem' }}
                >
                  Add reader
                </Button>
              </Stack>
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
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Button
                            size="small"
                            startIcon={<KeyRound size={12} />}
                            onClick={() => void onRotateSecret(reader.id)}
                            disabled={rotateSecretMutation.isPending}
                            sx={{ textTransform: 'none', fontSize: '0.72rem' }}
                          >
                            Rotate secret
                          </Button>
                          <Button
                            size="small"
                            onClick={() => onToggleReader(reader.id, reader.status)}
                            sx={{ textTransform: 'none', fontSize: '0.74rem' }}
                          >
                            {reader.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                          </Button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </Box>

          <Card sx={{ mt: 2.5, p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: cardBg }}>
            <Stack spacing={2}>
              <Box>
                <Typography sx={{ fontWeight: 700 }}>Local RFID policy control</Typography>
                <Typography variant="caption" color="text.secondary">
                  Institution-controlled. Zones act independently; RFID is independent of QR.
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip size="small" label={rfidSettings.data?.inherited ? 'Inherited defaults' : 'Local settings'} color={rfidSettings.data?.inherited ? 'default' : 'success'} />
                <Chip size="small" color={rfidSettings.data?.rfid_enabled ? 'success' : 'default'} label={`RFID ${rfidSettings.data?.rfid_enabled ? 'enabled' : 'disabled'}`} />
              </Stack>
              <TextField size="small" label="Reason for change" value={configReason} onChange={(e) => setConfigReason(e.target.value)}
                helperText="Required for zone, policy and RFID settings changes." />
              <Button
                size="small"
                variant="outlined"
                onClick={() => void onToggleRfid(!rfidSettings.data?.rfid_enabled)}
                disabled={updateRfidSettings.isPending || !configReasonValid}
                sx={{ textTransform: 'none', alignSelf: 'flex-start' }}
              >
                {rfidSettings.data?.rfid_enabled ? 'Disable RFID locally' : 'Enable RFID locally'}
              </Button>
              <Divider />
              <Typography sx={{ fontWeight: 700, fontSize: '0.88rem' }}>Zones</Typography>
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={tableHeadSx}>
                      <TableCell>Zone</TableCell><TableCell>Type</TableCell><TableCell>Status</TableCell><TableCell align="right">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {store.zones.map((zone) => (
                      <TableRow key={zone.id}>
                        <TableCell>{zone.name}</TableCell>
                        <TableCell>{zone.type}</TableCell>
                        <TableCell>{zone.enabled ? 'Enabled' : 'Disabled'}</TableCell>
                        <TableCell align="right">
                          <Button size="small" onClick={() => void onToggleZone(zone.id, !zone.enabled)} disabled={updateZone.isPending || !configReasonValid} sx={{ textTransform: 'none' }}>
                            {zone.enabled ? 'Disable' : 'Enable'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
              <Divider />
              <Typography sx={{ fontWeight: 700, fontSize: '0.88rem' }}>Access policies</Typography>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
                <TextField size="small" label="Allowed roles" value={policyRoles} onChange={(e) => setPolicyRoles(e.target.value)} helperText="Comma separated" />
                <TextField size="small" label="From (HH:MM)" value={policyFrom} onChange={(e) => setPolicyFrom(e.target.value)} />
                <TextField size="small" label="Until (HH:MM)" value={policyUntil} onChange={(e) => setPolicyUntil(e.target.value)} />
              </Box>
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={tableHeadSx}>
                      <TableCell>Zone ID</TableCell><TableCell>Version</TableCell><TableCell>Roles</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(policies.data ?? []).map((policy) => (
                      <TableRow key={policy.id}>
                        <TableCell>{policy.zone_id}</TableCell>
                        <TableCell>v{policy.version}</TableCell>
                        <TableCell>{(policy.allowed_roles ?? []).join(', ') || '—'}</TableCell>
                        <TableCell>{policy.enabled ? 'Enabled' : 'Disabled'}</TableCell>
                        <TableCell align="right">
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button size="small" disabled={updatePolicy.isPending || !configReasonValid} onClick={() => void onSavePolicy(String(policy.id), policy.zone_id, true)} sx={{ textTransform: 'none' }}>Save version</Button>
                            <Button size="small" color="error" disabled={!policy.enabled || disablePolicy.isPending} onClick={() => void disablePolicy.mutateAsync({ policyId: String(policy.id), reason: configReason || 'Policy disabled locally' })} sx={{ textTransform: 'none' }}>Disable</Button>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </Stack>
          </Card>
          </>
        )}

        {/* LIFECYCLE LOG */}
        {tab === 3 && (
          <Card sx={{
            p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid',
            borderColor: border, bgcolor: cardBg, display: 'flex', flexDirection: 'column', gap: 2.5,
          }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
              <TextField
                select label="Event type" value={logFilter}
                onChange={(event) => setLogFilter(event.target.value)}
                InputLabelProps={{ shrink: true }}
                sx={compactSelectSx}
              >
                {eventTypeOptions.map((type) => <MenuItem key={type} value={type} sx={compactMenuItemSx}>{type}</MenuItem>)}
              </TextField>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Download size={14} />}
                onClick={downloadLogCsv}
                disabled={filteredEvents.length === 0}
                sx={{ ...outlineBtn, whiteSpace: 'nowrap' }}
              >
                Download CSV
              </Button>
            </Stack>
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
            </Stack>
          )}
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDetailUid(null)} sx={{ textTransform: 'none', fontSize: '0.8rem' }}>Close</Button>
          <Button
            variant="contained"
            startIcon={<Wrench size={14} />}
            onClick={openLifecycle}
            disabled={
              !selectedCredential
              || (availableTransitions(selectedCredential.state).length === 0
                && !canReplace(selectedCredential.state, selectedCredential.cardId))
            }
            sx={{ textTransform: 'none', fontSize: '0.8rem', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}
          >
            Manage lifecycle
          </Button>
        </DialogActions>
      </Dialog>

      {/* Lifecycle action form — reason is mandatory and audited */}
      <Dialog open={lifecycleOpen} onClose={() => setLifecycleOpen(false)} maxWidth="xs" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Update credential
          <Typography variant="caption" color="text.secondary" display="block">
            {detailUid} · current state {selectedCredential?.state ?? selectedCredential?.status}
          </Typography>
        </DialogTitle>
        <Divider />
        <DialogContent dividers>
          <Stack spacing={2}>
            <TextField
              select label="Action" value={lifecycleAction}
              onChange={(event) => setLifecycleAction(event.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={compactSelectSx} fullWidth
            >
              <MenuItem value="" sx={compactMenuItemSx}>— choose an action —</MenuItem>
              {availableTransitions(selectedCredential?.state).map((target) => (
                <MenuItem key={target} value={target} sx={compactMenuItemSx}>
                  {LIFECYCLE_LABELS[target] ?? target}
                </MenuItem>
              ))}
              {canReplace(selectedCredential?.state, selectedCredential?.cardId) && (
                <MenuItem value="REPLACE" sx={compactMenuItemSx}>Replace card (issue a new one)</MenuItem>
              )}
            </TextField>
            <TextField
              label="Reason" value={lifecycleReason} required
              onChange={(event) => setLifecycleReason(event.target.value)}
              helperText="At least 3 characters. Recorded on the audit trail."
              sx={fieldSx} fullWidth
            />
            {blacklistIsForced(lifecycleAction) ? (
              <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.8rem' }}>
                This action blacklists the UID — it can never be reassigned.
              </Alert>
            ) : lifecycleAction && lifecycleAction !== 'REPLACE' && (
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={lifecycleBlacklist}
                    onChange={(event) => setLifecycleBlacklist(event.target.checked)}
                  />
                }
                label="Also blacklist this UID permanently"
              />
            )}
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setLifecycleOpen(false)} sx={{ textTransform: 'none', fontSize: '0.8rem' }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => void onApplyLifecycle()}
            disabled={
              !lifecycleAction || lifecycleReason.trim().length < 3
              || lifecycleMutation.isPending || reissueMutation.isPending
            }
            sx={{ textTransform: 'none', fontSize: '0.8rem' }}
          >
            {lifecycleAction === 'REPLACE' ? 'Replace card' : 'Apply'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk UID registration */}
      <Dialog open={bulkOpen} onClose={() => setBulkOpen(false)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Bulk register UIDs
          <Typography variant="caption" color="text.secondary" display="block">
            Paste up to 1000 tag UIDs. Registration only — bind each one to a student separately.
          </Typography>
        </DialogTitle>
        <Divider />
        <DialogContent dividers>
          <Stack spacing={2}>
            <TextField
              label="UIDs (one per line, or comma separated)" value={bulkText}
              onChange={(event) => { setBulkText(event.target.value); setBulkResult(null) }}
              multiline minRows={5} sx={fieldSx} fullWidth
              placeholder={'B0BB36B6\n4E470C25\n29C259B6'}
            />
            <Typography variant="caption" color="text.secondary">
              {uidsToImport.length} unique UID{uidsToImport.length === 1 ? '' : 's'}
              {malformedCount > 0 && ` · ${malformedCount} with invalid format (server will skip them)`}
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                select label="Technology" value={bulkTechnology}
                onChange={(event) => setBulkTechnology(event.target.value)}
                InputLabelProps={{ shrink: true }}
                sx={compactSelectSx}
              >
                {['MIFARE', 'MIFARE 1K', 'DESFire', 'NTAG 213'].map((type) => (
                  <MenuItem key={type} value={type} sx={compactMenuItemSx}>{type}</MenuItem>
                ))}
              </TextField>
              <TextField label="Batch" value={bulkBatch} onChange={(event) => setBulkBatch(event.target.value)} sx={{ ...fieldSx, flex: 1 }} />
              <TextField label="Vendor" value={bulkVendor} onChange={(event) => setBulkVendor(event.target.value)} sx={{ ...fieldSx, flex: 1 }} />
            </Stack>
            {bulkResult && (
              <Alert severity="success" sx={{ borderRadius: 2, fontSize: '0.84rem' }}>
                Created <strong>{bulkResult.created.length}</strong> · already registered{' '}
                <strong>{bulkResult.conflicts.length}</strong> · invalid{' '}
                <strong>{bulkResult.invalid.length}</strong>
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setBulkOpen(false)} sx={{ textTransform: 'none', fontSize: '0.8rem' }}>Close</Button>
          <Button variant="contained" onClick={() => void onBulkImport()} disabled={importMutation.isPending}
            sx={{ textTransform: 'none', fontSize: '0.8rem' }}>
            Register {uidsToImport.length || ''} UIDs
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add reader — creates a device with a one-time pairing secret */}
      <Dialog open={readerDialogOpen} onClose={() => setReaderDialogOpen(false)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Add a reader
          <Typography variant="caption" color="text.secondary" display="block">
            Provision a physical device before it can authenticate taps.
          </Typography>
        </DialogTitle>
        <Divider />
        <DialogContent dividers>
          <Stack spacing={2}>
            <TextField
              label="Label" value={newReaderLabel}
              onChange={(event) => setNewReaderLabel(event.target.value)}
              placeholder="e.g. Main Gate Reader" sx={fieldSx} fullWidth
            />
            <TextField
              label="Device UID" value={newReaderDeviceUid}
              onChange={(event) => setNewReaderDeviceUid(event.target.value)}
              placeholder="e.g. GATE-01" sx={fieldSx} fullWidth
            />
            <TextField
              select label="Zone" value={newReaderZoneId}
              onChange={(event) => setNewReaderZoneId(event.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={compactSelectSx} fullWidth
            >
              <MenuItem value="" sx={compactMenuItemSx}>— no zone —</MenuItem>
              {store.zones.map((zone) => (
                <MenuItem key={zone.id} value={zone.id} sx={compactMenuItemSx}>{zone.name} ({zone.type})</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Pairing secret" value={newReaderSecret}
              onChange={(event) => setNewReaderSecret(event.target.value)}
              helperText="Generated for you. Only its hash is stored on the server."
              sx={fieldSx} fullWidth
              InputProps={{
                endAdornment: (
                  <Button size="small" onClick={() => setNewReaderSecret(generatePairingSecret())}>
                    Generate
                  </Button>
                ),
              }}
            />
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setReaderDialogOpen(false)} sx={{ textTransform: 'none', fontSize: '0.8rem' }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void onCreateReader()} disabled={createReaderMutation.isPending}
            sx={{ textTransform: 'none', fontSize: '0.8rem' }}>
            Create reader
          </Button>
        </DialogActions>
      </Dialog>

      {/* One-time secret display */}
      <Dialog open={Boolean(secretDialog)} onClose={() => setSecretDialog(null)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>{secretDialog?.title}</DialogTitle>
        <Divider />
        <DialogContent dividers>
          <Stack spacing={2}>
            <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.84rem' }}>
              Copy this secret now. It is shown only once — the server stores only its hash.
            </Alert>
            <Typography variant="body2"><strong>Device UID:</strong> {secretDialog?.deviceUid}</Typography>
            <Box sx={{
              fontFamily: 'monospace', fontSize: '0.84rem', p: 2, borderRadius: 2,
              bgcolor: 'action.hover', wordBreak: 'break-all',
            }}>
              {secretDialog?.secret}
            </Box>
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button startIcon={<Copy size={14} />} onClick={() => void copySecret()}
            sx={{ textTransform: 'none', fontSize: '0.8rem' }}>
            Copy
          </Button>
          <Button variant="contained" onClick={() => setSecretDialog(null)}
            sx={{ textTransform: 'none', fontSize: '0.8rem' }}>
            Done
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
