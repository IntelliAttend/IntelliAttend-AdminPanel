/**
 * Section switcher for the Examination Management module.
 *
 * Templates (design), Examinations (setup + papers) and the Exam Branch review
 * workspace live under one navigation item; this bar keeps them reachable
 * without adding another sidebar entry.
 */
import { Box, Tab, Tabs } from '@mui/material'
import { useLocation, useNavigate } from 'react-router-dom'

const TEMPLATES_PATH = '/dashboard/examinations/templates'
const REVIEWS_PATH = '/dashboard/examinations/reviews'
const TRASH_PATH = '/dashboard/examinations/trash'
const EXAMS_PATH = '/dashboard/examinations'

type ExamTab = 'templates' | 'examinations' | 'review' | 'trash'

export default function ExamManagementTabs({ value }: { value?: ExamTab }) {
  const navigate = useNavigate()
  const location = useLocation()
  const active =
    value ??
    (location.pathname.startsWith(TEMPLATES_PATH)
      ? 'templates'
      : location.pathname.startsWith(REVIEWS_PATH)
        ? 'review'
        : location.pathname.startsWith(TRASH_PATH)
          ? 'trash'
          : 'examinations')

  const paths: Record<ExamTab, string> = {
    examinations: EXAMS_PATH,
    review: REVIEWS_PATH,
    trash: TRASH_PATH,
    templates: TEMPLATES_PATH,
  }

  return (
    <Box sx={{ borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
      <Tabs
        value={active}
        onChange={(_event, next: ExamTab) => navigate(paths[next])}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ minHeight: 42, px: { xs: 1, md: 2 }, '& .MuiTab-root': { minHeight: 42, textTransform: 'none' } }}
      >
        <Tab value="examinations" label="Examinations" />
        <Tab value="review" label="Review workspace" />
        <Tab value="templates" label="Paper templates" />
        <Tab value="trash" label="Deleted papers" />
      </Tabs>
    </Box>
  )
}