export interface SectionSummary {
  section_id: string
  section_name: string
  total_students: number
  present: number
  absent: number
  percentage: number
  sessions_count: number
}

export interface DailySummaryData {
  date: string
  student_filter: string
  total_students: number
  total_present: number
  total_absent: number
  overall_percentage: number
  sections: SectionSummary[]
}

export interface StudentDailyStatus {
  date: string
  status: 'P' | 'A' | '-'
  sessionCount?: number
}

export interface StudentDetailRecord {
  sNo: number
  rollNumber: string
  studentName: string
  attendanceByDate: Record<string, 'P' | 'A' | '-'>
  totalPresent: number
  totalClasses: number
  percentage: number
  isDetained?: boolean
}

export interface SectionDetailData {
  sectionId: string
  sectionName: string
  academicYear?: string
  semester?: string
  dates: string[]
  students: StudentDetailRecord[]
  overallStats: {
    totalStudents: number
    averagePercentage: number
    eligibleCount: number
    condonationCount: number
    detainedCount: number
  }
}

export interface DetailedReportData {
  department: string
  academicYear?: string
  dates: string[]
  studentFilter: string
  sections: SectionDetailData[]
}

export interface ReportBranding {
  collegeLogoBase64?: string
  appLogoBase64?: string
  institutionName: string
  institutionSubtitle: string
  department: string
  reportTitle: string
}

export interface PageMetrics {
  pageW: number
  pageH: number
  contentW: number
  margin: {
    top: number
    bottom: number
    left: number
    right: number
  }
}
