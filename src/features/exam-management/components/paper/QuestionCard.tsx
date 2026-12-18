/**
 * One question card: rich content, type, marks, MCQ options and internal
 * choice controls. Subquestions render recursively below their parent.
 *
 * The body is organised into clearly labelled groups (answer options, question
 * settings, actions) so faculty can scan and edit quickly.
 */
import { memo } from 'react'
import {
  Box,
  Button,
  Chip,
  Collapse,
  IconButton,
  ListSubheader,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  ListTree,
  Split,
  Trash2,
  X,
} from 'lucide-react'
import RichTextEditor from './RichTextEditor'
import QuestionInspector from './QuestionInspector'
import { listEffectiveMarks, type PaperQuestionDraft, type QuestionMarksMode } from '../../design/paperContent'
import {
  groupedQuestionTypes,
  patchForKindChange,
  questionTypeDef,
} from '../../design/questionTypes'
import { QUESTION_CATEGORY_LABELS } from '../../design/questionTypes.catalog'

interface QuestionCardProps {
  question: PaperQuestionDraft
  number: string
  depth: number
  editable: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
  onDelete: () => void
  onMove: (direction: -1 | 1) => void
  onDuplicate: () => void
  onAddChild: () => void
  onAddAlternative: () => void
  onUngroup: () => void
  children?: React.ReactNode
}

/** Light surface used to group the question's settings. */
function GroupPanel({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <Box
      sx={{
        p: 1.25,
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: (t) => alpha(t.palette.text.primary, 0.015),
      }}
    >
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography
          sx={{
            fontSize: '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'text.secondary',
          }}
        >
          {title}
        </Typography>
        {hint && (
          <Typography variant="caption" color="text.secondary">
            {hint}
          </Typography>
        )}
      </Stack>
      {children}
    </Box>
  )
}

