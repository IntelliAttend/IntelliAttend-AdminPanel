import { createContext, useContext } from 'react'
import type { AdmissionLockArea } from '../locks'

export interface AdmissionEditContextValue {
  canEdit: (area: AdmissionLockArea) => boolean
  isEditing: (key: string) => boolean
  toggle: (key: string) => void
  hasEditing: () => boolean
}

/** Page-level edit state: which admission cards are currently unlocked for editing. */
export const AdmissionEditContext = createContext<AdmissionEditContextValue | null>(null)
export const useAdmissionEdit = () => useContext(AdmissionEditContext)

/** Whether the enclosing AdmissionSectionCard is in edit mode. */
export const CardEditableContext = createContext(false)
export const useCardEditable = () => useContext(CardEditableContext)
