import { describe, expect, it } from 'vitest'
import { findNode } from './contentNodes'
import {
  createQuestionForKind,
  patchForKindChange,
  QUESTION_TYPES,
  questionTypeDef,
} from './questionTypes'
import {
  QUESTION_TYPE_CATALOGUE,
} from './questionTypes.catalog'
import {
  apiTypeForKind,
  kindHasOptions,
  normaliseKind,
  searchQuestionTypes,
} from './questionKinds'
import { createQuestion } from './paperContent'

const API_TYPES = ['descriptive', 'short_answer', 'long_answer', 'mcq', 'numerical', 'internal_choice']

function textDoc(text: string) {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }
}

describe('question-type catalogue', () => {
  it('has unique ids and valid API buckets', () => {
    const ids = QUESTION_TYPE_CATALOGUE.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const entry of QUESTION_TYPE_CATALOGUE) {
      expect(API_TYPES).toContain(entry.apiType)
      expect(entry.defaultMarks).toBeGreaterThan(0)
      expect(entry.keywords.length).toBeGreaterThan(0)
    }
    expect(QUESTION_TYPES).toHaveLength(QUESTION_TYPE_CATALOGUE.length)
  })

  it('maps legacy and unknown kinds safely', () => {
    expect(normaliseKind('mcq')).toBe('mcq_single')
    expect(normaliseKind('mcq_single')).toBe('mcq_single')
    expect(normaliseKind(undefined, 'mcq')).toBe('mcq_single')
    expect(normaliseKind(undefined, 'descriptive', 'practical')).toBe('practical')
    expect(normaliseKind('not-a-kind', 'long_answer')).toBe('long_answer')
    expect(apiTypeForKind('fill_blanks')).toBe('short_answer')
    expect(apiTypeForKind('picture_identification')).toBe('mcq')
  })
})