export function QuestionCard({
  question,
  number,
  depth,
  editable,
  canMoveUp,
  canMoveDown,
  onUpdate,
  onDelete,
  onMove,
  onDuplicate,
  onAddChild,
  onAddAlternative,
  onUngroup,
  children,
}: QuestionCardProps) {
  const collapsed = question.collapsed
  const effective = question.children.length > 0 ? listEffectiveMarks(question.children) : question.marks
  const typeLabel = questionTypeDef(question.kind).label
  const hasSubquestions = question.children.length > 0

  return (
    <Box
      id={`question-${question.clientId}`}
      sx={{
        border: '1px solid',
        borderColor: question.choiceGroup ? 'primary.light' : 'divider',
        borderRadius: 2.5,
        bgcolor: 'background.paper',
        ml: depth > 0 ? { xs: 0, sm: 3 } : 0,
        overflow: 'hidden',
        boxShadow: '0 1px 2px rgba(16, 24, 40, 0.03)',
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          px: 1.25,
          py: 0.75,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: (t) => alpha(t.palette.primary.main, question.choiceGroup ? 0.07 : 0.035),
        }}
      >
        <IconButton
          size="small"
          aria-label={collapsed ? `Expand question ${number}` : `Collapse question ${number}`}
          onClick={() => onUpdate({ collapsed: !collapsed })}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
        </IconButton>
        <Box
          sx={{
            minWidth: 28,
            height: 26,
            px: 0.75,
            borderRadius: 1.5,
            bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
            color: 'primary.main',
            fontWeight: 700,
            fontSize: '0.82rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {number}
        </Box>
        <Chip size="small" label={typeLabel} variant="outlined" />
        {question.choiceGroup && (
          <Chip size="small" color="primary" label="OR choice" />
        )}
        <Box sx={{ flex: 1 }} />
        <Chip
          size="small"
          variant="outlined"
          label={`${effective} ${effective === 1 ? 'mark' : 'marks'}`}
        />
        {editable && (
          <>
            <Tooltip title="Move up">
              <span>
                <IconButton
                  size="small"
                  aria-label={`Move question ${number} up`}
                  disabled={!canMoveUp}
                  onClick={() => onMove(-1)}
                >
                  <ArrowUp size={15} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Move down">
              <span>
                <IconButton
                  size="small"
                  aria-label={`Move question ${number} down`}
                  disabled={!canMoveDown}
                  onClick={() => onMove(1)}
                >
                  <ArrowDown size={15} />
                </IconButton>
              </span>
            </Tooltip>
          </>
        )}
        {!editable && <Chip size="small" label="Read only" variant="outlined" />}
      </Stack>

      <Collapse in={!collapsed} unmountOnExit>
        <Stack spacing={1.75} sx={{ px: { xs: 1.25, sm: 1.75 }, py: 1.75 }}>
          <RichTextEditor
            value={question.content}
            onChange={(content) => onUpdate({ content })}
            placeholder={depth > 0 ? 'Subquestion text…' : 'Type the question…'}
            minHeight={depth > 0 ? 64 : 96}
            editable={editable}
          />

          <QuestionInspector question={question} editable={editable} onUpdate={onUpdate} />

          <GroupPanel title="Question settings">
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <TextField
                select
                size="small"
                label="Question type"
                value={question.kind}
                disabled={!editable}
                onChange={(event) => onUpdate(patchForKindChange(question, event.target.value))}
                sx={{ minWidth: 220, flex: { sm: '1 1 220px' } }}
              >
                {groupedQuestionTypes().map((group) =>
                  group.types.length === 0 ? null : [
                    <ListSubheader key={`group-${group.category}`}>{QUESTION_CATEGORY_LABELS[group.category]}</ListSubheader>,
                    ...group.types.map((option) => (
                      <MenuItem key={option.id} value={option.id}>
                        {option.label}
                      </MenuItem>
                    )),
                  ],
                )}
              </TextField>
              <TextField
                size="small"
                type="number"
                label="Marks"
                value={hasSubquestions ? effective : question.marks}
                disabled={!editable || hasSubquestions}
                inputProps={{ min: 0, max: 1000 }}
                onChange={(event) => onUpdate({ marks: Math.max(0, Number(event.target.value) || 0) })}
                helperText={hasSubquestions ? 'Sum of subquestions' : undefined}
                sx={{ width: { xs: '100%', sm: 120 } }}
              />
              {hasSubquestions && (
                <TextField
                  select
                  size="small"
                  label="Marks display"
                  value={question.marksMode}
                  disabled={!editable}
                  onChange={(event) =>
                    onUpdate({ marksMode: event.target.value as QuestionMarksMode })
                  }
                  sx={{ width: { xs: '100%', sm: 150 } }}
                >
                  <MenuItem value="none">Blank</MenuItem>
                  <MenuItem value="children_list">[5+5]</MenuItem>
                  <MenuItem value="children_sum">[total]</MenuItem>
                  <MenuItem value="own">Own marks</MenuItem>
                </TextField>
              )}
              <TextField
                select
                size="small"
                label="Difficulty"
                value={question.difficulty}
                disabled={!editable}
                onChange={(event) =>
                  onUpdate({ difficulty: event.target.value as PaperQuestionDraft['difficulty'] })
                }
                sx={{ width: { xs: '100%', sm: 150 } }}
              >
                <MenuItem value="">Not set</MenuItem>
                <MenuItem value="easy">Easy</MenuItem>
                <MenuItem value="medium">Medium</MenuItem>
                <MenuItem value="hard">Hard</MenuItem>
              </TextField>
              <TextField
                size="small"
                label="BCLL"
                placeholder="e.g. L4"
                value={question.bcll}
                disabled={!editable}
                onChange={(event) => onUpdate({ bcll: event.target.value })}
                sx={{ width: { xs: '100%', sm: 110 } }}
              />
              <TextField
                size="small"
                label="CO"
                placeholder="e.g. CO-I"
                value={question.co}
                disabled={!editable}
                onChange={(event) => onUpdate({ co: event.target.value })}
                sx={{ width: { xs: '100%', sm: 120 } }}
              />
            </Stack>
          </GroupPanel>

          {editable && (
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<ListTree size={15} />}
                onClick={onAddChild}
                sx={{ textTransform: 'none' }}
              >
                Add subquestion
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Split size={15} />}
                onClick={onAddAlternative}
                sx={{ textTransform: 'none' }}
              >
                Add OR option
              </Button>
              {question.choiceGroup && (
                <Button
                  size="small"
                  color="inherit"
                  startIcon={<X size={15} />}
                  onClick={onUngroup}
                  sx={{ textTransform: 'none' }}
                >
                  Remove OR option
                </Button>
              )}
              <Box sx={{ flex: 1 }} />
              <Button
                size="small"
                color="inherit"
                startIcon={<Copy size={15} />}
                onClick={onDuplicate}
                sx={{ textTransform: 'none' }}
              >
                Duplicate
              </Button>
              <Button
                size="small"
                color="error"
                startIcon={<Trash2 size={15} />}
                onClick={onDelete}
                sx={{ textTransform: 'none' }}
              >
                Delete
              </Button>
            </Stack>
          )}
        </Stack>
      </Collapse>

      {children && <Box sx={{ px: { xs: 1.25, sm: 1.75 }, pb: 1.75 }}>{children}</Box>}
    </Box>
  )
}

/**
 * Cards re-render only when their own question node (or numbering/selection
 * state) changes. The callbacks are intentionally ignored: each card's
 * callbacks are bound to its own stable `clientId`, so an unchanged card can
 * keep the previous closures safely. Comparing `question` by reference works
 * because the tree helpers preserve identity for untouched branches.
 */
function sameQuestionCard(prev: QuestionCardProps, next: QuestionCardProps): boolean {
  return (
    prev.question === next.question &&
    prev.number === next.number &&
    prev.depth === next.depth &&
    prev.editable === next.editable &&
    prev.canMoveUp === next.canMoveUp &&
    prev.canMoveDown === next.canMoveDown &&
    prev.children === next.children
  )
}

export default memo(QuestionCard, sameQuestionCard)
