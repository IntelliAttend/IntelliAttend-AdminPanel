import React, { useMemo } from 'react'
import { Box, CircularProgress } from '@mui/material'
import { useQueries } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import Curriculum from '@features/curriculum/pages/Curriculum'
import { Reveal } from '@shared/components/Reveal'
import { useFacultyTimetable, useFacultyCohorts } from '../hooks/useFaculty'

const REGULATION = 'R22'
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8]

const normalizeCourseCode = (code: string): string => String(code).trim().toUpperCase()

const FacultyCurriculum: React.FC = () => {
  const timetableQuery = useFacultyTimetable()
  const cohortsQuery = useFacultyCohorts()

  const assignedCourseCodes = useMemo(() => {
    const codes = new Set<string>()
    for (const slot of timetableQuery.data ?? []) {
      if (slot?.course_code) codes.add(normalizeCourseCode(slot.course_code))
    }
    for (const cohort of cohortsQuery.data ?? []) {
      if (cohort?.course_code) codes.add(normalizeCourseCode(cohort.course_code))
    }
    return codes
  }, [timetableQuery.data, cohortsQuery.data])

  // Reuse the existing per-semester syllabus endpoint (same query key as the
  // curriculum page itself, so the cache is shared and no page-load refetch happens).
  const syllabusQueries = useQueries({
    queries: SEMESTERS.map((sem) => ({
      queryKey: ['syllabus', 'semester', sem, REGULATION],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v2/syllabus/semester/${sem}`, {
          params: { regulation: REGULATION },
        })
        return (Array.isArray(data) ? data : []) as {
          course_code?: string
          code?: string
        }[]
      },
      staleTime: 120_000,
    })),
  })

  // The faculty's assigned semester is the one whose curriculum contains their courses.
  const assignedSemester = useMemo(() => {
    const candidates = SEMESTERS.map((sem, idx) => {
      const subjects = syllabusQueries[idx].data ?? []
      const matches = subjects.filter((s) => {
        const code = normalizeCourseCode(String(s.course_code || s.code || ''))
        return code.length > 0 && assignedCourseCodes.has(code)
      }).length
      return { sem, matches, loaded: syllabusQueries[idx].isFetched }
    })
    const best = candidates
      .filter((c) => c.loaded && c.matches > 0)
      .sort((a, b) => b.matches - a.matches || a.sem - b.sem)[0]
    return best?.sem
  }, [syllabusQueries, assignedCourseCodes])

  if (timetableQuery.isLoading || cohortsQuery.isLoading || syllabusQueries.some((q) => q.isLoading)) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Reveal as="div" delay={0.05} y={9}>
      <Curriculum assignedCourseCodes={assignedCourseCodes} initialSemester={assignedSemester} />
    </Reveal>
  )
}

export default FacultyCurriculum