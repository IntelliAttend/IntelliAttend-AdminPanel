import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert, Avatar, Box, Button, Card, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, Grid, IconButton, MenuItem, Select, Stack,
  Tab, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow,
  Tabs, TextField, Tooltip, Typography, alpha, useTheme,
} from '@mui/material'
import {
  CreditCard, CheckCircle2, Clock, LayoutGrid, Sparkles, Search,
  Eye, Printer, Download, RefreshCw, RotateCcw, ShieldCheck, Check,
  AlertTriangle, ClipboardList, X, ChevronLeft, ChevronRight, Users, Info,
  Settings2, GitBranch,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Reveal } from '@shared/components/Reveal'
import { useFeedback } from '@shared/hooks/useFeedback'
import { useIdCardsStore } from '../api/viewModel'
import {
  cardKeys, useApproveOrder, useBookOrder, useBulkIssue, useGenerateCard, useIssueCard, useReissueCard,
  useCardQrToken, usePublishedTemplates, useSelectPublishedTemplate, useTemplateAssignments,
} from '../api/hooks'
import { resolveTemplateForRole } from '../utils/bookingDefaults'
import { templateDisplayName, templateSpec, audienceLabel, templateCodeLabel } from '../utils/templateSpec'
import {
  kpiFilterFor, matchesKpiFilter, nextActiveKpi,
  type ActiveKpi, type KpiTarget,
} from '../utils/orderFilters'
import { buildOrdersCsv, downloadCsv } from '../utils/ordersCsv'
import { buildCardsCsv } from '../utils/cardsCsv'
import { errorCode, errorMessage } from '../api/types'
import { duplicateMessage, findExistingCardRecordInStore } from '../service'
import CardArtwork from '../components/CardArtwork'
import StatusChip from '../components/StatusChip'
import { exportCardPdf, printCardElement } from '../utils/exportCard'
import { cardPdfFileName } from '../utils/cardFileName'
import type { CardTemplateMock, LogicalCardMock, PersonMock, PersonType } from '../types'

import { compactBareSelectSx, compactMenuItemSx, compactSelectSx } from '../utils/selectStyles'
const ROLES: PersonType[] = ['student', 'faculty', 'staff']
const ROLE_LABELS: Record<PersonType, string> = { student: 'Student', faculty: 'Faculty', staff: 'Others' }
const PREVIEW_GENERATED_AT = '2026-11-24T00:00:00.000Z'

const TABS = [
  { key: 0, label: 'Templates', icon: <LayoutGrid size={15} /> },
  { key: 1, label: 'Book a Card', icon: <Sparkles size={15} /> },
  { key: 2, label: 'Orders', icon: <ClipboardList size={15} /> },
  { key: 3, label: 'Cards Directory', icon: <CreditCard size={15} /> },
  { key: 4, label: 'Bulk Issue', icon: <Users size={15} /> },
] as const

const getInitials = (name?: string): string => {
  if (!name) return 'ID'
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'ID'
}

/** Quiet characteristics rail shown beside the template previews. */
function TemplateSpecRail({ template }: { template: CardTemplateMock }) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const spec = templateSpec(template)
  const rows = [
    { label: 'Audience', value: spec.audience },
    { label: 'Orientation', value: spec.orientation },
    { label: 'Sides', value: spec.sides },
    { label: 'Card size', value: spec.cardSize },
    { label: 'Version', value: spec.version },
  ]
  const active = spec.status === 'Active'
  const tone = active
    ? { fg: isDark ? theme.palette.success.main : '#0f766e', bg: alpha('#14B8A6', isDark ? 0.16 : 0.12), dot: '#14B8A6' }
    : { fg: theme.palette.text.secondary, bg: alpha(theme.palette.text.primary, isDark ? 0.08 : 0.05), dot: theme.palette.text.disabled }

  return (
    <Box>
      <Typography
        sx={{
          fontSize: '0.68rem',
          fontWeight: 800,
          letterSpacing: 0.9,
          textTransform: 'uppercase',
          color: 'text.secondary',
          mb: 1.5,
        }}
      >
        At a glance
      </Typography>
      <Stack spacing={1.15}>
        {rows.map((row) => (
          <Box key={row.label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1.5 }}>
            <Typography variant="caption" color="text.secondary">{row.label}</Typography>
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, textAlign: 'right' }}>{row.value}</Typography>
          </Box>
        ))}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1.5 }}>
          <Typography variant="caption" color="text.secondary">Status</Typography>
          <Box
            sx={{
              display: 'inline-flex', alignItems: 'center', gap: 0.75,
              px: 1, py: 0.35, borderRadius: 99,
              bgcolor: tone.bg, color: tone.fg,
            }}
          >
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: tone.dot }} />
            <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, lineHeight: 1 }}>{spec.status}</Typography>
          </Box>
        </Box>
      </Stack>
    </Box>
  )
}

