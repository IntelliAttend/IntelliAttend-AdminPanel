/**
 * Upload a picture for authored paper content.
 *
 * The durable `artifact_id` is what gets stored; the signed URL is only used
 * to show the image immediately in the editor. `contentNodes.stripRuntimeAttrs`
 * removes such URLs before a draft is saved.
 */
import apiClient from '@config/apiClient'

export interface UploadedPaperImage {
  artifactId: string
  url: string
  alt: string
}

export async function uploadPaperImage(file: File): Promise<UploadedPaperImage> {
  const form = new FormData()
  form.append('file', file)
  // `kind` names an artifact policy, not the MIME family. `image` is not a
  // policy; examination images and diagrams use `exam_asset`, whose policy
  // accepts PNG/JPEG/WebP and scopes retention to the examinations module.
  form.append('kind', 'exam_asset')
  // `exam_paper_question` is not an allowed entity type either. Question
  // images belong to the paper while the draft is being authored; they are
  // re-bound to the version when the paper is saved (see PaperService).
  form.append('entity_type', 'exam_paper')
  const { data } = await apiClient.post('/api/v1/artifacts', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  const artifactId = (data as { artifact_id?: string })?.artifact_id
  if (!artifactId) throw new Error('The upload did not return an artifact id.')
  const urlResponse = await apiClient.get(`/api/v1/artifacts/${artifactId}/url`)
  const url = (urlResponse.data as { url?: string })?.url
  if (!url) throw new Error('No signed URL was returned for the image.')
  return { artifactId, url, alt: file.name }
}