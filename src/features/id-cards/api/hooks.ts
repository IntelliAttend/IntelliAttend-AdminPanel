/** React Query hooks for the ID Cards + RFID APIs. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as cards from './idCardsApi'
import * as rfid from './rfidApi'
import type {
  AssignUidInput,
  BookOrderInput,
  BulkIssueInput,
  CapabilityToggleInput,
  CreatePolicyInput,
  CreateReaderInput,
  CreateTemplateInput,
  CreateZoneInput,
  ImportCredentialsInput,
  LifecycleInput,
  RegisterUidInput,
  SimulateScanInput,
} from './types'

export const cardKeys = {
  all: ['id-cards'] as const,
  config: ['id-cards', 'config'] as const,
  templates: ['id-cards', 'templates'] as const,
  publishedTemplates: ['id-cards', 'published-templates'] as const,
  templateAssignments: ['id-cards', 'template-assignments'] as const,
  settings: ['id-cards', 'institution-settings'] as const,
  accessMatrix: ['id-cards', 'access-matrix'] as const,
  workflow: ['id-cards', 'institution-workflow'] as const,
  audit: ['id-cards', 'institution-audit'] as const,
  features: ['id-cards', 'features'] as const,
  presets: ['id-cards', 'workflow-presets'] as const,
  rfidSettings: ['rfid', 'settings'] as const,
  orders: ['id-cards', 'orders'] as const,
  cards: ['id-cards', 'cards'] as const,
  qrTokens: ['id-cards', 'qr-tokens'] as const,
  credentials: ['rfid', 'credentials'] as const,
  assignments: ['rfid', 'assignments'] as const,
  zones: ['rfid', 'zones'] as const,
  readers: ['rfid', 'readers'] as const,
  policies: ['rfid', 'policies'] as const,
  events: ['rfid', 'events'] as const,
  taps: ['rfid', 'taps'] as const,
}

const stale = 60_000

export const useAccessMatrix = () =>
  useQuery({ queryKey: cardKeys.accessMatrix, queryFn: cards.fetchAccessMatrix, staleTime: stale })

export const useSetAccessCapability = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CapabilityToggleInput) => cards.setAccessCapability(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cardKeys.accessMatrix }),
  })
}

export const usePublishedTemplates = () =>
  useQuery({ queryKey: cardKeys.publishedTemplates, queryFn: cards.fetchPublishedTemplates, staleTime: stale })

export const useTemplateAssignments = () =>
  useQuery({ queryKey: cardKeys.templateAssignments, queryFn: cards.fetchTemplateAssignments, staleTime: stale })

export const useSelectPublishedTemplate = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: cards.selectPublishedTemplate,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: cardKeys.templates })
      void client.invalidateQueries({ queryKey: cardKeys.publishedTemplates })
      void client.invalidateQueries({ queryKey: cardKeys.templateAssignments })
    },
  })
}

export const useCardQrToken = (cardId?: string) =>
  useQuery({
    queryKey: [...cardKeys.qrTokens, cardId ?? 'none'],
    queryFn: () => cards.fetchCardQrToken(cardId ?? ''),
    enabled: Boolean(cardId),
    staleTime: 60_000,
  })

// ── Stage 4: institution administration ────────────────────────────────────
export const useTenantFeatures = () =>
  useQuery({ queryKey: cardKeys.features, queryFn: cards.fetchTenantFeatures, staleTime: stale })

export const useInstitutionSettings = () =>
  useQuery({ queryKey: cardKeys.settings, queryFn: cards.fetchInstitutionSettings, staleTime: stale })

export const useUpdateInstitutionSettings = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: cards.updateInstitutionSettings,
    onSuccess: () => void client.invalidateQueries({ queryKey: cardKeys.settings }),
  })
}

export const useWorkflow = () =>
  useQuery({ queryKey: cardKeys.workflow, queryFn: cards.fetchWorkflow, staleTime: stale })

export const usePublishedPresets = () =>
  useQuery({ queryKey: cardKeys.presets, queryFn: cards.fetchPublishedPresets, staleTime: stale })

export const useUpdateWorkflow = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: cards.updateWorkflow,
    onSuccess: () => void client.invalidateQueries({ queryKey: cardKeys.workflow }),
  })
}

export const useAdoptPreset = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ presetId, reason }: { presetId: string; reason: string }) =>
      cards.adoptWorkflowPreset(presetId, reason),
    onSuccess: () => void client.invalidateQueries({ queryKey: cardKeys.workflow }),
  })
}

export const useInstitutionAudit = (limit = 50) =>
  useQuery({ queryKey: [...cardKeys.audit, limit], queryFn: () => cards.fetchInstitutionAudit(limit), staleTime: stale })

export const useRfidSettings = () =>
  useQuery({ queryKey: cardKeys.rfidSettings, queryFn: rfid.fetchRfidSettings, staleTime: stale })

export const useUpdateRfidSettings = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: rfid.updateRfidSettings,
    onSuccess: () => void client.invalidateQueries({ queryKey: cardKeys.rfidSettings }),
  })
}

export const useUpdateZoneEnabled = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ zoneId, enabled, reason }: { zoneId: string; enabled: boolean; reason: string }) =>
      rfid.updateZoneEnabled(zoneId, enabled, reason),
    onSuccess: () => void client.invalidateQueries({ queryKey: cardKeys.zones }),
  })
}

export const useUpdatePolicy = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ policyId, payload }: { policyId: string; payload: any }) =>
      rfid.updatePolicy(policyId, payload),
    onSuccess: () => void client.invalidateQueries({ queryKey: cardKeys.policies }),
  })
}

export const useDisablePolicy = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ policyId, reason }: { policyId: string; reason: string }) =>
      rfid.disablePolicy(policyId, reason),
    onSuccess: () => void client.invalidateQueries({ queryKey: cardKeys.policies }),
  })
}

// ── ID Cards queries ────────────────────────────────────────────────────────
export const useIdCardConfig = () =>
  useQuery({ queryKey: cardKeys.config, queryFn: cards.fetchConfig, staleTime: stale })

export const useTemplates = (audience?: string) =>
  useQuery({
    queryKey: [...cardKeys.templates, audience ?? 'ALL'],
    queryFn: () => cards.fetchTemplates(audience),
    staleTime: stale,
  })

export const useOrders = () =>
  useQuery({ queryKey: cardKeys.orders, queryFn: () => cards.fetchOrders(), staleTime: stale })

export const useCards = () =>
  useQuery({ queryKey: cardKeys.cards, queryFn: () => cards.fetchCards(), staleTime: stale })

// ── RFID queries ────────────────────────────────────────────────────────────
export const useCredentials = (state?: string) =>
  useQuery({
    queryKey: [...cardKeys.credentials, state ?? 'ALL'],
    queryFn: () => rfid.fetchCredentials(state),
    staleTime: stale,
  })

export const useAssignments = () =>
  useQuery({ queryKey: cardKeys.assignments, queryFn: () => rfid.fetchAssignments(), staleTime: stale })

export const useZones = () =>
  useQuery({ queryKey: cardKeys.zones, queryFn: rfid.fetchZones, staleTime: stale })

export const useReaders = () =>
  useQuery({ queryKey: cardKeys.readers, queryFn: rfid.fetchReaders, staleTime: stale })

export const usePolicies = () =>
  useQuery({ queryKey: cardKeys.policies, queryFn: () => rfid.fetchPolicies(), staleTime: stale })

export const useRfidEvents = () =>
  useQuery({ queryKey: cardKeys.events, queryFn: () => rfid.fetchRfidEvents(), staleTime: stale })

export const useTapEvents = () =>
  useQuery({ queryKey: cardKeys.taps, queryFn: () => rfid.fetchTapEvents(), staleTime: stale })

// ── ID Cards mutations ──────────────────────────────────────────────────────
function useCardsInvalidator() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: cardKeys.all })
    void queryClient.invalidateQueries({ queryKey: cardKeys.credentials })
    void queryClient.invalidateQueries({ queryKey: cardKeys.assignments })
  }
}

export const useBookOrder = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({ mutationFn: (payload: BookOrderInput) => cards.bookOrder(payload), onSuccess: invalidate })
}
export const useApproveOrder = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({ mutationFn: (orderId: string) => cards.approveOrder(orderId), onSuccess: invalidate })
}
export const useGenerateCard = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({ mutationFn: (orderId: string) => cards.generateCard(orderId), onSuccess: invalidate })
}
export const useIssueOrder = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({ mutationFn: (orderId: string) => cards.issueOrder(orderId), onSuccess: invalidate })
}
export const useIssueCard = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({ mutationFn: (cardId: string) => cards.issueCard(cardId), onSuccess: invalidate })
}
export const useReissueCard = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({
    mutationFn: ({ cardId, reason }: LifecycleInput & { cardId: string }) =>
      cards.reissueCard(cardId, reason),
    onSuccess: invalidate,
  })
}
export const useRevokeCard = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({
    mutationFn: ({ cardId, reason }: LifecycleInput & { cardId: string }) =>
      cards.revokeCard(cardId, reason),
    onSuccess: invalidate,
  })
}
export const useBulkIssue = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({ mutationFn: (payload: BulkIssueInput) => cards.bulkIssue(payload), onSuccess: invalidate })
}
export const useCreateTemplate = () => {
  const invalidate = useCardsInvalidator()
  return useMutation({ mutationFn: (payload: CreateTemplateInput) => cards.createTemplate(payload), onSuccess: invalidate })
}

// ── RFID mutations ──────────────────────────────────────────────────────────
function useRfidInvalidator() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: cardKeys.credentials })
    void queryClient.invalidateQueries({ queryKey: cardKeys.assignments })
    void queryClient.invalidateQueries({ queryKey: cardKeys.events })
    void queryClient.invalidateQueries({ queryKey: cardKeys.taps })
    void queryClient.invalidateQueries({ queryKey: cardKeys.readers })
    void queryClient.invalidateQueries({ queryKey: cardKeys.zones })
    void queryClient.invalidateQueries({ queryKey: cardKeys.policies })
  }
}

export const useRegisterUid = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({ mutationFn: (payload: RegisterUidInput) => rfid.registerUid(payload), onSuccess: invalidate })
}
export const useImportCredentials = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({
    mutationFn: (payload: ImportCredentialsInput) => rfid.importCredentials(payload),
    onSuccess: invalidate,
  })
}
export const useAssignUid = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({ mutationFn: (payload: AssignUidInput) => rfid.assignUid(payload), onSuccess: invalidate })
}
export const useSetCredentialLifecycle = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({
    mutationFn: ({ uid, payload }: { uid: string; payload: { reason: string; blacklist?: boolean; target_state?: string } }) =>
      rfid.setCredentialLifecycle(uid, payload),
    onSuccess: invalidate,
  })
}
export const useSetReaderStatus = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({
    mutationFn: ({ readerId, status }: { readerId: string; status: 'ACTIVE' | 'DISABLED' }) =>
      rfid.setReaderStatus(readerId, status),
    onSuccess: invalidate,
  })
}
export const useCreateZone = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({ mutationFn: (payload: CreateZoneInput) => rfid.createZone(payload), onSuccess: invalidate })
}
export const useCreateReader = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({ mutationFn: (payload: CreateReaderInput) => rfid.createReader(payload), onSuccess: invalidate })
}
export const useRotateReaderSecret = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({
    mutationFn: (readerId: string | number) => rfid.rotateReaderSecret(readerId),
    onSuccess: invalidate,
  })
}
export const useCreatePolicy = () => {
  const invalidate = useRfidInvalidator()
  return useMutation({ mutationFn: (payload: CreatePolicyInput) => rfid.createPolicy(payload), onSuccess: invalidate })
}
export const useLatestReaderScan = (deviceUid: string, enabled: boolean) =>
  useQuery({
    queryKey: [...cardKeys.readers, 'latest-scan', deviceUid],
    queryFn: () => rfid.fetchLatestReaderScan(deviceUid),
    enabled: enabled && Boolean(deviceUid),
    refetchInterval: enabled ? 1500 : false,
    retry: false,
  })

export const useSimulateScan = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SimulateScanInput) => rfid.simulateScan(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cardKeys.taps })
      void queryClient.invalidateQueries({ queryKey: cardKeys.events })
    },
  })
}
