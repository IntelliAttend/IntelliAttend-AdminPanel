/**
 * Authoring registry: catalogue data + factories + kind-change behaviour.
 *
 * Adding a question type is one catalogue row. The factory below seeds the
 * right structured nodes and default options from capability flags, so no new
 * editor screen or page-level switch is required.
 */
import type { JSONContent } from '@tiptap/core'
import {
  createBlankNode,
  createDrawFrameNode,
  createLabelDiagramNode,
  createMatchingNode,
  createOrderingNode,
  createPictureGridNode,
  createStimulusNode,
  createTraceRowNode,
  ensureNode,
  findNode,
} from './contentNodes'
import {
  createQuestion,
  emptyDoc,
  newId,
  type McqOption,
  type PaperQuestionDraft,
} from './paperContent'
import {
  QUESTION_TYPE_CATALOGUE,
  type QuestionCategory,
  type QuestionTypeCatalogueEntry,
} from './questionTypes.catalog'
import {
  apiTypeForKind,
  normaliseKind,
  questionDef,
  type QuestionKindId,
} from './questionKinds'

export interface QuestionTypeDef extends QuestionTypeCatalogueEntry {
  id: QuestionKindId
  create(overrides?: Partial<PaperQuestionDraft>): PaperQuestionDraft
  validate?(question: PaperQuestionDraft): string[]
}

function blankOptions(count: number): McqOption[] {
  return Array.from({ length: count }, () => ({
    id: newId('opt'),
    text: '',
    is_correct: false,
  }))
}

function fixedOptions(texts: string[], correctIndex: number): McqOption[] {
  return texts.map((text, index) => ({
    id: newId('opt'),
    text,
    is_correct: index === correctIndex,
  }))
}

/** Default answer options for an option-bearing kind. */
export function defaultOptionsForKind(kind: string): McqOption[] {
  const def = questionDef(kind)
  const mode = def.features.options
  if (!mode) return []
  if (mode === 'true_false') return fixedOptions(['True', 'False'], 0)
  if (mode === 'assertion_reason') {
    return fixedOptions(
      [
        'Both A and R are true, and R is the correct explanation of A.',
        'Both A and R are true, but R is not the correct explanation of A.',
        'A is true, but R is false.',
        'A is false, but R is true.',
      ],
      0,
    )
  }
  return blankOptions(4)
}

function promptParagraph(text: string): JSONContent {
  return { type: 'paragraph', content: [{ type: 'text', text }] }
}

function blankParagraph(): JSONContent {
  return {
    type: 'paragraph',
    content: [{ type: 'text', text: 'Complete the following: ' }, createBlankNode()],
  }
}

/**
 * Starter prompt for kinds with no structured body node and no answer options.
 *
 * A newly inserted question used to open with an empty document, so the card
 * showed only its type heading and the validation warning "has no content".
 * Every text kind now opens with a prompt the author can replace, which keeps
 * the question visible in the editor, the preview and the PDF from the first edit.
 * Structured kinds seed their node instead and option kinds seed their options.
 */
const STARTER_PROMPTS: Record<string, string> = {
  mcq_single: 'Choose the correct answer.',
  mcq_multi: 'Select all the correct answers.',
  true_false: 'State whether the following statement is true or false.',
  assertion_reason: 'Choose the option that best explains the assertion and reason.',
  one_word: 'Answer in one word.',
  odd_one_out: 'Find the odd one out and justify your choice.',
  short_answer: 'Answer the following briefly.',
  descriptive: 'Explain the following in your own words.',
  long_answer: 'Discuss the following in detail.',
  numerical: 'Solve the following problem and show your working.',
  practical: 'Record the procedure, observations and conclusion for the experiment.',
  essay: 'Write an essay on the following topic.',
  letter_writing: 'Write a letter / notice / report on the following.',
  derivation: 'Derive or prove the following result step by step.',
  data_interpretation: 'Study the data and answer the questions that follow.',
  table_completion: 'Complete the missing entries in the table.',
  formula_based: 'Apply the appropriate formula and solve the problem.',
  code_output: 'Predict the output of the following code and explain it.',
  sql_query: 'Write the query for the following requirement.',
  source_based: 'Read the source and answer the questions that follow.',
  data_case: 'Study the data case and answer the questions that follow.',
  observation: 'Record your observations in the table below.',
  project: 'Carry out the project activity and present your findings.',
  viva: 'Answer the following viva question.',
}

