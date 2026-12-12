/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery } from '@tanstack/react-query'
import { assertArray } from '@shared/lib/responseGuards';
import apiClient from '@config/apiClient'

export interface ClassData {
  id: string
  department: string
  departmentName?: string
  departmentCode?: string
  year?: number
  studyYear?: number
  section: string
  section_id?: string
  class_level?: string
  classTeacher: string
  room: string
  studentCount?: number
  subjectName: string
  subjectCode: string
  shortName?: string
  startTime: string
  endTime: string
  dayOfWeek: string
  slotType: string
  slotDefId?: string
  overrideFacultyId?: string
  overrideFacultyName?: string
  overrideSubjectName?: string
  overrideSubjectCode?: string
  overrideRoom?: string
  overrideRoomId?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function apiToClassData(item: any): ClassData {
  let parsedDept = item.department || '';
  let parsedSec = item.section || '';
  
  const sectionId = item.section_id || '';
  let parsedYear: number | undefined = item.year;

  if (sectionId) {
    // Extract year from section_id suffix (e.g., "CSE-AIML-C_2026" -> 2026)
    const yearMatch = sectionId.match(/_(\d{4})$/);
    if (yearMatch) {
      parsedYear = parseInt(yearMatch[1]);
    }

    // Extract part before year (e.g., "CSE-AIML-C_2025" -> "CSE-AIML-C")
    const deptSecPart = sectionId.split('_')[0];
    
    if (deptSecPart.includes('-')) {
      const parts = deptSecPart.split('-');
      parsedSec = parts[parts.length - 1]; // "C"
      parsedDept = parts.slice(0, -1).join('-'); // "CSE-AIML"
    } else if (deptSecPart.includes('_')) {
      const parts = deptSecPart.split('_');
      parsedSec = parts[parts.length - 1];
      parsedDept = parts.slice(0, -1).join('-');
    } else {
      parsedDept = deptSecPart;
    }
  } else {
    // Fallback to splitting by hyphen/underscore on section if section_id is not present
    const sec = item.section || '';
    if (sec.includes('-')) {
      const parts = sec.split('-');
      parsedSec = parts[parts.length - 1];
      parsedDept = parts.slice(0, -1).join('-');
    } else if (sec.includes('_')) {
      const parts = sec.split('_');
      parsedSec = parts[parts.length - 1];
      parsedDept = parts.slice(0, -1).join('-');
    }
  }

  // Clean default values
  if (!parsedDept || parsedDept.trim() === '') {
    parsedDept = 'N/A';
  }
  if (!parsedSec || parsedSec.trim() === '') {
    parsedSec = 'N/A';
  }

  // Handle day of week: format "monday" to "Monday"
  const rawDay = item.day_of_week || item.dayOfWeek || 'N/A';
  const dayOfWeek = rawDay !== 'N/A'
    ? rawDay.charAt(0).toUpperCase() + rawDay.slice(1).toLowerCase()
    : 'N/A';

  // Canonical values from DB (section → program → department chain)
  const dbDeptName: string = item.department || ''
  const dbDeptCode: string = item.department_code || ''

  // Study year from section name, e.g. "CSE_AIML_3C" -> 3
  const studyYearMatch = (item.section || '').match(/_(\d)[A-E]$/i)

  return {
    id: item.slot_id || item.id || String(Math.random()),
    department: parsedDept,
    departmentName: dbDeptName || undefined,
    departmentCode: dbDeptCode || undefined,
    studyYear: studyYearMatch ? parseInt(studyYearMatch[1]) : undefined,
    section: parsedSec,
    section_id: item.section_id || undefined,
    class_level: item.class_level || undefined,
    classTeacher:
      item.faculty_emails?.[0] ||
      item.class_teacher ||
      item.classTeacher ||
      'Unknown',
    room: item.room || item.room_number || 'N/A',
    studentCount: item.student_count || item.enrollment || 0,
    subjectName: item.subject_name || item.subjectName || 'N/A',
    subjectCode: item.subject_code || item.subjectCode || 'N/A',
    shortName: item.short_name || undefined,
    startTime: item.start_time || item.startTime || '--:--',
    endTime: item.end_time || item.endTime || '--:--',
    dayOfWeek: dayOfWeek,
    year: parsedYear,
    slotType: item.slot_type || item.slotType || 'regular',
    slotDefId: item.slot_definition_id || item.slotDefId || '',
    overrideFacultyId: item.override_faculty_id || null,
    overrideFacultyName: item.override_faculty_name || null,
    overrideRoom: item.override_room || null,
    overrideRoomId: item.override_room_id || null,
  }
}

export const useClasses = () => {
  const {
    data = [],
    isLoading: loading,
    error,
    refetch,
  } = useQuery<ClassData[]>({
    queryKey: ['admin', 'timetable-slots'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/timetable-slots')
      return assertArray(data, '/api/v2/admin/timetable-slots').map(apiToClassData)
    },
  })

  return { classes: data, loading, error, refetch }
}
