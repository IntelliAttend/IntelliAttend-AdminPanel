/**
 * Capability-driven question inspector.
 *
 * The page never switches on a type id: the registry's `features` flags decide
 * which panels render. Adding a future type with the same flags gets these
 * panels for free; a genuinely new visual primitive needs one panel and two
 * renderers.
 */
import { Box, Stack } from '@mui/material'
import type { PaperQuestionDraft } from '../../design/paperContent'
import { questionDef } from '../../design/questionKinds'
import AnswerSpacePanel from './panels/AnswerSpacePanel'
import BlanksPanel from './panels/BlanksPanel'
import DrawPanel from './panels/DrawPanel'
import LabelDiagramPanel from './panels/LabelDiagramPanel'
import MatchingPanel from './panels/MatchingPanel'
import OptionsPanel from './panels/OptionsPanel'
import OrderingPanel from './panels/OrderingPanel'
import PictureGridPanel from './panels/PictureGridPanel'
import StimulusPanel from './panels/StimulusPanel'
import TracePanel from './panels/TracePanel'

interface QuestionInspectorProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

const panelSx = {
  p: 1.25,
  borderRadius: 2,
  border: '1px solid',
  borderColor: 'divider',
}

export default function QuestionInspector({ question, editable, onUpdate }: QuestionInspectorProps) {
  const features = questionDef(question.kind).features
  const panels: React.ReactNode[] = []

  if (features.options) {
    panels.push(
      <Box key="options" sx={panelSx}>
        <OptionsPanel question={question} mode={features.options} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.blanks) {
    panels.push(
      <Box key="blanks" sx={panelSx}>
        <BlanksPanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.pictureGrid) {
    panels.push(
      <Box key="pictures" sx={panelSx}>
        <PictureGridPanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.pairs) {
    panels.push(
      <Box key="matching" sx={panelSx}>
        <MatchingPanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.ordering) {
    panels.push(
      <Box key="ordering" sx={panelSx}>
        <OrderingPanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.labels) {
    panels.push(
      <Box key="labels" sx={panelSx}>
        <LabelDiagramPanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.stimulus) {
    panels.push(
      <Box key="stimulus" sx={panelSx}>
        <StimulusPanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.trace) {
    panels.push(
      <Box key="trace" sx={panelSx}>
        <TracePanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.draw) {
    panels.push(
      <Box key="draw" sx={panelSx}>
        <DrawPanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }
  if (features.answerSpace) {
    panels.push(
      <Box key="answer-space" sx={panelSx}>
        <AnswerSpacePanel question={question} editable={editable} onUpdate={onUpdate} />
      </Box>,
    )
  }

  if (panels.length === 0) return null
  return <Stack spacing={1.5}>{panels}</Stack>
}