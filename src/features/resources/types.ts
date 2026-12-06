export interface ResourceItem {
  id: string
  institution_id: string
  faculty_id: string
  file_name: string
  file_size: number
  mime_type: string
  sha256_hash: string
  scope: string
  allowed_sections: string[]
  subject_code: string | null
  security_status: string
  is_active: boolean
  created_at: string | null
  can_delete?: boolean
  can_toggle?: boolean
  board_visible?: boolean
  board_render_kind?: string
}

export interface ResourceUploadResponse {
  success: boolean
  resource_id: string | null
  dedup: boolean
  error?: string | null
}

export interface PresignedUrlResponse {
  success: boolean
  url: string | null
  resource_id: string | null
  file_name: string | null
  mime_type: string | null
  expires_in: number | null
  error?: string | null
}

export interface ResourceActionResponse {
  success: boolean
  error?: string | null
}

export interface PushResponse {
  success: boolean
  broadcast_count: number
  error?: string | null
}
