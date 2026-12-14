/**
 * Resolve a signed URL for one template asset (a logo or image).
 *
 * Signed URLs are short-lived, so keep them in React Query and refetch before
 * they expire instead of caching them forever.
 */
import { useQuery } from '@tanstack/react-query'
import { fetchArtifactUrl } from './useExamTemplates'

export function useArtifactUrl(artifactId: string | null | undefined) {
  return useQuery<string>({
    queryKey: ['exam-management', 'artifact-url', artifactId ?? ''],
    queryFn: () => fetchArtifactUrl(artifactId as string),
    enabled: Boolean(artifactId),
    staleTime: 4 * 60_000,
    retry: 1,
  })
}