/**
 * Seed the body for a kind from its capability flags. The mapping is generic:
 * any future type that declares `blanks`, `pairs`, `ordering`, `pictureGrid`,
 * `labels`, `trace`, `draw` or `stimulus` gets the same starter content without
 * new code.
 */
export function defaultContentForKind(kind: string): JSONContent {
  const def = questionDef(kind)
  const f = def.features
  const doc = emptyDoc()

  if (f.stimulus) {
    const title =
      kind === 'case_study'
        ? 'Case study'
        : kind === 'source_based'
          ? 'Source extract'
          : kind === 'data_case'
            ? 'Data set'
            : 'Reading passage'
    return {
      ...doc,
      content: [
        promptParagraph('Read the following and answer the questions that follow:'),
        createStimulusNode({ title }),
      ],
    }
  }
  if (f.pairs && !f.pictureGrid) {
    return {
      ...doc,
      content: [promptParagraph('Match the following:'), createMatchingNode()],
    }
  }
  if (f.ordering) {
    return {
      ...doc,
      content: [
        promptParagraph('Arrange the following in the correct order:'),
        createOrderingNode(),
      ],
    }
  }
  if (f.pictureGrid) {
    const prompt =
      kind === 'picture_identification'
        ? 'Identify each picture and choose the correct answer:'
        : kind === 'picture_matching'
          ? 'Match each picture with the correct description:'
          : kind === 'story_writing'
            ? 'Write a story based on the pictures:'
            : kind === 'count_and_write'
              ? 'Count the objects in the pictures and write the number:'
              : 'Study the pictures and answer the question that follows:'
    const nodes: JSONContent[] = [promptParagraph(prompt), createPictureGridNode()]
    if (f.pairs) nodes.push(createMatchingNode())
    if (f.blanks) nodes.push(blankParagraph())
    return { ...doc, content: nodes }
  }
  if (f.trace) {
    const prompt = kind === 'pattern_completion' ? 'Observe the pattern and continue it:' : 'Trace and write:'
    return { ...doc, content: [promptParagraph(prompt), createTraceRowNode()] }
  }
  if (f.labels) {
    const prompt = kind === 'technical_diagram' ? 'Label and annotate the technical diagram:' : 'Label the parts of the diagram:'
    const nodes: JSONContent[] = [promptParagraph(prompt), createLabelDiagramNode()]
    if (f.draw) nodes.push(createDrawFrameNode())
    return { ...doc, content: nodes }
  }
  if (f.draw) {
    const prompt =
      kind === 'graph_work'
        ? 'Plot the given data on the grid and label the axes:'
        : kind === 'project'
          ? 'Carry out the project activity and present your findings:'
          : 'Colour the picture and complete the drawing:'
    return { ...doc, content: [promptParagraph(prompt), createDrawFrameNode()] }
  }
  if (f.blanks) {
    return { ...doc, content: [blankParagraph()] }
  }
  // Option-bearing kinds seed only their answer options. The teacher writes the
  // statement; a generic statement prompt for every option type is noise. Any
  // kind that also owns a structured body node (e.g. picture + options) was
  // handled by an earlier branch, so this only affects pure option types.
  if (f.options) return emptyDoc()
  const prompt = STARTER_PROMPTS[kind]
  if (prompt) return { ...doc, content: [promptParagraph(prompt)] }
  return { ...doc, content: [promptParagraph('Write your question here.')] }
}