export default function IdCards() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const navigate = useNavigate()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const cardBg = isDark ? '#121212' : '#ffffff'
  const brandTeal = '#0d9488'

  const queryClient = useQueryClient()
  const { store, loading: storeLoading, error: storeError } = useIdCardsStore()
  const directoryPeople = store.people
  const directoryLoading = storeLoading
  const bookMutation = useBookOrder()
  const approveMutation = useApproveOrder()
  const generateMutation = useGenerateCard()
  const issueMutation = useIssueCard()
  const reissueMutation = useReissueCard()
  const bulkIssueMutation = useBulkIssue()
  const publishedTemplates = usePublishedTemplates()
  const templateAssignments = useTemplateAssignments()
  const selectTemplateMutation = useSelectPublishedTemplate()
  const [tab, setTab] = useState(0)

  // Booking Form State
  const [personId, setPersonId] = useState('')
  const [personSearch, setPersonSearch] = useState('')
  const [personType, setPersonType] = useState<PersonType>('student')
  const [templateId, setTemplateId] = useState('')
  const [note, setNote] = useState('')

  // Filters & Search
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL')
  const [cardSearch, setCardSearch] = useState('')
  const [cardStatusFilter, setCardStatusFilter] = useState('ALL')
  const [templateAudienceFilter, setTemplateAudienceFilter] = useState<'ALL' | 'STUDENT' | 'PROFESSIONAL'>('ALL')

  // Pagination
  const [ordersPage, setOrdersPage] = useState(0)
  const [ordersRowsPerPage, setOrdersRowsPerPage] = useState(10)
  const [cardsPage, setCardsPage] = useState(0)
  const [cardsRowsPerPage, setCardsRowsPerPage] = useState(10)

  // UI Feedback & Modals
  const { feedback, show, clear: clearFeedback } = useFeedback()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [preview, setPreview] = useState<LogicalCardMock | null>(null)
  const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front')
  const [templatePreview, setTemplatePreview] = useState<CardTemplateMock | null>(null)
  const [activeKpi, setActiveKpi] = useState<ActiveKpi>(null)
  const [csvDownloading, setCsvDownloading] = useState(false)
  const [cardsCsvDownloading, setCardsCsvDownloading] = useState(false)

  // Bulk issue state
  const [bulkRole, setBulkRole] = useState<PersonType>('student')
  const [bulkClass, setBulkClass] = useState('ALL')
  const [bulkSection, setBulkSection] = useState('ALL')
  const [bulkSearch, setBulkSearch] = useState('')
  const [bulkSelected, setBulkSelected] = useState<string[]>([])
  const [bulkPage, setBulkPage] = useState(0)
  const [bulkRowsPerPage, setBulkRowsPerPage] = useState(50)
  const [bulkTemplateDefaultId, setBulkTemplateDefaultId] = useState('')
  const [bulkTemplateOverrides, setBulkTemplateOverrides] = useState<Record<string, string>>({})
  const [bulkResult, setBulkResult] = useState<{ issued: number; skipped: number; failed: string | null } | null>(null)
  const [isBulkIssuing, setIsBulkIssuing] = useState(false)
  const printRef = useRef<HTMLDivElement | null>(null)
  const frontExportRef = useRef<HTMLDivElement | null>(null)
  const backExportRef = useRef<HTMLDivElement | null>(null)

  // Arrow keys flip the preview card while the dialog is open.
  useEffect(() => {
    if (!preview) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setPreviewSide('front')
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setPreviewSide('back')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [preview])

  // Tab navigation never selects a KPI on its own  -  only an explicit KPI click does.
  const navigateTab = (value: number) => {
    setTab(value)
    setActiveKpi(null)
    if (value !== 2) {
      setOrderStatusFilter('ALL')
      setOrdersPage(0)
    }
  }

  // Derived from the single highlight so the order filter can never go stale.
  const kpiFilter = kpiFilterFor(activeKpi)

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await queryClient.invalidateQueries({ queryKey: cardKeys.all })
    setIsRefreshing(false)
    show('Data reloaded from server.')
  }

  // Filtered Options for Booking
  const people = directoryPeople.filter((person) => person.type === personType)
  const availableTemplates = store.templates.filter((template) =>
    personType === 'student' ? template.audience.startsWith('student_') : template.audience === 'professional',
  )
  const searchedPeople = people.filter((person) => {
    const query = personSearch.trim().toLowerCase()
    if (!query) return false
    return [
      person.name, person.rollNumber, person.email, person.designation,
      person.department, person.branch, person.section, person.className,
      person.academicYear, person.id,
    ]
      .filter(Boolean)
      .some((value) => (value ?? '').toLowerCase().includes(query))
  })
  const selectedPerson = directoryPeople.find((person) => person.id === personId)
  const existingRecord = useMemo(
    () => (selectedPerson ? findExistingCardRecordInStore(store, selectedPerson.id) : null),
    [store, selectedPerson],
  )
  const selectedTemplate = store.templates.find((template) => template.id === templateId)
  const previewPerson = preview ? directoryPeople.find((person) => person.id === preview.personId) : undefined
  const previewTemplate = preview ? store.templates.find((item) => item.id === preview.templateId) : undefined
  const previewQr = useCardQrToken(preview?.id)

  // flower_new_one uses a short /v/<token> URL so the QR has fewer modules and
  // scans easily. Other themes and previously issued cards keep the long URL.
  const isFlowerNewOne = (previewTemplate?.code || '').toLowerCase() === 'flower_new_one'
  const previewQrValue =
    (isFlowerNewOne ? previewQr.data?.short_url : undefined) ??
    previewQr.data?.qr_value ?? previewQr.data?.token

  // KPI Metrics
  const metrics = useMemo(() => {
    const total = store.cards.length
    const active = store.cards.filter((c) => ['ACTIVE', 'ISSUED'].includes(c.status)).length
    const pendingOrders = store.orders.filter((o) => o.status === 'PENDING').length
    const templateCount = store.templates.filter((t) => t.enabled).length
    return { total, active, pendingOrders, templateCount }
  }, [store.cards, store.orders, store.templates])

  const METRIC_CARDS: Array<{
    key: KpiTarget | 'templates'
    label: string
    value: number
    icon: ReactNode
    color: string
  }> = [
    { key: 'issued', label: 'Total Issued Cards', value: metrics.total, icon: <CreditCard size={18} />, color: '#0d9488' },
    { key: 'active', label: 'Active Badges', value: metrics.active, icon: <CheckCircle2 size={18} />, color: '#10b981' },
    { key: 'pending', label: 'Pending Orders', value: metrics.pendingOrders, icon: <Clock size={18} />, color: '#f59e0b' },
    { key: 'templates', label: 'Card Templates', value: metrics.templateCount, icon: <LayoutGrid size={18} />, color: '#0284c7' },
  ]

  // Filtered Templates
  const filteredTemplates = useMemo(() => {
    return store.templates.filter((t) => {
      if (templateAudienceFilter === 'STUDENT') return t.audience.startsWith('student_')
      if (templateAudienceFilter === 'PROFESSIONAL') return t.audience === 'professional'
      return true
    })
  }, [store.templates, templateAudienceFilter])

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return store.orders.filter((order) => {
      if (orderStatusFilter !== 'ALL' && order.status !== orderStatusFilter) return false
      if (!matchesKpiFilter(order, store.cards, kpiFilter)) return false
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase()
        const person = directoryPeople.find((p) => p.id === order.personId)
        const matchRef = order.ref.toLowerCase().includes(q)
        const matchName = (person?.name || '').toLowerCase().includes(q)
        const matchId = order.personId.toLowerCase().includes(q)
        if (!matchRef && !matchName && !matchId) return false
      }
      return true
    })
  }, [store.orders, store.cards, directoryPeople, orderStatusFilter, orderSearch, kpiFilter])

  // Filtered Cards
  const filteredCards = useMemo(() => {
    return store.cards.filter((card) => {
      if (cardStatusFilter !== 'ALL' && card.status !== cardStatusFilter) return false
      if (cardSearch.trim()) {
        const q = cardSearch.toLowerCase()
        const person = directoryPeople.find((p) => p.id === card.personId)
        const matchId = card.id.toLowerCase().includes(q)
        const matchRef = card.verificationRef.toLowerCase().includes(q)
        const matchName = (person?.name || '').toLowerCase().includes(q)
        const matchRoll = (person?.rollNumber || '').toLowerCase().includes(q)
        if (!matchId && !matchRef && !matchName && !matchRoll) return false
      }
      return true
    })
  }, [store.cards, directoryPeople, cardStatusFilter, cardSearch])

  const onBook = async () => {
    if (!selectedPerson?.backendRole) {
      show('Select a valid person from the tenant directory.', true)
      return
    }
    const existing = findExistingCardRecordInStore(store, selectedPerson.id)
    if (existing) {
      show(duplicateMessage(selectedPerson, existing), true)
      return
    }
    try {
      const result = await bookMutation.mutateAsync({
        template_id: Number(templateId),
        person_id: selectedPerson.id,
        person_role: selectedPerson.backendRole,
        customisation: note ? { note } : null,
      })
      show(`Booking confirmed: ${result.id_code}`)
      setNote('')
      setPersonId('')
      setPersonSearch('')
      setTemplateId('')
      navigateTab(2)
    } catch (error) {
      const code = errorCode(error)
      const live = findExistingCardRecordInStore(store, selectedPerson.id)
      show(
        live && code === 'ACTIVE_CARD_EXISTS'
          ? duplicateMessage(selectedPerson, live)
          : errorMessage(error),
        true,
      )
    }
  }

  const onAction = async (action: 'approve' | 'generate' | 'issue', id: string) => {
    try {
      if (action === 'approve') {
        const order = await approveMutation.mutateAsync(id)
        show(`Order ${order.id_code} approved.`)
      } else if (action === 'generate') {
        const card = await generateMutation.mutateAsync(id)
        show(`Card ${card.card_number} generated.`)
      } else {
        const card = store.cards.find((item) => item.orderId === id)
        if (!card) {
          show('Generate the card first.', true)
          return
        }
        const issued = await issueMutation.mutateAsync(card.id)
        show(`Card ${issued.card_number} issued.`)
      }
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onCardAction = async (action: 'regenerate' | 'lost' | 'preview', card: LogicalCardMock) => {
    if (action === 'preview') {
      setPreview(card)
      setPreviewSide('front')
      return
    }
    try {
      const reason = action === 'lost'
        ? 'Reported lost or damaged from the admin console'
        : 'Card artwork regeneration requested'
      const result = await reissueMutation.mutateAsync({ cardId: card.id, reason })
      show(
        action === 'lost'
          ? `Card blocked; replacement ${result.card_number} created.`
          : `Replacement artwork ${result.card_number} created.`,
      )
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  const onKpiClick = (key: KpiTarget | 'templates') => {
    setActiveKpi((current) => nextActiveKpi(current, key))
    setOrderStatusFilter('ALL')
    setOrdersPage(0)
    setTab(key === 'templates' ? 0 : 2) // each KPI opens its own section
  }

  const onDownloadCsv = async () => {
    setCsvDownloading(true)
    try {
      const csv = buildOrdersCsv(filteredOrders, directoryPeople, store.templates)
      downloadCsv(csv, `id-card-orders-${new Date().toISOString().slice(0, 10)}.csv`)
      show(`Downloaded ${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'} as CSV.`)
    } catch (error) {
      show(`Could not download CSV: ${errorMessage(error)}`, true)
    } finally {
      setCsvDownloading(false)
    }
  }

  const onDownloadCardsCsv = async () => {
    setCardsCsvDownloading(true)
    try {
      const csv = buildCardsCsv(filteredCards, directoryPeople, store.templates)
      downloadCsv(csv, `id-cards-directory-${new Date().toISOString().slice(0, 10)}.csv`)
      show(`Downloaded ${filteredCards.length} card${filteredCards.length === 1 ? '' : 's'} as CSV.`)
    } catch (error) {
      show(`Could not download CSV: ${errorMessage(error)}`, true)
    } finally {
      setCardsCsvDownloading(false)
    }
  }

  const onSelectPublished = async (versionId: string, label: string) => {
    try {
      await selectTemplateMutation.mutateAsync(versionId)
      show(`Selected platform template ${label}. Your existing cards are unchanged.`)
    } catch (error) {
      show(errorMessage(error), true)
    }
  }

  // Directory APIs can be empty (loading, 403, or a transient backend restart).
  // Previews must still render  -  never read `.id` off an undefined person.
  const FALLBACK_PERSON: PersonMock = {
    id: 'PREVIEW-PERSON',
    name: 'SAMPLE CARDHOLDER',
    type: 'student',
    rollNumber: '00000000',
    className: ' - ',
    section: ' - ',
    branch: ' - ',
    academicYear: ' - ',
  }

  const samplePerson = (template: CardTemplateMock): PersonMock =>
    directoryPeople.find((item) =>
      template.audience === 'professional' ? item.type !== 'student' : item.type === 'student',
    ) || directoryPeople.find((item) => item.type === 'student') || FALLBACK_PERSON

  const sampleCard = (template: CardTemplateMock): LogicalCardMock => {
    const person = samplePerson(template)
    return {
      id: 'PREVIEW-CARD',
      orderId: 'PREVIEW-ORDER',
      personId: person.id,
      personType: person.type,
      templateId: template.id,
      verificationRef: 'IA-PREVIEW-0001',
      status: 'ISSUED',
      generatedAt: PREVIEW_GENERATED_AT,
      artworkVersion: 1,
    }
  }

  // ---- Bulk issue ----
  const bulkRoles = useMemo(
    () => ROLES.filter((role) => directoryPeople.some((person) => person.type === role)),
    [directoryPeople],
  )
  useEffect(() => {
    if (bulkRoles.length > 0 && !bulkRoles.includes(bulkRole)) {
      setBulkRole(bulkRoles[0])
      setBulkClass('ALL')
      setBulkSection('ALL')
    }
  }, [bulkRoles, bulkRole])
  const bulkPeople = useMemo(
    () => directoryPeople.filter((person) => person.type === bulkRole),
    [directoryPeople, bulkRole],
  )
  const bulkClassOptions = useMemo(
    () => Array.from(new Set(bulkPeople.map((person) => person.className).filter(Boolean) as string[])).sort(),
    [bulkPeople],
  )
  const bulkSectionOptions = useMemo(
    () => Array.from(new Set(bulkPeople.map((person) => person.section).filter(Boolean) as string[])).sort(),
    [bulkPeople],
  )
  const bulkRows = useMemo(() => {
    const query = bulkSearch.trim().toLowerCase()
    return bulkPeople
      .filter((person) => bulkClass === 'ALL' || person.className === bulkClass)
      .filter((person) => bulkSection === 'ALL' || person.section === bulkSection)
      .filter((person) => {
        if (!query) return true
        return [person.name, person.rollNumber, person.admissionNo, person.email, person.department]
          .filter(Boolean)
          .some((value) => (value as string).toLowerCase().includes(query))
      })
      .map((person) => ({
        person,
        existing: findExistingCardRecordInStore(store, person.id),
        hasPhoto: Boolean(person.photo || person.photoUrl),
      }))
  }, [bulkPeople, bulkClass, bulkSection, bulkSearch, store])

  // Keep the table reachable for large cohorts (1000+ students).
  useEffect(() => {
    setBulkPage(0)
  }, [bulkRole, bulkClass, bulkSection, bulkSearch])

  const bulkPageCount = Math.max(1, Math.ceil(bulkRows.length / bulkRowsPerPage))
  const bulkSafePage = Math.min(bulkPage, bulkPageCount - 1)
  useEffect(() => {
    if (bulkPage !== bulkSafePage) setBulkPage(bulkSafePage)
  }, [bulkPage, bulkSafePage])

  const bulkPageRows = bulkRows.slice(
    bulkSafePage * bulkRowsPerPage,
    (bulkSafePage + 1) * bulkRowsPerPage,
  )
  const bulkReady = bulkRows.filter((row) => !row.existing)
  const bulkBlocked = bulkRows.filter((row) => row.existing)
  const bulkMissingPhoto = bulkRows.filter((row) => !row.hasPhoto)
  const bulkSelectedSet = useMemo(() => new Set(bulkSelected), [bulkSelected])
  const allBulkVisibleSelected = bulkReady.length > 0
    && bulkReady.every((row) => bulkSelectedSet.has(row.person.id))

  // Enabled templates a person of this role may receive.
  const bulkTemplates = useMemo(
    () => store.templates.filter((template) =>
      template.enabled &&
      (bulkRole === 'student' ? template.audience.startsWith('student_') : template.audience === 'professional'),
    ),
    [store.templates, bulkRole],
  )
  const bulkPreferredTemplate = useMemo(() => {
    const preferredAudience = bulkRole === 'student' ? 'student_floral' : 'professional'
    return bulkTemplates.find((template) => template.audience === preferredAudience) ?? bulkTemplates[0]
  }, [bulkTemplates, bulkRole])
  useEffect(() => {
    if (bulkTemplates.length === 0) {
      if (bulkTemplateDefaultId) setBulkTemplateDefaultId('')
      return
    }
    if (!bulkTemplates.some((template) => template.id === bulkTemplateDefaultId)) {
      setBulkTemplateDefaultId(bulkPreferredTemplate?.id ?? bulkTemplates[0].id)
    }
  }, [bulkTemplates, bulkPreferredTemplate, bulkTemplateDefaultId])
  const bulkDefaultTemplate = bulkTemplates.find((template) => template.id === bulkTemplateDefaultId)
    ?? bulkPreferredTemplate

  const toggleBulkRow = (id: string) => {
    setBulkSelected((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id])
  }

  // Clicking a student picks their whole class/section; the checkbox stays single-row.
  const bulkGroupKey = (person: { className?: string | null; section?: string | null }) =>
    `${(person.className ?? '').trim().toLowerCase()}::${(person.section ?? '').trim().toLowerCase()}`

  const toggleBulkGroup = (id: string) => {
    const anchor = bulkRows.find((row) => row.person.id === id)
    if (!anchor) return
    // Faculty/staff rows have no class, so they behave like a normal row toggle.
    if (!anchor.person.className) {
      toggleBulkRow(id)
      return
    }
    const groupKey = bulkGroupKey(anchor.person)
    const groupIds = bulkRows
      .filter((row) => !row.existing && bulkGroupKey(row.person) === groupKey)
      .map((row) => row.person.id)
    if (groupIds.length === 0) return
    setBulkSelected((current) => {
      const currentSet = new Set(current)
      const allSelected = groupIds.every((groupId) => currentSet.has(groupId))
      return allSelected
        ? current.filter((groupId) => !groupIds.includes(groupId))
        : Array.from(new Set([...current, ...groupIds]))
    })
  }

  const toggleBulkAll = () => {
    const visibleIds = bulkReady.map((row) => row.person.id)
    setBulkSelected((current) => allBulkVisibleSelected
      ? current.filter((id) => !visibleIds.includes(id))
      : Array.from(new Set([...current, ...visibleIds])))
  }

  const applyBulkTemplateToSelected = () => {
    if (!bulkDefaultTemplate || bulkSelected.length === 0) return
    setBulkTemplateOverrides((current) => {
      const next = { ...current }
      for (const id of bulkSelected) next[id] = bulkDefaultTemplate.id
      return next
    })
  }

  const onBulkIssue = async () => {
    const ids = bulkSelected.filter((id) => !findExistingCardRecordInStore(store, id))
    if (ids.length === 0 || bulkTemplates.length === 0) return
    const fallbackTemplateId = bulkDefaultTemplate?.id ?? bulkTemplates[0]?.id ?? ''
    const templateAssignments: Record<string, number> = {}
    for (const id of ids) {
      const overrideId = bulkTemplateOverrides[id]
      const templateId = overrideId && bulkTemplates.some((template) => template.id === overrideId)
        ? overrideId
        : fallbackTemplateId
      const numericId = Number(templateId)
      if (!Number.isFinite(numericId) || numericId <= 0) {
        setBulkResult({ issued: 0, skipped: 0, failed: 'Choose a valid template for every selected person.' })
        return
      }
      templateAssignments[id] = numericId
    }
    setBulkResult(null)
    setIsBulkIssuing(true)
    try {
      const issued = await bulkIssueMutation.mutateAsync({
        person_ids: ids,
        person_role: bulkRole,
        template_assignments: templateAssignments,
        source: 'admin_bulk',
      })
      setBulkResult({ issued: issued.length, skipped: bulkSelected.length - ids.length, failed: null })
      setBulkSelected([])
      show(`${issued.length} card${issued.length === 1 ? '' : 's'} issued.`)
    } catch (error) {
      setBulkResult({ issued: 0, skipped: 0, failed: errorMessage(error) })
    } finally {
      setIsBulkIssuing(false)
    }
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
              Identity Cards & Badge Studio
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
              Design templates, book personalized cards, manage issuance, and export print-ready badges.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
            <Button
              variant="text"
              size="small"
              startIcon={<Settings2 size={14} />}
              onClick={() => navigate('/dashboard/academic/id-cards/settings')}
              sx={{
                borderRadius: 2,
                fontSize: '0.78rem',
                fontWeight: 500,
                color: 'text.secondary',
                '&:hover': { bgcolor: alpha(brandTeal, 0.08), color: brandTeal },
              }}
            >
              Settings
            </Button>

            <Button
              variant="text"
              size="small"
              startIcon={<GitBranch size={14} />}
              onClick={() => navigate('/dashboard/academic/id-cards/workflow')}
              sx={{
                borderRadius: 2,
                fontSize: '0.78rem',
                fontWeight: 500,
                color: 'text.secondary',
                '&:hover': { bgcolor: alpha(brandTeal, 0.08), color: brandTeal },
              }}
            >
              Workflow
            </Button>

            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshCw size={14} className={isRefreshing ? 'spin' : ''} />}
              onClick={handleRefresh}
              disabled={isRefreshing}
              sx={{
                borderRadius: 2,
                fontSize: '0.78rem',
                fontWeight: 500,
                borderColor: border,
                color: 'text.secondary',
                '&:hover': { borderColor: brandTeal, color: brandTeal },
              }}
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>

            <Button
              variant="contained"
              size="small"
              startIcon={<Sparkles size={15} />}
              onClick={() => navigateTab(1)}
              sx={{
                borderRadius: 2,
                fontSize: '0.78rem',
                fontWeight: 600,
                bgcolor: brandTeal,
                '&:hover': { bgcolor: '#0f766e' },
              }}
            >
              Book New Card
            </Button>
          </Stack>
        </Box>
      </Reveal>

      {/* ── Feedback Notification ──────────────────────────────────────── */}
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
          Loading cards and directory from the serverâ€¦
        </Alert>
      )}
      {storeError && (
        <Alert severity="error" sx={{ borderRadius: 2, fontSize: '0.84rem' }}>
          Unable to load card data. Use Refresh to try again.
        </Alert>
      )}

      {/* ── KPI Metric Cards Strip ────────────────────────────────────── */}
      <Reveal as="div" delay={0.12} y={9}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
          {METRIC_CARDS.map((m) => (
            <Card
              key={m.label}
              role="button"
              tabIndex={0}
              aria-pressed={activeKpi === m.key}
              onClick={() => onKpiClick(m.key)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onKpiClick(m.key)
                }
              }}
              sx={{
                p: 2,
                borderRadius: 2.5,
                boxShadow: 'none',
                border: '1px solid',
                borderColor: activeKpi === m.key ? m.color : border,
                bgcolor: activeKpi === m.key ? alpha(m.color, 0.07) : cardBg,
                display: 'flex',
                alignItems: 'center',
                gap: 1.75,
                cursor: 'pointer',
                transition: 'border-color 0.15s ease, background-color 0.15s ease',
                '&:hover': { borderColor: m.color },
                '&:focus-visible': { outline: `2px solid ${m.color}`, outlineOffset: 2 },
              }}
            >
              <Box
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: 2,
                  bgcolor: alpha(m.color, 0.12),
                  color: m.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {m.icon}
              </Box>
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.1, color: 'text.primary', mb: 0.25 }}>
                  {m.value}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.72rem' }}>
                  {m.label}
                </Typography>
              </Box>
            </Card>
          ))}
        </Box>
      </Reveal>

      {/* ── Navigation Tabs ──────────────────────────────────────────── */}
      <Reveal as="div" delay={0.16} y={9}>
        <Box sx={{ borderBottom: '1px solid', borderColor: border }}>
          <Tabs
            value={tab}
            onChange={(_event, value: number) => navigateTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 38,
              '& .MuiTab-root': {
                textTransform: 'none',
                fontWeight: 500,
                fontSize: '0.82rem',
                minHeight: 38,
                py: 0.5,
                px: 2,
                color: 'text.secondary',
                '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 },
              },
              '& .MuiTabs-indicator': { height: 2, bgcolor: brandTeal },
            }}
          >
            {TABS.map((item) => (
              <Tab
                key={item.key}
                value={item.key}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    {item.label}
                    {item.key === 2 && metrics.pendingOrders > 0 && (
                      <Chip
                        label={metrics.pendingOrders}
                        size="small"
                        sx={{
                          height: 18,
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          bgcolor: alpha('#f59e0b', 0.16),
                          color: '#d97706',
                        }}
                      />
                    )}
                  </Box>
                }
                icon={item.icon}
                iconPosition="start"
              />
            ))}
          </Tabs>
        </Box>
      </Reveal>

      {/* ── Tab Content ──────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.2} y={9}>
        {/* TAB 0: TEMPLATES CATALOG */}
        {tab === 0 && (
          <>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            {/* Filter Pills */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
              <Stack direction="row" spacing={1}>
                {(['ALL', 'STUDENT', 'PROFESSIONAL'] as const).map((filter) => (
                  <Chip
                    key={filter}
                    label={filter === 'ALL' ? 'All Templates' : filter === 'STUDENT' ? 'Student Themes' : 'Professional'}
                    clickable
                    size="small"
                    onClick={() => setTemplateAudienceFilter(filter)}
                    sx={{
                      borderRadius: 1.5,
                      fontWeight: 500,
                      fontSize: '0.78rem',
                      bgcolor: templateAudienceFilter === filter ? alpha(brandTeal, 0.15) : 'transparent',
                      color: templateAudienceFilter === filter ? brandTeal : 'text.secondary',
                      border: '1px solid',
                      borderColor: templateAudienceFilter === filter ? brandTeal : border,
                    }}
                  />
                ))}
              </Stack>
              <Typography variant="caption" color="text.secondary">
                Showing {filteredTemplates.length} templates
              </Typography>
            </Box>

            {/* Template Cards Grid */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 2.5 }}>
              {filteredTemplates.map((template) => (
                <Card
                  key={template.id}
                  sx={{
                    borderRadius: 2.5,
                    border: '1px solid',
                    borderColor: border,
                    bgcolor: cardBg,
                    boxShadow: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      borderColor: alpha(brandTeal, 0.5),
                      boxShadow: '0 8px 24px rgba(0,0,0,0.06)',
                      transform: 'translateY(-2px)',
                    },
                  }}
                >
                  {/* Unified accent bar keeps the catalog calm; theme colours live in the artwork. */}
                  <Box sx={{ height: 4, background: `linear-gradient(90deg, ${brandTeal}, #14B8A6)` }} />

                  <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', flexGrow: 1, gap: 1.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                      <Chip
                        size="small"
                        label={audienceLabel(template.audience)}
                        sx={{
                          height: 20,
                          borderRadius: 99,
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          bgcolor: template.audience.startsWith('student_') ? alpha('#1d4ed8', 0.08) : alpha(brandTeal, 0.1),
                          color: template.audience.startsWith('student_') ? '#1d4ed8' : brandTeal,
                          '& .MuiChip-label': { px: 1 },
                        }}
                      />
                      <StatusChip status={template.enabled ? 'ACTIVE' : 'RETIRED'} />
                    </Box>

                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontWeight: 700,
                          fontSize: '0.95rem',
                          lineHeight: 1.3,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {template.name}
                      </Typography>
                      <Typography
                        title={template.code}
                        sx={{
                          mt: 0.4,
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          fontSize: '0.68rem',
                          letterSpacing: 0.2,
                          color: 'text.secondary',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {templateCodeLabel(template.code)}
                      </Typography>
                    </Box>

                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        minHeight: '2.6em',
                        lineHeight: 1.3,
                      }}
                    >
                      {template.description}
                    </Typography>

                    {/* Miniature Artwork Preview */}
                    <Box
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        bgcolor: isDark ? '#18181b' : '#f8fafc',
                        border: '1px solid',
                        borderColor: border,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: 230,
                      }}
                    >
                      <Box sx={{ width: '100%', maxWidth: 140, pointerEvents: 'none' }}>
                        <CardArtwork
                          side="front"
                          card={sampleCard(template)}
                          person={samplePerson(template)}
                          template={template}
                          institution={store.institution}
                        />
                      </Box>
                    </Box>

                    <Divider sx={{ mt: 'auto' }} />

                    {/* Actions */}
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                      }}
                    >
                      <Button
                        size="small"
                        variant="text"
                        disableRipple
                        startIcon={<Eye size={13} />}
                        onClick={() => setTemplatePreview(template)}
                        aria-label={`View ${template.name}`}
                        title={`View ${template.name}`}
                        sx={{
                          minWidth: 0,
                          p: 0,
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          textTransform: 'none',
                          color: 'text.secondary',
                          '&:hover': { bgcolor: 'transparent', color: brandTeal },
                        }}
                      >
                        View
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        disableElevation
                        disableRipple
                        startIcon={<Sparkles size={13} />}
                        onClick={() => {
                          setTemplateId(template.id)
                          setPersonType(template.audience === 'professional' ? 'faculty' : 'student')
                          navigateTab(1)
                        }}
                        aria-label={`Use ${template.name}`}
                        title={`Use ${template.name}`}
                        sx={{
                          minWidth: 0,
                          borderRadius: 99,
                          px: 1.5,
                          py: 0.35,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          textTransform: 'none',
                          bgcolor: alpha(brandTeal, 0.12),
                          color: brandTeal,
                          '&:hover': { bgcolor: alpha(brandTeal, 0.2), color: '#0f766e' },
                        }}
                      >
                        Use
                      </Button>
                    </Box>
                  </Box>
                </Card>
              ))}
            </Box>
          </Box>

          {/* Platform published versions  -  institutions select explicitly */}
          <Box sx={{ mt: 3 }}>
            <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Platform template versions</Typography>
            <Typography variant="caption" color="text.secondary">
              Published Super Admin presets. Selecting one creates a local template; previously selected versions stay pinned.
            </Typography>
            <Card sx={{ mt: 1.5, p: 2, borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: cardBg, boxShadow: 'none' }}>
              {publishedTemplates.isLoading ? (
                <CircularProgress size={18} />
              ) : publishedTemplates.error ? (
                <Alert severity="error">{errorMessage(publishedTemplates.error)}</Alert>
              ) : (publishedTemplates.data ?? []).length === 0 ? (
                <Typography variant="body2" color="text.secondary">No published platform templates available yet.</Typography>
              ) : (
                <Stack spacing={1.25}>
                  {(publishedTemplates.data ?? []).map((item) => {
                    const pinned = (templateAssignments.data ?? []).some(
                      (assignment) => assignment.blueprint_version_id === item.version_id,
                    )
                    return (
                      <Box key={item.version_id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {item.name} · v{item.version}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {templateCodeLabel(item.template_code)} · {item.audience} · {item.orientation.toLowerCase()}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={1} alignItems="center">
                          {pinned && <Chip size="small" label="Pinned" color="success" />}
                          <Button
                            size="small"
                            variant="outlined"
                            disabled={pinned || selectTemplateMutation.isPending}
                            onClick={() => void onSelectPublished(item.version_id, `${item.template_code} v${item.version}`)}
                            sx={{ textTransform: 'none', borderRadius: 1.5 }}
                          >
                            {pinned ? 'Selected' : 'Select'}
                          </Button>
                        </Stack>
                      </Box>
                    )
                  })}
                </Stack>
              )}
            </Card>
          </Box>
          </>
        )}

        {/* TAB 1: BOOK A CARD STUDIO */}
        {tab === 1 && (
          <Grid container spacing={3}>
            {/* Form Column */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: cardBg, boxShadow: 'none', overflow: 'hidden' }}>
                <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Sparkles size={16} color={brandTeal} />
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
                    Card Booking & Configuration
                  </Typography>
                </Box>

                <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                  {/* Role Type Selection */}
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 1 }}>
                      1. RECIPIENT PERSON CATEGORY
                    </Typography>
                    <Stack direction="row" spacing={1}>
                      {ROLES.map((role) => (
                        <Button
                          key={role}
                          size="small"
                          variant={personType === role ? 'contained' : 'outlined'}
                          onClick={() => {
                            setPersonType(role)
                            setPersonId('')
                            setPersonSearch('')
                            // Faculty/staff get the professional template; students choose one.
                            setTemplateId((current) => resolveTemplateForRole(store.templates, role, current))
                          }}
                          sx={{
                            borderRadius: 2,
                            textTransform: 'capitalize',
                            fontSize: '0.8rem',
                            fontWeight: 500,
                            flex: 1,
                            bgcolor: personType === role ? brandTeal : 'transparent',
                            borderColor: personType === role ? brandTeal : border,
                            color: personType === role ? '#fff' : 'text.primary',
                            '&:hover': {
                              bgcolor: personType === role ? '#0f766e' : alpha(brandTeal, 0.08),
                              borderColor: brandTeal,
                            },
                          }}
                        >
                          {ROLE_LABELS[role]}
                        </Button>
                      ))}
                    </Stack>
                  </Box>

                  {/* Person Search */}
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 0.75 }}>
                      2. SEARCH PERSON ({directoryLoading ? 'loadingâ€¦' : `${people.length} available`})
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      value={personSearch}
                      onChange={(e) => setPersonSearch(e.target.value)}
                      placeholder={`Search ${personType} by name, roll number or ID...`}
                      InputProps={{
                        startAdornment: <Search size={16} style={{ marginRight: 8, opacity: 0.6 }} />,
                      }}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          borderRadius: 2,
                          bgcolor: isDark ? '#121212' : '#ffffff',
                        },
                      }}
                    />

                    {selectedPerson && (
                      <Box sx={{
                        mt: 1, p: 1, display: 'flex', alignItems: 'center', gap: 1.25,
                        borderRadius: 2, border: '1px solid', borderColor: alpha(brandTeal, 0.35),
                        bgcolor: alpha(brandTeal, 0.08),
                      }}>
                        <Avatar sx={{ width: 30, height: 30, bgcolor: brandTeal, fontSize: '0.75rem' }}>
                          {getInitials(selectedPerson.name)}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography sx={{ fontSize: '0.82rem', fontWeight: 700 }} noWrap>
                            {selectedPerson.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap display="block">
                            {selectedPerson.rollNumber ?? selectedPerson.designation ?? selectedPerson.id}
                          </Typography>
                        </Box>
                        <Button
                          size="small"
                          onClick={() => { setPersonId(''); setPersonSearch('') }}
                          sx={{ textTransform: 'none', fontSize: '0.75rem', color: 'text.secondary' }}
                        >
                          Clear
                        </Button>
                      </Box>
                    )}

                    {selectedPerson && existingRecord && (
                      <Alert severity="warning" sx={{ mt: 1, borderRadius: 2, fontSize: '0.8rem' }}>
                        {duplicateMessage(selectedPerson, existingRecord)}
                      </Alert>
                    )}

                    {!selectedPerson && personSearch.trim().length > 0 && (
                    <Box sx={{
                      mt: 1, maxHeight: 190, overflowY: 'auto', borderRadius: 2,
                      border: '1px solid', borderColor: border,
                      bgcolor: isDark ? '#141416' : '#ffffff',
                    }}>
                      {searchedPeople.length === 0 && (
                        <Typography variant="body2" color="text.secondary" sx={{ p: 1.5, fontSize: '0.82rem' }}>
                          No {ROLE_LABELS[personType].toLowerCase()} found for that search.
                        </Typography>
                      )}
                      {searchedPeople.map((person) => (
                        <Button
                          key={person.id}
                          fullWidth
                          onClick={() => {
                            setPersonId(person.id)
                            setPersonSearch('')
                            setPersonType(person.type)
                            setTemplateId((current) => resolveTemplateForRole(store.templates, person.type, current))
                          }}
                          sx={{
                            justifyContent: 'flex-start', textTransform: 'none', gap: 1.25,
                            p: 1, borderRadius: 0,
                            borderBottom: '1px solid',
                            borderColor: border,
                            bgcolor: personId === person.id ? alpha(brandTeal, 0.08) : 'transparent',
                            '&:hover': { bgcolor: alpha(brandTeal, 0.06) },
                          }}
                        >
                          <Avatar sx={{ width: 30, height: 30, bgcolor: alpha(brandTeal, 0.18), color: brandTeal, fontSize: '0.72rem' }}>
                            {getInitials(person.name)}
                          </Avatar>
                          <Box sx={{ textAlign: 'left', minWidth: 0 }}>
                            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }} noWrap>
                              {person.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" display="block" noWrap>
                              {person.rollNumber ?? person.designation ?? person.id}
                            </Typography>
                          </Box>
                        </Button>
                      ))}
                    </Box>
                    )}
                  </Box>

                  {/* Template Select */}
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 0.75 }}>
                      3. CHOOSE BADGE TEMPLATE
                    </Typography>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      value={templateId}
                      onChange={(e) => setTemplateId(e.target.value)}
                      SelectProps={{ displayEmpty: true }}
                      sx={compactSelectSx}
                    >
                      <MenuItem value="" sx={compactMenuItemSx}>Select template</MenuItem>
                      {availableTemplates.map((template) => (
                        <MenuItem key={template.id} value={template.id} sx={compactMenuItemSx}>
                          {template.code} - {template.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Box>

                  {/* Note */}
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 0.75 }}>
                      4. ISSUANCE NOTE (OPTIONAL)
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="e.g. Regular admission ID card issuance"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      multiline
                      minRows={2}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          borderRadius: 2,
                          bgcolor: isDark ? '#121212' : '#ffffff',
                        },
                      }}
                    />
                  </Box>

                  <Button
                    variant="contained"
                    size="large"
                    onClick={onBook}
                    disabled={!personId || !templateId || Boolean(existingRecord)}
                    startIcon={<Check size={16} />}
                    sx={{
                      mt: 1,
                      borderRadius: 2,
                      fontWeight: 600,
                      textTransform: 'none',
                      bgcolor: brandTeal,
                      '&:hover': { bgcolor: '#0f766e' },
                    }}
                  >
                    Confirm & Book Card
                  </Button>
                </Box>
              </Card>
            </Grid>

            {/* Preview Column */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: cardBg, boxShadow: 'none', height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
                    Live Preview & Metadata
                  </Typography>
                  <Chip
                    size="small"
                    label={selectedTemplate ? selectedTemplate.code : 'No template'}
                    sx={{ height: 20, fontSize: '0.7rem', fontWeight: 600 }}
                  />
                </Box>

                <Box sx={{ p: 2.5, flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {/* Interactive Card Canvas */}
                  <Box
                    sx={{
                      p: 3,
                      borderRadius: 2,
                      bgcolor: isDark ? '#18181b' : '#f8fafc',
                      border: '1px solid',
                      borderColor: border,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {selectedTemplate && selectedPerson ? (
                      <Box sx={{ width: '100%', maxWidth: 220 }}>
                        <CardArtwork
                          side="front"
                          card={{
                            id: 'PREVIEW-LIVE',
                            orderId: 'PREVIEW-ORDER',
                            personId: selectedPerson.id,
                            personType: selectedPerson.type,
                            templateId: selectedTemplate.id,
                            verificationRef: 'IA-PREVIEW-0001',
                            status: 'GENERATED',
                            generatedAt: PREVIEW_GENERATED_AT,
                            artworkVersion: 1,
                          }}
                          person={selectedPerson}
                          template={selectedTemplate}
                          institution={store.institution}
                        />
                      </Box>
                    ) : (
                      <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
                        <CreditCard size={36} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>Select a person and template</Typography>
                        <Typography variant="caption">The live card artwork will render here</Typography>
                      </Box>
                    )}
                  </Box>

                  {/* Summary Spec List */}
                  <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: border, bgcolor: isDark ? '#141416' : '#fff' }}>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', display: 'block', mb: 1 }}>
                      SUMMARY METADATA
                    </Typography>
                    <Grid container spacing={1.5}>
                      <Grid size={{ xs: 6 }}>
                        <Typography variant="caption" color="text.secondary">Recipient</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedPerson?.name ?? ' - '}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6 }}>
                        <Typography variant="caption" color="text.secondary">ID / Roll</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedPerson?.rollNumber ?? selectedPerson?.id ?? ' - '}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6 }}>
                        <Typography variant="caption" color="text.secondary">Institution</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{store.institution.name}</Typography>
                      </Grid>
                    </Grid>
                  </Box>
                </Box>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* TAB 2: ORDERS MANAGEMENT */}
        {tab === 2 && (
          <Card sx={{ borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: cardBg, boxShadow: 'none', overflow: 'hidden' }}>
            {/* Filter Toolbar */}
            <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: 1.5 }}>
              <TextField
                size="small"
                placeholder="Search orders by ref or person..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                InputProps={{
                  startAdornment: <Search size={15} style={{ marginRight: 8, color: '#94a3b8' }} />,
                }}
                sx={{
                  flexGrow: 1,
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2,
                    fontSize: '0.82rem',
                    bgcolor: isDark ? '#121212' : '#ffffff',
                  },
                }}
              />

              <Select
                size="small"
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                sx={compactBareSelectSx}
              >
                <MenuItem value="ALL" sx={compactMenuItemSx}>All Statuses</MenuItem>
                <MenuItem value="PENDING" sx={compactMenuItemSx}>Pending</MenuItem>
                <MenuItem value="APPROVED" sx={compactMenuItemSx}>Approved</MenuItem>
                <MenuItem value="GENERATED" sx={compactMenuItemSx}>Generated</MenuItem>
                <MenuItem value="ISSUED" sx={compactMenuItemSx}>Issued</MenuItem>
              </Select>

              <Button
                size="small"
                variant="outlined"
                startIcon={csvDownloading
                  ? <CircularProgress size={13} color="inherit" />
                  : <Download size={13} />}
                disabled={csvDownloading}
                onClick={() => void onDownloadCsv()}
                sx={{
                  minWidth: 120,
                  height: 38,
                  borderRadius: 2,
                  fontSize: '0.8rem',
                  textTransform: 'none',
                  borderColor: brandTeal,
                  color: brandTeal,
                  whiteSpace: 'nowrap',
                }}
              >
                {csvDownloading ? 'Preparingâ€¦' : 'Download CSV'}
              </Button>
            </Box>

            {/* Orders Table */}
            <Box sx={{ width: '100%', overflowX: 'auto' }}>
              <Table size="small">
              <TableHead sx={{ bgcolor: headerBg }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Order Ref</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Recipient Person</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Template</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Status</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
                      <ClipboardList size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>No card orders found</Typography>
                      <Typography variant="caption">Book a new card to begin</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders
                    .slice(ordersPage * ordersRowsPerPage, ordersPage * ordersRowsPerPage + ordersRowsPerPage)
                    .map((order) => {
                      const person = directoryPeople.find((p) => p.id === order.personId)
                      const template = store.templates.find((t) => t.id === order.templateId)
                      const card = store.cards.find((c) => c.orderId === order.id)

                      return (
                        <TableRow
                          key={order.id}
                          sx={{
                            '&:hover': { bgcolor: isDark ? '#18181b' : '#f8fafc' },
                          }}
                        >
                          <TableCell sx={{ fontWeight: 600, fontSize: '0.8rem', fontFamily: 'monospace' }}>
                            {order.ref}
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                              <Avatar
                                sx={{
                                  width: 28,
                                  height: 28,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  bgcolor: alpha(brandTeal, 0.15),
                                  color: brandTeal,
                                }}
                              >
                                {getInitials(person?.name)}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                                  {person?.name ?? order.personId}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {person?.rollNumber ?? person?.designation ?? order.personType}
                                </Typography>
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography
                              sx={{
                                fontFamily: 'monospace',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: 'text.primary',
                              }}
                            >
                              {template?.code ?? '-'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <StatusChip status={order.status} />
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={1} justifyContent="flex-end" useFlexGap flexWrap="wrap">
                              {order.status === 'PENDING' && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  startIcon={<Check size={12} />}
                                  onClick={() => onAction('approve', order.id)}
                                  sx={{
                                    borderRadius: 1.5,
                                    fontSize: '0.72rem',
                                    textTransform: 'none',
                                    bgcolor: '#10b981',
                                    '&:hover': { bgcolor: '#059669' },
                                  }}
                                >
                                  Approve
                                </Button>
                              )}
                              {!card && order.status === 'APPROVED' && (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<Sparkles size={12} />}
                                  onClick={() => onAction('generate', order.id)}
                                  sx={{
                                    borderRadius: 1.5,
                                    fontSize: '0.72rem',
                                    textTransform: 'none',
                                    borderColor: brandTeal,
                                    color: brandTeal,
                                  }}
                                >
                                  Generate
                                </Button>
                              )}
                              {!card && order.status === 'PENDING' && (
                                <Tooltip title="Approve the order first">
                                  <span>
                                    <Button size="small" variant="outlined" disabled sx={{ borderRadius: 1.5, fontSize: '0.72rem' }}>
                                      Generate
                                    </Button>
                                  </span>
                                </Tooltip>
                              )}
                              {card && card.status === 'GENERATED' && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  startIcon={<ShieldCheck size={12} />}
                                  onClick={() => onAction('issue', order.id)}
                                  sx={{
                                    borderRadius: 1.5,
                                    fontSize: '0.72rem',
                                    textTransform: 'none',
                                    bgcolor: brandTeal,
                                  }}
                                >
                                  Issue
                                </Button>
                              )}
                              {card && (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<Eye size={12} />}
                                  onClick={() => onCardAction('preview', card)}
                                  sx={{
                                    borderRadius: 1.5,
                                    fontSize: '0.72rem',
                                    textTransform: 'none',
                                    borderColor: border,
                                    color: 'text.secondary',
                                  }}
                                >
                                  Preview
                                </Button>
                              )}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      )
                    })
                )}
              </TableBody>
              </Table>
            </Box>

            <TablePagination
              component="div"
              count={filteredOrders.length}
              page={ordersPage}
              onPageChange={(_e, p) => setOrdersPage(p)}
              rowsPerPage={ordersRowsPerPage}
              onRowsPerPageChange={(e) => {
                setOrdersRowsPerPage(parseInt(e.target.value, 10))
                setOrdersPage(0)
              }}
              rowsPerPageOptions={[5, 10, 25]}
            />
          </Card>
        )}

        {/* TAB 3: CARDS DIRECTORY */}
        {tab === 3 && (
          <Card sx={{ borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: cardBg, boxShadow: 'none', overflow: 'hidden' }}>
            {/* Filter Toolbar */}
            <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: 1.5 }}>
              <TextField
                size="small"
                placeholder="Search cards by ID, holder name, or roll number..."
                value={cardSearch}
                onChange={(e) => setCardSearch(e.target.value)}
                InputProps={{
                  startAdornment: <Search size={15} style={{ marginRight: 8, color: '#94a3b8' }} />,
                }}
                sx={{
                  flexGrow: 1,
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2,
                    fontSize: '0.82rem',
                    bgcolor: isDark ? '#121212' : '#ffffff',
                  },
                }}
              />

              <Select
                size="small"
                value={cardStatusFilter}
                onChange={(e) => setCardStatusFilter(e.target.value)}
                sx={compactBareSelectSx}
              >
                <MenuItem value="ALL" sx={compactMenuItemSx}>All Statuses</MenuItem>
                <MenuItem value="ISSUED" sx={compactMenuItemSx}>Issued</MenuItem>
                <MenuItem value="ACTIVE" sx={compactMenuItemSx}>Active</MenuItem>
                <MenuItem value="BLOCKED" sx={compactMenuItemSx}>Blocked</MenuItem>
              </Select>

              <Button
                size="small"
                variant="outlined"
                startIcon={cardsCsvDownloading
                  ? <CircularProgress size={13} color="inherit" />
                  : <Download size={13} />}
                disabled={cardsCsvDownloading}
                onClick={() => void onDownloadCardsCsv()}
                sx={{
                  minWidth: 120,
                  height: 38,
                  borderRadius: 2,
                  fontSize: '0.8rem',
                  textTransform: 'none',
                  borderColor: brandTeal,
                  color: brandTeal,
                  whiteSpace: 'nowrap',
                }}
              >
                {cardsCsvDownloading ? 'Preparingâ€¦' : 'Download CSV'}
              </Button>
            </Box>

            {/* Cards Table */}
            <Table size="small">
              <TableHead sx={{ bgcolor: headerBg }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Card ID</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Cardholder</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Template</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Verification Code</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Status</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.78rem' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredCards.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
                      <CreditCard size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>No identity cards issued yet</Typography>
                      <Typography variant="caption">Approve and generate cards in the Orders tab</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCards
                    .slice(cardsPage * cardsRowsPerPage, cardsPage * cardsRowsPerPage + cardsRowsPerPage)
                    .map((card) => {
                      const person = directoryPeople.find((p) => p.id === card.personId)
                      const template = store.templates.find((t) => t.id === card.templateId)

                      return (
                        <TableRow
                          key={card.id}
                          sx={{
                            '&:hover': { bgcolor: isDark ? '#18181b' : '#f8fafc' },
                          }}
                        >
                          <TableCell sx={{ fontWeight: 600, fontSize: '0.8rem', fontFamily: 'monospace' }}>
                            {card.id}
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                              <Avatar
                                sx={{
                                  width: 28,
                                  height: 28,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  bgcolor: alpha(brandTeal, 0.15),
                                  color: brandTeal,
                                }}
                              >
                                {getInitials(person?.name)}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                                  {person?.name ?? card.personId}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {person?.rollNumber ?? person?.designation ?? card.personType}
                                </Typography>
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography
                              sx={{
                                fontFamily: 'monospace',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: 'text.primary',
                              }}
                            >
                              {template?.code ?? '-'}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>
                            {card.verificationRef}
                          </TableCell>
                          <TableCell>
                            <StatusChip status={card.status} />
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                              <Button
                                size="small"
                                variant="contained"
                                startIcon={<Eye size={12} />}
                                onClick={() => onCardAction('preview', card)}
                                sx={{
                                  borderRadius: 1.5,
                                  fontSize: '0.72rem',
                                  textTransform: 'none',
                                  bgcolor: brandTeal,
                                  '&:hover': { bgcolor: '#0f766e' },
                                }}
                              >
                                View / Print
                              </Button>
                              <Tooltip title="Regenerate artwork without changing card number">
                                <IconButton
                                  size="small"
                                  onClick={() => onCardAction('regenerate', card)}
                                  sx={{ borderRadius: 1.5, border: '1px solid', borderColor: border }}
                                >
                                  <RotateCcw size={13} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Report Lost or Stolen">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => onCardAction('lost', card)}
                                  sx={{ borderRadius: 1.5, border: '1px solid', borderColor: border }}
                                >
                                  <AlertTriangle size={13} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      )
                    })
                )}
              </TableBody>
            </Table>

            <TablePagination
              component="div"
              count={filteredCards.length}
              page={cardsPage}
              onPageChange={(_e, p) => setCardsPage(p)}
              rowsPerPage={cardsRowsPerPage}
              onRowsPerPageChange={(e) => {
                setCardsRowsPerPage(parseInt(e.target.value, 10))
                setCardsPage(0)
              }}
              rowsPerPageOptions={[5, 10, 25]}
            />
          </Card>
        )}

        {/* TAB 4: BULK ISSUE */}
        {tab === 4 && (
          <Card sx={{ borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: cardBg, boxShadow: 'none', overflow: 'hidden' }}>
            <Box sx={{
              p: 1.5, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg,
              display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1,
            }}>
              <TextField
                size="small"
                placeholder="Search name, roll number or email"
                value={bulkSearch}
                onChange={(e) => setBulkSearch(e.target.value)}
                InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 8, color: '#94a3b8' }} /> }}
                sx={{
                  flex: '1 1 220px',
                  maxWidth: { md: 340 },
                  '& .MuiOutlinedInput-root': {
                    height: 36, borderRadius: 2, fontSize: '0.8rem',
                    bgcolor: isDark ? '#121212' : '#ffffff',
                  },
                }}
              />
              <Select
                size="small"
                value={bulkRole}
                onChange={(e) => {
                  setBulkRole(e.target.value as PersonType)
                  setBulkClass('ALL')
                  setBulkSection('ALL')
                  setBulkSelected([])
                  setBulkTemplateOverrides({})
                  setBulkTemplateDefaultId('')
                  setBulkResult(null)
                }}
                renderValue={(value) => ROLE_LABELS[value as PersonType]}
                sx={{ ...compactBareSelectSx, minWidth: 118 }}
              >
                {bulkRoles.map((role) => (
                  <MenuItem key={role} value={role} sx={compactMenuItemSx}>{ROLE_LABELS[role]}</MenuItem>
                ))}
              </Select>
              {bulkRole === 'student' && (
                <>
                  <Select
                    size="small"
                    value={bulkClass}
                    onChange={(e) => setBulkClass(e.target.value)}
                    renderValue={(value) => (value === 'ALL' ? 'All classes' : `Class ${value}`)}
                    sx={{ ...compactBareSelectSx, minWidth: 132 }}
                  >
                    <MenuItem value="ALL" sx={compactMenuItemSx}>All classes</MenuItem>
                    {bulkClassOptions.map((value) => (
                      <MenuItem key={value} value={value} sx={compactMenuItemSx}>Class {value}</MenuItem>
                    ))}
                  </Select>
                  <Select
                    size="small"
                    value={bulkSection}
                    onChange={(e) => setBulkSection(e.target.value)}
                    renderValue={(value) => (value === 'ALL' ? 'All sections' : `Section ${value}`)}
                    sx={{ ...compactBareSelectSx, minWidth: 148 }}
                  >
                    <MenuItem value="ALL" sx={compactMenuItemSx}>All sections</MenuItem>
                    {bulkSectionOptions.map((value) => (
                      <MenuItem key={value} value={value} sx={compactMenuItemSx}>Section {value}</MenuItem>
                    ))}
                  </Select>
                </>
              )}
            </Box>

            {/* Pre-flight summary */}
            <Box sx={{
              px: 1.5, py: 0.9, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5,
              borderBottom: '1px solid', borderColor: border,
            }}>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexWrap: 'wrap', rowGap: 0.5 }}>
                <Typography sx={{ fontSize: '0.74rem', color: 'text.secondary' }}>Default template</Typography>
                <Select
                  size="small"
                  value={bulkDefaultTemplate?.id ?? ''}
                  onChange={(e) => setBulkTemplateDefaultId(e.target.value)}
                  disabled={bulkTemplates.length === 0}
                  renderValue={(value) => {
                    const template = bulkTemplates.find((item) => item.id === value)
                    return template ? template.name : 'No template'
                  }}
                  sx={{ ...compactBareSelectSx, minWidth: 160, height: 30 }}
                >
                  {bulkTemplates.map((template) => (
                    <MenuItem key={template.id} value={template.id} sx={compactMenuItemSx}>
                      {template.name}
                    </MenuItem>
                  ))}
                </Select>
                <Button
                  size="small"
                  onClick={applyBulkTemplateToSelected}
                  disabled={bulkSelected.length === 0 || !bulkDefaultTemplate}
                  sx={{
                    minWidth: 0, px: 0.75, textTransform: 'none',
                    fontSize: '0.72rem', color: brandTeal,
                  }}
                >
                  Apply to selected
                </Button>
                <Tooltip title="Each row can use its own template. The default applies to rows you have not changed individually.">
                  <Box component="span" sx={{ display: 'inline-flex', color: 'text.disabled', cursor: 'help' }}>
                    <Info size={13} />
                  </Box>
                </Tooltip>
              </Stack>
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ ml: 'auto', flexWrap: 'wrap' }}>
                <Typography
                  sx={{
                    fontSize: '0.74rem',
                    fontWeight: bulkSelected.length > 0 ? 700 : 400,
                    color: bulkSelected.length > 0 ? brandTeal : 'text.secondary',
                  }}
                >
                  {bulkSelected.length} selected
                </Typography>
                <Box sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.disabled' }} />
                <Typography sx={{ fontSize: '0.74rem' }}>
                  <Box component="span" sx={{ fontWeight: 700 }}>{bulkReady.length}</Box> ready
                </Typography>
                <Box sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.disabled' }} />
                <Typography sx={{ fontSize: '0.74rem', color: bulkBlocked.length ? 'warning.main' : 'text.secondary' }}>
                  {bulkBlocked.length} already issued or booked
                </Typography>
                <Box sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.disabled' }} />
                <Typography sx={{ fontSize: '0.74rem', color: bulkMissingPhoto.length ? 'warning.main' : 'text.secondary' }}>
                  {bulkMissingPhoto.length} without photo
                </Typography>
              </Stack>
            </Box>

            {bulkResult && (
              <Alert
                severity={bulkResult.failed ? 'error' : 'success'}
                onClose={() => setBulkResult(null)}
                sx={{ mx: 1.5, my: 1.25, borderRadius: 2, fontSize: '0.8rem' }}
              >
                {bulkResult.failed
                  ? `Bulk issue failed: ${bulkResult.failed}`
                  : `${bulkResult.issued} card${bulkResult.issued === 1 ? '' : 's'} issued${bulkResult.skipped ? `, ${bulkResult.skipped} skipped` : ''}.`}
              </Alert>
            )}

            <TableContainer>
            <Table size="small" sx={{ '& .MuiTableCell-root': { px: 1.5, borderColor: border } }}>
              <TableHead sx={{ bgcolor: headerBg }}>
                <TableRow>
                  <TableCell padding="checkbox" sx={{ width: 46 }}>
                    <Checkbox
                      size="small"
                      checked={allBulkVisibleSelected}
                      indeterminate={bulkReady.some((row) => bulkSelectedSet.has(row.person.id)) && !allBulkVisibleSelected}
                      onChange={toggleBulkAll}
                      disabled={bulkReady.length === 0}
                      inputProps={{ 'aria-label': 'Select everyone in this view without a card' }}
                    />
                  </TableCell>
                  {['Cardholder', 'Class / Section', 'Template', 'Status'].map((label) => (
                    <TableCell
                      key={label}
                      sx={{
                        py: 1, fontSize: '0.7rem', fontWeight: 700,
                        letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary',
                      }}
                    >
                      {label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {bulkRows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} sx={{ py: 7, border: 0 }}>
                      <Stack spacing={1} alignItems="center" sx={{ color: 'text.secondary' }}>
                        <Users size={22} />
                        <Typography sx={{ fontSize: '0.84rem' }}>
                          {directoryLoading ? 'Loading directory...' : 'No people match these filters.'}
                        </Typography>
                      </Stack>
                    </TableCell>
                  </TableRow>
                )}
                {bulkPageRows.map(({ person, existing, hasPhoto }) => {
                  const selected = bulkSelectedSet.has(person.id)
                  const requestedTemplateId = bulkTemplateOverrides[person.id] ?? bulkDefaultTemplate?.id ?? ''
                  const rowTemplate = bulkTemplates.find((template) => template.id === requestedTemplateId)
                    ?? bulkDefaultTemplate
                  return (
                    <TableRow
                      key={person.id}
                      hover={!existing}
                      selected={selected}
                      onClick={() => {
                        if (!existing) toggleBulkGroup(person.id)
                      }}
                      sx={{
                        opacity: existing ? 0.62 : 1,
                        cursor: existing ? 'default' : 'pointer',
                        '& .MuiTableCell-root': { py: 1 },
                      }}
                    >
                      <TableCell
                        padding="checkbox"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Checkbox
                          size="small"
                          checked={selected}
                          disabled={Boolean(existing)}
                          onChange={() => toggleBulkGroup(person.id)}
                          inputProps={{ 'aria-label': `Select ${person.name}'s class and section` }}
                        />
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1.1} alignItems="center">
                          <Avatar
                            src={person.photo || person.photoUrl}
                            sx={{ width: 30, height: 30, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha(brandTeal, 0.12), color: brandTeal }}
                          >
                            {getInitials(person.name)}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Stack direction="row" spacing={0.6} alignItems="center">
                              <Typography noWrap sx={{ fontSize: '0.82rem', fontWeight: 600 }}>
                                {person.name}
                              </Typography>
                              {!hasPhoto && (
                                <Tooltip title="No photo on file — the card will print with a placeholder">
                                  <Box
                                    sx={{
                                      width: 6, height: 6, borderRadius: '50%',
                                      bgcolor: 'warning.main', flexShrink: 0,
                                    }}
                                  />
                                </Tooltip>
                              )}
                            </Stack>
                            <Typography noWrap sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
                              {person.rollNumber
                                ? `Roll ${person.rollNumber}`
                                : person.admissionNo
                                  ? `Adm ${person.admissionNo}`
                                  : person.email ?? '—'}
                            </Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography noWrap sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
                          {[person.className, person.section].filter(Boolean).join(' · ') || person.department || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell onClick={selected ? (event) => event.stopPropagation() : undefined}>
                        {selected ? (
                          <Select
                            size="small"
                            value={rowTemplate?.id ?? ''}
                            onChange={(event) => {
                              const templateId = event.target.value
                              setBulkTemplateOverrides((current) => ({ ...current, [person.id]: templateId }))
                            }}
                            disabled={Boolean(existing) || bulkTemplates.length === 0}
                            renderValue={(value) => {
                              const template = bulkTemplates.find((item) => item.id === value)
                              return template?.name ?? '—'
                            }}
                            inputProps={{ 'aria-label': `Template for ${person.name}` }}
                            sx={{
                              minWidth: 140, maxWidth: 190, height: 30, borderRadius: 1.5,
                              fontSize: '0.74rem',
                              '& fieldset': { borderColor: border },
                              '& .MuiSelect-select': {
                                py: 0.5, px: 1, overflow: 'hidden',
                                textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                              },
                              '& .MuiSelect-select.Mui-disabled': { WebkitTextFillColor: 'inherit' },
                            }}
                          >
                            {bulkTemplates.map((template) => (
                              <MenuItem key={template.id} value={template.id} sx={compactMenuItemSx}>
                                {template.name}
                              </MenuItem>
                            ))}
                          </Select>
                        ) : (
                          <Tooltip title={rowTemplate ? rowTemplate.name : 'No template available'}>
                            <Typography
                              noWrap
                              sx={{
                                display: 'block', maxWidth: 190,
                                fontSize: '0.74rem', color: 'text.secondary',
                              }}
                            >
                              {rowTemplate?.name ?? '—'}
                            </Typography>
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: existing ? 'warning.main' : 'success.main' }}>
                          {existing ? (existing.kind === 'order' ? 'Booked' : 'Issued') : 'Ready'}
                        </Typography>
                        {existing && (
                          <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary' }}>
                            {existing.status}
                          </Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            </TableContainer>

            <TablePagination
              component="div"
              count={bulkRows.length}
              page={bulkSafePage}
              onPageChange={(_event, page) => setBulkPage(page)}
              rowsPerPage={bulkRowsPerPage}
              onRowsPerPageChange={(event) => {
                setBulkRowsPerPage(parseInt(event.target.value, 10))
                setBulkPage(0)
              }}
              rowsPerPageOptions={[25, 50, 100]}
              sx={{
                borderTop: '1px solid', borderColor: border,
                '& .MuiTablePagination-toolbar': { minHeight: 44 },
                '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { fontSize: '0.75rem' },
              }}
            />

            <Box sx={{
              px: 1.5, py: 1.25,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1,
            }}>
              <Typography sx={{ fontSize: '0.76rem', color: 'text.secondary' }}>
                {bulkRows.length} {bulkRows.length === 1 ? 'person' : 'people'}
                {' · '}
                <Box
                  component="span"
                  sx={{
                    fontWeight: bulkSelected.length > 0 ? 700 : 400,
                    color: bulkSelected.length > 0 ? brandTeal : 'inherit',
                  }}
                >
                  {bulkSelected.length} selected
                </Box>
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <Button
                  size="small"
                  onClick={() => setBulkSelected([])}
                  disabled={bulkSelected.length === 0}
                  sx={{ textTransform: 'none', fontSize: '0.78rem', color: 'text.secondary' }}
                >
                  Clear selection
                </Button>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={isBulkIssuing ? <CircularProgress size={13} color="inherit" /> : <CheckCircle2 size={14} />}
                  disabled={bulkSelected.length === 0 || isBulkIssuing || !bulkDefaultTemplate}
                  onClick={() => void onBulkIssue()}
                  sx={{
                    minWidth: 150, textTransform: 'none', fontSize: '0.8rem', borderRadius: 2,
                    bgcolor: brandTeal, boxShadow: 'none', '&:hover': { bgcolor: '#0b7c72', boxShadow: 'none' },
                  }}
                >
                  {isBulkIssuing
                    ? 'Issuing...'
                    : bulkSelected.length === 0
                      ? 'Issue cards'
                      : `Issue ${bulkSelected.length} card${bulkSelected.length === 1 ? '' : 's'}`}
                </Button>
              </Stack>
            </Box>
          </Card>
        )}
      </Reveal>

      {/* ── Card Preview & Print Modal ────────────────────────────────── */}
      <Dialog
        open={Boolean(preview && previewPerson && previewTemplate)}
        onClose={() => setPreview(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            bgcolor: cardBg,
            border: '1px solid',
            borderColor: border,
          },
        }}
      >
        <DialogTitle sx={{ px: 3, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Physical Badge Preview
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Reference: {preview?.verificationRef}
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setPreview(null)}>
            <X size={16} />
          </IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ p: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2.5 }}>
          {preview && previewPerson && previewTemplate && (
            <>
              {/* Front/Back switcher  -  arrows with a side label and position dots */}
              <Stack direction="row" alignItems="center" spacing={1.5}>
                <IconButton
                  size="small"
                  aria-label="Show front of card"
                  onClick={() => setPreviewSide('front')}
                  sx={{ border: '1px solid', borderColor: brandTeal, color: brandTeal }}
                >
                  <ChevronLeft size={18} />
                </IconButton>

                <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 118, justifyContent: 'center' }}>
                  <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: 'text.primary' }}>
                    {previewSide === 'front' ? 'Front side' : 'Back side'}
                  </Typography>
                  <Stack direction="row" spacing={0.5}>
                    <Box
                      component="button"
                      type="button"
                      aria-label="Show front of card"
                      onClick={() => setPreviewSide('front')}
                      sx={{
                        width: 8, height: 8, p: 0, borderRadius: '50%', cursor: 'pointer',
                        border: '1px solid', borderColor: brandTeal,
                        bgcolor: previewSide === 'front' ? brandTeal : 'transparent',
                        '&:hover': { bgcolor: alpha(brandTeal, 0.35) },
                      }}
                    />
                    <Box
                      component="button"
                      type="button"
                      aria-label="Show back of card"
                      onClick={() => setPreviewSide('back')}
                      sx={{
                        width: 8, height: 8, p: 0, borderRadius: '50%', cursor: 'pointer',
                        border: '1px solid', borderColor: brandTeal,
                        bgcolor: previewSide === 'back' ? brandTeal : 'transparent',
                        '&:hover': { bgcolor: alpha(brandTeal, 0.35) },
                      }}
                    />
                  </Stack>
                </Stack>

                <IconButton
                  size="small"
                  aria-label="Show back of card"
                  onClick={() => setPreviewSide('back')}
                  sx={{ border: '1px solid', borderColor: brandTeal, color: brandTeal }}
                >
                  <ChevronRight size={18} />
                </IconButton>
              </Stack>

              {/* Printable Canvas */}
              <Box
                ref={printRef}
                className="ia-idcard-print"
                sx={{
                  width: '100%',
                  maxWidth: 320,
                  boxShadow: '0 8px 28px rgba(0,0,0,0.15)',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  bgcolor: 'transparent',
                }}
              >
                <CardArtwork
                  side={previewSide}
                  card={preview}
                  person={previewPerson}
                  template={previewTemplate}
                  institution={store.institution}
                  qrValue={previewQrValue}
                />
              </Box>

              {/* flower_new_one already prints "Scan for Details" on the card. */}
              {!isFlowerNewOne && (
                <Typography variant="caption" color="text.secondary" align="center">
                  Scan the QR to verify this card online · Reference {preview.verificationRef}
                </Typography>
              )}
            </>
          )}
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            size="small"
            startIcon={<Printer size={14} />}
            onClick={printCardElement}
            sx={{ borderRadius: 2, textTransform: 'none', fontSize: '0.8rem' }}
          >
            Print Card
          </Button>
          <Button
            size="small"
            startIcon={<Download size={14} />}
            onClick={() => {
              const sides = [frontExportRef.current, backExportRef.current].filter(
                (element): element is HTMLDivElement => Boolean(element),
              )
              const qrValue = previewQrValue ?? preview?.verificationRef
              void exportCardPdf(
                sides,
                cardPdfFileName(previewPerson?.name, preview?.verificationRef),
                { qrValue },
              )
            }}
            sx={{ borderRadius: 2, textTransform: 'none', fontSize: '0.8rem' }}
          >
            Export PDF
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={() => setPreview(null)}
            sx={{ borderRadius: 2, textTransform: 'none', fontSize: '0.8rem', bgcolor: brandTeal }}
          >
            Done
          </Button>
        </DialogActions>

        {/* Off-screen artwork for the one-page, true-size PDF export.
            Both sides are mounted so the QR images are ready when exporting. */}
        {preview && previewPerson && previewTemplate && (
          <Box
            aria-hidden="true"
            sx={{ position: 'fixed', left: -10000, top: 0, width: 425, pointerEvents: 'none' }}
          >
            {(['front', 'back'] as const).map((side, index) => (
              <Box
                key={side}
                ref={side === 'front' ? frontExportRef : backExportRef}
                className="ia-card-export"
                sx={{ width: 425, mb: index === 0 ? 2 : 0 }}
              >
                <CardArtwork
                  side={side}
                  card={preview}
                  person={previewPerson}
                  template={previewTemplate}
                  institution={store.institution}
                  qrValue={previewQrValue}
                />
              </Box>
            ))}
          </Box>
        )}
      </Dialog>

      {/* ── Template Front & Back Modal ──────────────────────────────── */}
      <Dialog
        open={Boolean(templatePreview)}
        onClose={() => setTemplatePreview(null)}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            bgcolor: cardBg,
            border: '1px solid',
            borderColor: border,
          },
        }}
      >
        <DialogTitle sx={{ px: 3, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              {templatePreview ? templateDisplayName(templatePreview.name) : ''} ({templatePreview ? templateCodeLabel(templatePreview.code) : ''})
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {templatePreview ? `${templateSpec(templatePreview).audience} · v${templatePreview.version}` : ''}
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setTemplatePreview(null)} aria-label="Close template preview">
            <X size={16} />
          </IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ p: 3 }}>
          {templatePreview && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: '1fr 1fr',
                  md: 'minmax(0, 1fr) minmax(0, 1fr) 220px',
                },
                gap: { xs: 3, md: 2.5 },
                alignItems: 'start',
              }}
            >
              {(['front', 'back'] as const).map((side) => (
                <Box key={side} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                    {side.toUpperCase()} SIDE
                  </Typography>
                  <Box sx={{ width: '100%', maxWidth: 260, boxShadow: '0 8px 24px rgba(0,0,0,0.08)', borderRadius: '14px', overflow: 'hidden' }}>
                    <CardArtwork
                      side={side}
                      card={sampleCard(templatePreview)}
                      person={samplePerson(templatePreview)}
                      template={templatePreview}
                      institution={store.institution}
                    />
                  </Box>
                </Box>
              ))}
              <Box
                sx={{
                  gridColumn: { xs: '1 / -1', md: 'auto' },
                  pt: { xs: 2.5, md: 0 },
                  mt: { xs: 0.5, md: 0 },
                  pl: { md: 2.5 },
                  borderTop: { xs: '1px solid', md: 0 },
                  borderLeft: { md: '1px solid' },
                  borderColor: 'divider',
                }}
              >
                <TemplateSpecRail template={templatePreview} />
              </Box>
            </Box>
          )}
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            size="small"
            variant="contained"
            onClick={() => setTemplatePreview(null)}
            sx={{ borderRadius: 2, textTransform: 'none', bgcolor: brandTeal }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
