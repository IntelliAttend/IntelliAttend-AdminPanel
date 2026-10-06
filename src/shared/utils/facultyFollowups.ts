// ── Frontend-only persistence (existing Faculty Absentees followup pattern) ──
// The called/remark state lives in localStorage keyed by faculty + date + student,
// so any page can read the SAME data via these helpers without duplicating it.

export interface FacultyFollowup {
  called: boolean
  remark: string
  remark_custom?: boolean
}

export const FACULTY_FOLLOWUP_STORE_KEY = 'ia_faculty_absentee_followups'

export const todayFollowupDateKey = () =>
  new Date().toLocaleDateString('en-IN', { year: 'numeric', month: '2-digit', day: '2-digit' })

type FollowupStore = Record<string, Record<string, Record<string, FacultyFollowup>>>

export const readFacultyFollowups = (facultyKey: string, dateKey: string): Record<string, FacultyFollowup> => {
  try {
    const store = JSON.parse(localStorage.getItem(FACULTY_FOLLOWUP_STORE_KEY) || '{}') as FollowupStore
    return store?.[facultyKey]?.[dateKey] || {}
  } catch (e) {
    console.error(e)
    return {}
  }
}

export const persistFacultyFollowups = (facultyKey: string, dateKey: string, entries: Record<string, FacultyFollowup>) => {
  try {
    const store = JSON.parse(localStorage.getItem(FACULTY_FOLLOWUP_STORE_KEY) || '{}') as FollowupStore
    if (!store[facultyKey]) store[facultyKey] = {}
    store[facultyKey][dateKey] = entries
    localStorage.setItem(FACULTY_FOLLOWUP_STORE_KEY, JSON.stringify(store))
  } catch (e) {
    console.error(e)
  }
}