/**
 * Exact Phase 4 API paths for candidate groups and final selection.
 *
 * Kept in a pure module (no axios/React imports) so the paths can be unit
 * tested and reused by the hooks without duplicating strings.
 */
const PAPERS = '/api/v1/exam-papers'

export const candidatePaths = {
  groups: () => `${PAPERS}/groups`,
  group: (groupId: string) => `${PAPERS}/groups/${groupId}`,
  attachPaper: (groupId: string) => `${PAPERS}/groups/${groupId}/papers`,
  candidates: (groupId: string) => `${PAPERS}/groups/${groupId}/candidates`,
  candidate: (groupId: string, paperId: string) =>
    `${PAPERS}/groups/${groupId}/candidates/${paperId}`,
  finalSelection: (groupId: string) =>
    `${PAPERS}/groups/${groupId}/final-selection`,
} as const