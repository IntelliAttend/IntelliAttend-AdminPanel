/**
 * A section (or subsection) with its question list.
 *
 * All tree mutations are delegated to the editor page so numbering and marks
 * stay derived from one state document.
 */
import { memo, useState } from 'react'
import {
  Box,
  Button,
  Chip,
  Collapse,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material'
import {
  ChevronDown,
  ChevronRight,
  Plus,
  ArrowDown,
  ArrowUp,
  ListPlus,
  MoreVertical,
  Trash2,
} from 'lucide-react'
import QuestionCard from './QuestionCard'
import SectionMetadataPanel from './SectionMetadataPanel'
import {
  sectionMarks,
  type PaperQuestionDraft,
  type PaperSectionDraft,
} from '../../design/paperContent'

export interface SectionHandlers {
  onSectionChange: (sectionId: string, patch: Partial<PaperSectionDraft>) => void
  onSectionDelete: (sectionId: string) => void
  onSectionMove: (sectionId: string, direction: -1 | 1) => void
  onAddSubsection: (sectionId: string) => void
  onAddQuestion: (sectionId: string) => void
  onQuestionChange: (questionId: string, patch: Partial<PaperQuestionDraft>) => void
  onQuestionDelete: (questionId: string) => void
  onQuestionMove: (questionId: string, direction: -1 | 1) => void
  onQuestionDuplicate: (questionId: string) => void
  onQuestionAddChild: (questionId: string) => void
  onQuestionAddAlternative: (questionId: string) => void
  onQuestionUngroup: (questionId: string) => void
}

interface QuestionListProps extends SectionHandlers {
  questions: PaperQuestionDraft[]
  numbers: Map<string, string>
  depth: number
  editable: boolean
  /** Bound "add question" action for this section (only used at the top level). */
  onAddQuestionClick?: () => void
}

function QuestionList({
  questions,
  numbers,
  depth,
  editable,
  onAddQuestionClick,
  onQuestionChange,
  onQuestionDelete,
  onQuestionMove,
  onQuestionDuplicate,
  onQuestionAddChild,
  onQuestionAddAlternative,
  onQuestionUngroup,
}: QuestionListProps) {
  return (
    <Stack spacing={1.25}>
      {questions.map((question, index) => (
        <Box key={question.clientId}>
          {question.choiceLabel && (
            <Box
              sx={{
                textAlign: 'center',
                fontWeight: 700,
                fontSize: '0.72rem',
                letterSpacing: '0.08em',
                color: 'text.secondary',
                my: 0.75,
              }}
            >
              OR
            </Box>
          )}
          <QuestionCard
            question={question}
            number={numbers.get(question.clientId) ?? '?'}
            depth={depth}
            editable={editable}
            canMoveUp={index > 0}
            canMoveDown={index < questions.length - 1}
            onUpdate={(patch) => onQuestionChange(question.clientId, patch)}
            onDelete={() => onQuestionDelete(question.clientId)}
            onMove={(direction) => onQuestionMove(question.clientId, direction)}
            onDuplicate={() => onQuestionDuplicate(question.clientId)}
            onAddChild={() => onQuestionAddChild(question.clientId)}
            onAddAlternative={() => onQuestionAddAlternative(question.clientId)}
            onUngroup={() => onQuestionUngroup(question.clientId)}
          >
            {question.children.length > 0 && (
              <QuestionList
                questions={question.children}
                numbers={numbers}
                depth={depth + 1}
                editable={editable}
                onSectionChange={() => undefined}
                onSectionDelete={() => undefined}
                onSectionMove={() => undefined}
                onAddSubsection={() => undefined}
                onAddQuestion={() => undefined}
                onQuestionChange={onQuestionChange}
                onQuestionDelete={onQuestionDelete}
                onQuestionMove={onQuestionMove}
                onQuestionDuplicate={onQuestionDuplicate}
                onQuestionAddChild={onQuestionAddChild}
                onQuestionAddAlternative={onQuestionAddAlternative}
                onQuestionUngroup={onQuestionUngroup}
              />
            )}
          </QuestionCard>
        </Box>
      ))}
      {questions.length === 0 && (
        <Box
          sx={{
            py: 2,
            px: 1.5,
            textAlign: 'center',
            border: '1px dashed',
            borderColor: 'divider',
            borderRadius: 2,
          }}
        >
          <Typography variant="body2" color="text.secondary" sx={{ mb: depth === 0 && editable ? 1 : 0 }}>
            No questions yet.
          </Typography>
          {depth === 0 && editable && (
            <Button
              size="small"
              startIcon={<Plus size={15} />}
              onClick={onAddQuestionClick}
              sx={{ textTransform: 'none' }}
            >
              Add question
            </Button>
          )}
        </Box>
      )}
    </Stack>
  )
}

export function SectionCard({
  section,
  numbers,
  depth,
  editable,
  canMoveUp,
  canMoveDown,
  children,
  ...handlers
}: SectionHandlers & {
  section: PaperSectionDraft
  numbers: Map<string, string>
  depth: number
  editable: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  children?: React.ReactNode
}) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null)
  const total = sectionMarks(section)
  const questionCount = section.questions.length

  return (
    <Box
      id={`section-${section.clientId}`}
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2.5,
        bgcolor: (t) => alpha(t.palette.background.paper, 0.9),
        ml: depth > 0 ? { xs: 0, sm: 3 } : 0,
        scrollMarginTop: 78,
        overflow: 'hidden',
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          px: 1.5,
          py: 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: (t) => alpha(t.palette.primary.main, 0.035),
        }}
      >
        <IconButton
          size="small"
          aria-label={section.collapsed ? 'Expand section' : 'Collapse section'}
          onClick={() => handlers.onSectionChange(section.clientId, { collapsed: !section.collapsed })}
        >
          {section.collapsed ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
        </IconButton>
        <TextField
          size="small"
          value={section.title}
          disabled={!editable}
          placeholder="Section title"
          onChange={(event) => handlers.onSectionChange(section.clientId, { title: event.target.value })}
          variant="standard"
          inputProps={{ 'aria-label': 'Section title' }}
          sx={{ flex: 1, minWidth: 120, '& input': { fontWeight: 700, fontSize: '1rem' } }}
        />
        <Chip size="small" variant="outlined" label={`${questionCount} ${questionCount === 1 ? 'question' : 'questions'}`} />
        <Chip size="small" variant="outlined" label={`${total} marks`} />
        {editable && (
          <Tooltip title="Section actions">
            <IconButton size="small" aria-label="Section actions" onClick={(event) => setMenuAnchor(event.currentTarget)}>
              <MoreVertical size={16} />
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      <Collapse in={!section.collapsed} unmountOnExit>
        <Box sx={{ p: { xs: 1.25, sm: 1.75 } }}>
          <TextField
            size="small"
            fullWidth
            multiline
            minRows={1}
            maxRows={4}
            label="Section instructions"
            placeholder="Answer all questions. Each question carries 2 marks."
            value={section.instructions}
            disabled={!editable}
            onChange={(event) => handlers.onSectionChange(section.clientId, { instructions: event.target.value })}
            sx={{ mb: 1.5 }}
          />

          <SectionMetadataPanel
            section={section}
            editable={editable}
            onChange={(metadata) => handlers.onSectionChange(section.clientId, { metadata })}
          />

          <QuestionList
            questions={section.questions}
            numbers={numbers}
            depth={depth}
            editable={editable}
            onAddQuestionClick={() => handlers.onAddQuestion(section.clientId)}
            {...handlers}
          />

          {children}

          {editable && (
            <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Plus size={15} />}
                onClick={() => handlers.onAddQuestion(section.clientId)}
                sx={{ textTransform: 'none' }}
              >
                Add question
              </Button>
              {depth === 0 && (
                <Button
                  size="small"
                  color="inherit"
                  startIcon={<ListPlus size={15} />}
                  onClick={() => handlers.onAddSubsection(section.clientId)}
                  sx={{ textTransform: 'none' }}
                >
                  Add subsection
                </Button>
              )}
            </Stack>
          )}
        </Box>
      </Collapse>

      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
        <MenuItem
          disabled={!canMoveUp}
          onClick={() => {
            handlers.onSectionMove(section.clientId, -1)
            setMenuAnchor(null)
          }}
        >
          <ArrowUp size={15} style={{ marginRight: 8 }} /> Move up
        </MenuItem>
        <MenuItem
          disabled={!canMoveDown}
          onClick={() => {
            handlers.onSectionMove(section.clientId, 1)
            setMenuAnchor(null)
          }}
        >
          <ArrowDown size={15} style={{ marginRight: 8 }} /> Move down
        </MenuItem>
        <MenuItem
          onClick={() => {
            handlers.onSectionDelete(section.clientId)
            setMenuAnchor(null)
          }}
          sx={{ color: 'error.main' }}
        >
          <Trash2 size={15} style={{ marginRight: 8 }} /> Delete section
        </MenuItem>
      </Menu>
    </Box>
  )
}

export default memo(SectionCard)
