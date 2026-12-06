/** Contract types for the generic workflow engine and document series. */

export interface WorkflowDefinition {
  code: string
  module_code: string
  entity: string
  name: string
  description: string | null
  initial_state: string
  version: number
}

export interface AvailableAction {
  action: string
  label: string
  to_state: string
  required_capability: string | null
  allowed: boolean
  requires_comment: boolean
  is_terminal: boolean
}

export interface HistoryEntry {
  action: string
  from_state: string
  to_state: string
  actor_id: string | null
  at: string
  comment?: string | null
}

export interface WorkflowInstance {
  id: string
  workflow_code: string
  entity_type: string
  entity_id: string
  state: string
  payload: Record<string, unknown>
  context: Record<string, unknown>
  history: HistoryEntry[]
  created_by: string | null
  created_at: string
  due_at: string | null
  closed_at: string | null
  available_actions?: AvailableAction[]
}

export interface InboxItem {
  id: string
  workflow_code: string
  entity_type: string
  entity_id: string
  state: string
  due_at: string | null
  actions: AvailableAction[]
}

export interface WorkflowStartRequest {
  workflow_code: string
  entity_type: string
  entity_id: string
  payload?: Record<string, unknown>
  context?: Record<string, unknown>
}

export interface WorkflowActRequest {
  action: string
  comment?: string | null
  context_patch?: Record<string, unknown> | null
  fee_structure_id?: string | null
}

export interface SeriesState {
  series_key: string
  scope_chain: string
  fiscal_key: string
  prefix: string
  suffix: string
  padding: number
  next_value: number
  last_issued_value: number | null
  last_issued_at: string | null
  is_active: boolean
}

export interface AllocatedNumber {
  value: number
  number: string
  series_key: string
  scope_chain: string
  fiscal_key: string
}