describe('registry factories', () => {
  it('seeds fill-in-the-blanks with an inline blank', () => {
    const question = createQuestionForKind('fill_blanks')
    expect(question.kind).toBe('fill_blanks')
    expect(question.marks).toBe(1)
    expect(apiTypeForKind(question.kind)).toBe('short_answer')
    expect(findNode(question.content, 'iaBlank')).not.toBeNull()
  })

  it('seeds matching and sequencing nodes', () => {
    const matching = createQuestionForKind('matching')
    const matchingNode = findNode(matching.content, 'iaMatching')
    expect(matchingNode).not.toBeNull()
    const pairs = (matchingNode?.attrs as { left?: unknown[]; right?: unknown[] })
    expect(pairs.left).toHaveLength(3)
    expect(pairs.right).toHaveLength(3)

    const sequencing = createQuestionForKind('sequencing')
    const orderingNode = findNode(sequencing.content, 'iaOrdering')
    expect(orderingNode).not.toBeNull()
    expect(((orderingNode?.attrs as { items?: unknown[] }).items ?? [])).toHaveLength(4)
  })

  it('seeds picture grids and diagram blocks', () => {
    expect(findNode(createQuestionForKind('picture_identification').content, 'iaPictureGrid')).not.toBeNull()
    expect(findNode(createQuestionForKind('picture_grid').content, 'iaPictureGrid')).not.toBeNull()
    const pictureMatching = createQuestionForKind('picture_matching')
    expect(findNode(pictureMatching.content, 'iaPictureGrid')).not.toBeNull()
    expect(findNode(pictureMatching.content, 'iaMatching')).not.toBeNull()
    expect(findNode(createQuestionForKind('label_diagram').content, 'iaLabelDiagram')).not.toBeNull()
  })

  it('seeds true/false and assertion-reason option sets', () => {
    const trueFalse = createQuestionForKind('true_false')
    expect(trueFalse.options.map((option) => option.text)).toEqual(['True', 'False'])
    expect(trueFalse.options.filter((option) => option.is_correct)).toHaveLength(1)

    const assertion = createQuestionForKind('assertion_reason')
    expect(assertion.options).toHaveLength(4)
    expect(assertion.options.filter((option) => option.is_correct)).toHaveLength(1)
  })

  it('seeds option types with their options and no generic statement prompt', () => {
    for (const kind of ['mcq_single', 'mcq_multi', 'true_false', 'assertion_reason']) {
      const question = createQuestionForKind(kind)
      expect(question.options.length).toBeGreaterThan(0)
      // The body is an empty paragraph: only the type-specific options are seeded.
      expect(question.content.content ?? []).toEqual([{ type: 'paragraph' }])
    }

    // Structured kinds still seed the node their type needs.
    expect(findNode(createQuestionForKind('matching').content, 'iaMatching')).not.toBeNull()
    // Text kinds keep a type-specific starter prompt.
    const descriptive = createQuestionForKind('descriptive')
    expect(JSON.stringify(descriptive.content)).toContain('Explain the following')
  })

  it('keeps existing body content when the type changes', () => {
    const question = createQuestion({ kind: 'descriptive', content: textDoc('Explain photosynthesis.') })
    const patch = patchForKindChange(question, 'matching')
    expect(patch.kind).toBe('matching')
    expect(JSON.stringify(patch.content)).toContain('Explain photosynthesis.')
    expect(findNode(patch.content!, 'iaMatching')).not.toBeNull()
    expect(patch.options?.length ?? 0).toBe(0)
  })

  it('adds default options when switching to an option type', () => {
    const question = createQuestion({ kind: 'descriptive', content: textDoc('Pick one.') })
    const patch = patchForKindChange(question, 'mcq_single')
    expect(patch.options).toHaveLength(4)
    expect(kindHasOptions(patch.kind!)).toBe(true)
  })

  it('keeps the registry data reachable from the palette', () => {
    expect(questionTypeDef('mcq_multi').features.options).toBe('multiple')
    expect(questionTypeDef('label_diagram').features.labels).toBe(true)
  })

  it('seeds Phase C activity types', () => {
    const trace = createQuestionForKind('trace_write')
    expect(findNode(trace.content, 'iaTraceRow')).not.toBeNull()
    expect(questionTypeDef('trace_write').features.trace).toBe(true)

    const draw = createQuestionForKind('colour_draw')
    expect(findNode(draw.content, 'iaDrawFrame')).not.toBeNull()
    expect(findNode(createQuestionForKind('graph_work').content, 'iaDrawFrame')).not.toBeNull()

    const count = createQuestionForKind('count_and_write')
    expect(findNode(count.content, 'iaPictureGrid')).not.toBeNull()
    expect(findNode(count.content, 'iaBlank')).not.toBeNull()
  })

  it('seeds comprehension with a stimulus and linked children', () => {
    const question = createQuestionForKind('comprehension')
    expect(findNode(question.content, 'iaStimulus')).not.toBeNull()
    expect(question.children).toHaveLength(2)
    expect(question.children[0].kind).toBe('short_answer')
    expect(questionTypeDef('case_study').features.children).toBe(true)
    // A plain descriptive question never grows children.
    expect(createQuestionForKind('descriptive').children).toHaveLength(0)
  })

  it('adds a stimulus when switching to a comprehension type', () => {
    const question = createQuestion({ kind: 'descriptive', content: textDoc('Old passage.') })
    const patch = patchForKindChange(question, 'case_study')
    expect(JSON.stringify(patch.content)).toContain('Old passage.')
    expect(findNode(patch.content!, 'iaStimulus')).not.toBeNull()
  })
})

describe('palette search', () => {
  it('matches label, id, description and keywords', () => {
    expect(searchQuestionTypes({ query: 'blank' }).map((entry) => entry.id)).toContain('fill_blanks')
    expect(searchQuestionTypes({ query: 'mcq' }).map((entry) => entry.id)).toContain('mcq_single')
    expect(searchQuestionTypes({ query: 'diagram' }).map((entry) => entry.id)).toContain('label_diagram')
  })

  it('filters by category, level and hidden types', () => {
    const pictures = searchQuestionTypes({ category: 'picture' }).map((entry) => entry.id)
    expect(pictures).toContain('picture_identification')
    expect(pictures).not.toContain('mcq_single')

    const preprimary = searchQuestionTypes({ level: 'preprimary' }).map((entry) => entry.id)
    expect(preprimary).toContain('picture_identification')
    expect(preprimary).not.toContain('descriptive')

    const hidden = searchQuestionTypes({ hidden: ['mcq_single'] }).map((entry) => entry.id)
    expect(hidden).not.toContain('mcq_single')
  })
})