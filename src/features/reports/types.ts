/** Report catalogue types - the shape of a report definition and its result. */

export interface ReportDefinition {
  code: string
  name: string
  entity: string
  module_code: string
  description: string | null
}

export interface ReportColumn {
  key: string
  label: string
  data_type: string
  group: string | null
  width: number
  is_total: boolean
  formula: string | null
}

export interface ReportResult {
  report_code: string
  name: string
  columns: ReportColumn[]
  rows: Record<string, unknown>[]
  totals: Record<string, string | number | boolean | null>
  row_count: number
}

export interface ReportSavedView {
  id: string
  name: string
  user_id: string | null
  scope_type: string
  scope_id: string | null
  visible_columns: string[]
}

export interface ReportDefinitionDetail {
  code: string
  name: string
  description: string | null
  entity: string
  module_code: string
  default_columns: string[]
  default_filters: Record<string, unknown>
  columns: ReportColumn[]
}
