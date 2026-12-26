/**
 * Institution-aware rendering defaults for paper templates.
 *
 * Extracted from the Phase 5 designer so the paper preview uses exactly the
 * same defaults as the designer (institution name, address, affiliation).
 */
import type { MeContext } from '@hooks/useMeContext'
import { DEFAULT_INSTITUTION_NAME } from './designSchema'

/**
 * The paper letterhead prints the full institution name, not the short code the
 * account menu uses. Some tenants store their acronym in `display_name` (for
 * example "MRCET"), so fall back to the configured full name when the stored
 * name is just the tenant code; otherwise honour the tenant's own name.
 */
function institutionDisplayName(institution: MeContext['institution']): string {
  const display = (institution?.display_name || institution?.name || '').trim()
  const code = institution?.code?.trim()
  if (display && (!code || display.toUpperCase() !== code.toUpperCase())) {
    return display
  }
  return DEFAULT_INSTITUTION_NAME
}

export function buildInstitutionDetails(
  institution: MeContext['institution'],
): string | undefined {
  if (!institution) return undefined
  const cityLine = [institution.city, institution.state, institution.postal_code]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ')
  const address = [institution.address_line1, institution.address_line2, cityLine]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join('\n')
  const affiliation = institution.affiliation_board
    ? `Affiliated to ${institution.affiliation_board}`
    : ''
  return [address, affiliation].filter(Boolean).join('\n') || undefined
}

export function designDefaults(institution: MeContext['institution']) {
  const storedNames = [institution?.display_name, institution?.name, institution?.code]
    .map((value) => (value ?? '').trim())
    .filter(Boolean)
  return {
    institutionName: institutionDisplayName(institution),
    institutionDetails: buildInstitutionDetails(institution),
    institutionAliases: storedNames,
  }
}
