/** Canonical artifact contract. Every feature consumes these shapes. */

export interface ArtifactUploadResult {
  artifact_id: string
  sha256: string
  security_status: string
  size_bytes: number
}

export interface ArtifactDescriptor {
  artifact_id: string
  file_name: string
  mime: string
  size_bytes: number
  security_status: string
}

export interface ArtifactUrlResult {
  url: string
  expires_in: number
}

export interface ArtifactListResult {
  items: ArtifactDescriptor[]
}
