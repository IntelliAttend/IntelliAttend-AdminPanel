/**
 * Physical-credential lifecycle, mirrored from the backend state machine in
 * `app/modules/rfid/registry.py` (`_TRANSITIONS`). The UI only offers a state
 * the server will actually accept, so an operator never hits a raw 409.
 */

export const LIFECYCLE_TRANSITIONS: Record<string, string[]> = {
  IN_STOCK: ['ACTIVE', 'RETIRED'],
  ACTIVE: ['SUSPENDED', 'LOST', 'DAMAGED', 'RETURNED', 'BLOCKED'],
  SUSPENDED: ['ACTIVE', 'RETURNED', 'BLOCKED', 'LOST'],
  LOST: ['BLOCKED', 'RETIRED'],
  DAMAGED: ['BLOCKED', 'RETURNED', 'RETIRED'],
  RETURNED: ['ACTIVE', 'RETIRED', 'DESTROYED'],
  BLOCKED: ['RETIRED', 'DESTROYED'],
  RETIRED: [],
  DESTROYED: [],
}

/** Operator-facing verb for each target state. */
export const LIFECYCLE_LABELS: Record<string, string> = {
  ACTIVE: 'Activate',
  SUSPENDED: 'Suspend',
  LOST: 'Report lost',
  DAMAGED: 'Report damaged',
  RETURNED: 'Return to stock',
  BLOCKED: 'Block',
  RETIRED: 'Retire',
  DESTROYED: 'Destroy',
}

/** The states this credential may move to; empty means terminal. */
export function availableTransitions(state: string | undefined): string[] {
  if (!state) return []
  return LIFECYCLE_TRANSITIONS[state] ?? []
}

/**
 * The server blacklists a UID automatically when it moves to LOST or BLOCKED;
 * for other states the operator may opt in (e.g. a damaged card that must not
 * be reused).
 */
export function blacklistIsForced(state: string): boolean {
  return state === 'LOST' || state === 'BLOCKED'
}

/** A replacement needs a logical card to supersede. */
export function canReplace(state: string | undefined, cardId: string | undefined): boolean {
  return Boolean(cardId) && state !== 'RETIRED' && state !== 'DESTROYED'
}
