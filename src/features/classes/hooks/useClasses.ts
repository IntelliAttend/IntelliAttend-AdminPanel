/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export interface ClassData {
  id: string
  department: string
  year?: number
  section: string
  classTeacher: string
  room: string
  studentCount?: number
  subjectName: string
  subjectCode: string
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

  return {
    id: item.id || item.slot_id || String(Math.random()),
    department: parsedDept,
    section: parsedSec,
    classTeacher:
      item.faculty_emails?.[0] ||
      item.class_teacher ||
      item.classTeacher ||
      'Unknown',
    room: item.room || item.room_number || 'N/A',
    studentCount: item.student_count || item.enrollment || 0,
    subjectName: item.subject_name || item.subjectName || 'N/A',
    subjectCode: item.subject_code || item.subjectCode || 'N/A',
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
      // Base schedule from the screenshot
      const baseSchedule = [
        // MONDAY
        { id: 1, subjectName: 'Deep Learning', subjectCode: 'DL', classTeacher: 'SMT', room: '4210', startTime: '09:30', endTime: '10:20', dayOfWeek: 'Monday', slotType: 'regular', slotDefId: '1' },
        { id: 2, subjectName: 'Cyber Security Essentials', subjectCode: 'CC', classTeacher: 'MSK', room: '4210', startTime: '10:20', endTime: '11:10', dayOfWeek: 'Monday', slotType: 'regular', slotDefId: '2' },
        { id: 3, subjectName: 'Computer Vision', subjectCode: 'CV', classTeacher: 'GPA', room: '4210', startTime: '11:20', endTime: '12:10', dayOfWeek: 'Monday', slotType: 'regular', slotDefId: '3' },
        { id: 4, subjectName: 'Cloud Computing', subjectCode: 'CLD', classTeacher: 'SD', room: '4210', startTime: '12:50', endTime: '13:50', dayOfWeek: 'Monday', slotType: 'regular', slotDefId: '4' },
        { id: 5, subjectName: 'Natural Language Processing', subjectCode: 'NLP', classTeacher: 'TU', room: '4210', startTime: '13:50', endTime: '14:50', dayOfWeek: 'Monday', slotType: 'regular', slotDefId: '5' },
        { id: 6, subjectName: 'Cyber Security Essentials', subjectCode: 'CC', classTeacher: 'MSK', room: '4210', startTime: '14:50', endTime: '15:50', dayOfWeek: 'Monday', slotType: 'regular', slotDefId: '6' },

        // TUESDAY
        { id: 7, subjectName: 'Cyber Security Essentials', subjectCode: 'CC', classTeacher: 'MSK', room: '4210', startTime: '09:30', endTime: '10:20', dayOfWeek: 'Tuesday', slotType: 'regular', slotDefId: '1' },
        { id: 8, subjectName: 'Computer Vision', subjectCode: 'CV', classTeacher: 'GPA', room: '4210', startTime: '10:20', endTime: '11:10', dayOfWeek: 'Tuesday', slotType: 'regular', slotDefId: '2' },
        { id: 9, subjectName: 'Cloud Computing', subjectCode: 'CLD', classTeacher: 'SD', room: '4210', startTime: '11:20', endTime: '12:10', dayOfWeek: 'Tuesday', slotType: 'regular', slotDefId: '3' },
        { id: 10, subjectName: 'Natural Language Processing', subjectCode: 'NLP', classTeacher: 'TU', room: '4210', startTime: '12:50', endTime: '13:50', dayOfWeek: 'Tuesday', slotType: 'regular', slotDefId: '4' },
        { id: 11, subjectName: 'Deep Learning', subjectCode: 'DL', classTeacher: 'SMT', room: '4210', startTime: '13:50', endTime: '14:50', dayOfWeek: 'Tuesday', slotType: 'regular', slotDefId: '5' },
        { id: 12, subjectName: 'Library', subjectCode: 'LIB', classTeacher: 'TU', room: '4210', startTime: '14:50', endTime: '15:50', dayOfWeek: 'Tuesday', slotType: 'regular', slotDefId: '6' },

        // WEDNESDAY
        { id: 13, subjectName: 'Cloud Computing', subjectCode: 'CLD', classTeacher: 'SD', room: '4210', startTime: '09:30', endTime: '10:20', dayOfWeek: 'Wednesday', slotType: 'regular', slotDefId: '1' },
        { id: 14, subjectName: 'Natural Language Processing', subjectCode: 'NLP', classTeacher: 'TU', room: '4210', startTime: '10:20', endTime: '11:10', dayOfWeek: 'Wednesday', slotType: 'regular', slotDefId: '2' },
        { id: 15, subjectName: 'Deep Learning', subjectCode: 'DL', classTeacher: 'SMT', room: '4210', startTime: '11:20', endTime: '12:10', dayOfWeek: 'Wednesday', slotType: 'regular', slotDefId: '3' },
        { id: 16, subjectName: 'Project Phase-I', subjectCode: 'Proj-I', classTeacher: 'TN', room: '4009-B', startTime: '12:50', endTime: '15:50', dayOfWeek: 'Wednesday', slotType: 'lab', slotDefId: '4' },

        // THURSDAY
        { id: 17, subjectName: 'Cyber Security Essentials', subjectCode: 'CC', classTeacher: 'MSK', room: '4210', startTime: '09:30', endTime: '10:20', dayOfWeek: 'Thursday', slotType: 'regular', slotDefId: '1' },
        { id: 18, subjectName: 'Cloud Computing', subjectCode: 'CLD', classTeacher: 'SD', room: '4210', startTime: '10:20', endTime: '11:10', dayOfWeek: 'Thursday', slotType: 'regular', slotDefId: '2' },
        { id: 19, subjectName: 'Computer Vision', subjectCode: 'CV', classTeacher: 'GPA', room: '4210', startTime: '11:20', endTime: '12:10', dayOfWeek: 'Thursday', slotType: 'regular', slotDefId: '3' },
        { id: 20, subjectName: 'Natural Language Processing Lab', subjectCode: 'NLP Lab', classTeacher: 'TU', room: '4009-B', startTime: '12:50', endTime: '15:50', dayOfWeek: 'Thursday', slotType: 'lab', slotDefId: '4' },

        // FRIDAY
        { id: 21, subjectName: 'Natural Language Processing', subjectCode: 'NLP', classTeacher: 'TU', room: '4210', startTime: '09:30', endTime: '10:20', dayOfWeek: 'Friday', slotType: 'regular', slotDefId: '1' },
        { id: 22, subjectName: 'Deep Learning', subjectCode: 'DL', classTeacher: 'SMT', room: '4210', startTime: '10:20', endTime: '11:10', dayOfWeek: 'Friday', slotType: 'regular', slotDefId: '2' },
        { id: 23, subjectName: 'Computer Vision', subjectCode: 'CV', classTeacher: 'GPA', room: '4210', startTime: '11:20', endTime: '12:10', dayOfWeek: 'Friday', slotType: 'regular', slotDefId: '3' },
        { id: 24, subjectName: 'Project Phase-I', subjectCode: 'Proj-I', classTeacher: 'TN', room: '4005', startTime: '12:50', endTime: '15:50', dayOfWeek: 'Friday', slotType: 'lab', slotDefId: '4' },

        // SATURDAY
        { id: 25, subjectName: 'Deep Learning', subjectCode: 'DL', classTeacher: 'SMT', room: '4210', startTime: '09:30', endTime: '10:20', dayOfWeek: 'Saturday', slotType: 'regular', slotDefId: '1' },
        { id: 26, subjectName: 'Cyber Security Essentials', subjectCode: 'CC', classTeacher: 'MSK', room: '4210', startTime: '10:20', endTime: '11:10', dayOfWeek: 'Saturday', slotType: 'regular', slotDefId: '2' },
        { id: 27, subjectName: 'Natural Language Processing', subjectCode: 'NLP', classTeacher: 'TU', room: '4210', startTime: '11:20', endTime: '12:10', dayOfWeek: 'Saturday', slotType: 'regular', slotDefId: '3' },
        { id: 28, subjectName: 'Cloud Computing', subjectCode: 'CLD', classTeacher: 'SD', room: '4210', startTime: '12:50', endTime: '13:50', dayOfWeek: 'Saturday', slotType: 'regular', slotDefId: '4' },
        { id: 29, subjectName: 'Computer Vision', subjectCode: 'CV', classTeacher: 'GPA', room: '4210', startTime: '13:50', endTime: '14:50', dayOfWeek: 'Saturday', slotType: 'regular', slotDefId: '5' },
        { id: 30, subjectName: 'Tutorial', subjectCode: 'TUT', classTeacher: 'TU', room: '4210', startTime: '14:50', endTime: '15:50', dayOfWeek: 'Saturday', slotType: 'regular', slotDefId: '6' },
      ];

      // Replicate the schedule across dummy departments and sections
      let mockClasses: ClassData[] = [];
      let globalIdCounter = 1;
      
      const dummyDepartments = ['CSE-AIML', 'CSE', 'ECE', 'MECH'];
      const dummySections = ['A', 'B', 'C', 'D', 'E'];
      const dummyYears = [2026, 2027, 2028, 2029];

      dummyDepartments.forEach(dept => {
        dummyYears.forEach(year => {
          dummySections.forEach(sec => {
            const mappedSchedule = baseSchedule.map(s => ({
              ...s,
              id: globalIdCounter++,
              department: dept,
              section: sec,
              year: year,
            })) as ClassData[];
            
            mockClasses = [...mockClasses, ...mappedSchedule];
          });
        });
      });
      
      try {
        const { data } = await apiClient.get('/api/v2/admin/timetable-slots')
        return data && data.length > 0 ? (data as any[]).map(apiToClassData) : mockClasses
      } catch (err) {
        return mockClasses
      }
    },
  })

  return { classes: data, loading, error, refetch }
}