/** Composite kinds (comprehension, case study) start with two child questions. */
function defaultChildrenForKind(kind: string): PaperQuestionDraft[] {
  const def = questionDef(kind)
  if (!def.features.children) return []
  return Array.from({ length: 2 }, () =>
    createQuestion({ kind: 'short_answer', marks: 2, collapsed: false }),
  )
}

/** Create a draft question of a registry kind with sensible defaults. */
export function createQuestionForKind(
  kind: string,
  overrides: Partial<PaperQuestionDraft> = {},
): PaperQuestionDraft {
  const normalised = normaliseKind(kind)
  const def = questionDef(normalised)
  return createQuestion({
    kind: normalised,
    marks: def.defaultMarks,
    options: defaultOptionsForKind(normalised),
    content: defaultContentForKind(normalised),
    children: defaultChildrenForKind(normalised),
    ...overrides,
  })
}

/** The registry array with bound factories, suitable for the palette. */
export const QUESTION_TYPES: QuestionTypeDef[] = QUESTION_TYPE_CATALOGUE.map((entry) => ({
  ...entry,
  id: entry.id as QuestionKindId,
  create: (overrides?: Partial<PaperQuestionDraft>) =>
    createQuestionForKind(entry.id, overrides),
}))

export const QUESTION_TYPE_MAP = new Map<string, QuestionTypeDef>(
  QUESTION_TYPES.map((entry) => [entry.id, entry]),
)

export function questionTypeDef(kind: string | null | undefined): QuestionTypeDef {
  const normalised = normaliseKind(kind)
  return QUESTION_TYPE_MAP.get(normalised) ?? QUESTION_TYPE_MAP.get('descriptive')!
}

/** True when a definition has any structured body node. */
export function hasStructuredNode(def: QuestionTypeCatalogueEntry): boolean {
  return Boolean(def.node)
}

/**
 * Content patch for changing a question's type.
 *
 * Existing body content is never deleted. Missing starter nodes are appended
 * so a newly chosen type is immediately editable.
 */
export function contentForKindChange(content: JSONContent, kind: string): JSONContent {
  const def = questionDef(kind)
  const f = def.features
  let next = content && content.type ? content : emptyDoc()

  if (f.blanks && !findNode(next, 'iaBlank')) {
    next = {
      ...next,
      content: [
        ...(next.content ?? []),
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Complete the following: ' }, createBlankNode()],
        },
      ],
    }
  }
  if (f.pairs && !f.pictureGrid) next = ensureNode(next, createMatchingNode())
  if (f.ordering) next = ensureNode(next, createOrderingNode())
  if (f.pictureGrid) next = ensureNode(next, createPictureGridNode())
  if (f.pairs && f.pictureGrid) next = ensureNode(next, createMatchingNode())
  if (f.labels) next = ensureNode(next, createLabelDiagramNode())
  if (f.trace) next = ensureNode(next, createTraceRowNode())
  if (f.draw) next = ensureNode(next, createDrawFrameNode())
  if (f.stimulus) next = ensureNode(next, createStimulusNode({ title: 'Passage' }))
  return next
}

/** Patch produced when the inspector changes a question's type. */
export function patchForKindChange(
  question: PaperQuestionDraft,
  nextKind: string,
): Partial<PaperQuestionDraft> {
  const kind = normaliseKind(nextKind)
  const def = questionDef(kind)
  const patch: Partial<PaperQuestionDraft> = {
    kind,
    content: contentForKindChange(question.content, kind),
  }
  if (def.features.options && question.options.length === 0) {
    patch.options = defaultOptionsForKind(kind)
  }
  return patch
}

/** Registry entries grouped by category, with empty categories preserved. */
export function groupedQuestionTypes(): { category: QuestionCategory; types: QuestionTypeDef[] }[] {
  const order: QuestionCategory[] = [
    'objective',
    'picture',
    'descriptive',
    'mathematical',
    'technical',
    'comprehension',
    'practical',
  ]
  return order.map((category) => ({
    category,
    types: QUESTION_TYPES.filter((entry) => entry.category === category),
  }))
}

export { apiTypeForKind, questionDef }
export type { QuestionKindId }