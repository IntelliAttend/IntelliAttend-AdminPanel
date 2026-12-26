/**
 * Canonical question-type catalogue (data).
 *
 * The array literal below is strict JSON so the backend parity test can parse
 * it verbatim and compare it with
 * `app/modules/exam_management/question_types.json`. Keep the outer closing
 * bracket (`]`) at the start of a line.
 *
 * Authoring behaviour (factories, validation) lives in `questionTypes.ts`.
 * Adding a future type is one row here plus the same row in the backend
 * catalogue — no separate editor and no page-level switch.
 */
import type { PaperQuestionTypeApi } from '../types'
import type { ContentNodeName } from './contentNodes'

export type QuestionCategory =
  | 'objective'
  | 'picture'
  | 'descriptive'
  | 'mathematical'
  | 'technical'
  | 'comprehension'
  | 'practical'

export const QUESTION_CATEGORY_ORDER: QuestionCategory[] = [
  'objective',
  'picture',
  'descriptive',
  'mathematical',
  'technical',
  'comprehension',
  'practical',
]

export const QUESTION_CATEGORY_LABELS: Record<QuestionCategory, string> = {
  objective: 'Objective',
  picture: 'Picture-based',
  descriptive: 'Descriptive',
  mathematical: 'Mathematical',
  technical: 'Technical',
  comprehension: 'Comprehension',
  practical: 'Practical',
}

export type EducationLevel =
  | 'preprimary'
  | 'primary'
  | 'middle'
  | 'secondary'
  | 'senior'
  | 'undergrad'
  | 'engineering'
  | 'postgrad'
  | 'professional'

export const EDUCATION_LEVEL_ORDER: EducationLevel[] = [
  'preprimary',
  'primary',
  'middle',
  'secondary',
  'senior',
  'undergrad',
  'engineering',
  'postgrad',
  'professional',
]

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  preprimary: 'Pre-primary',
  primary: 'Primary',
  middle: 'Middle school',
  secondary: 'Secondary',
  senior: 'Senior secondary',
  undergrad: 'Undergraduate',
  engineering: 'Engineering',
  postgrad: 'Postgraduate',
  professional: 'Professional',
}

/** Capability flags; panels and validation are driven by these, not by id. */
export interface QuestionFeatures {
  options?: 'single' | 'multiple' | 'true_false' | 'assertion_reason'
  optionMedia?: boolean
  blanks?: boolean
  pairs?: boolean
  ordering?: boolean
  pictureGrid?: boolean
  labels?: boolean
  stimulus?: boolean
  trace?: boolean
  draw?: boolean
  answerSpace?: boolean
  math?: boolean
  table?: boolean
  children?: boolean
}

export interface QuestionTypeCatalogueEntry {
  id: string
  label: string
  description: string
  category: QuestionCategory
  levels: EducationLevel[]
  apiType: PaperQuestionTypeApi
  defaultMarks: number
  /** Words a teacher would type into search. */
  keywords: string[]
  /** Structured node the factory seeds, if any. */
  node: ContentNodeName | null
  features: QuestionFeatures
}

/* The array below is strict JSON and parsed verbatim by the backend test. */
export const QUESTION_TYPE_CATALOGUE: readonly QuestionTypeCatalogueEntry[] = [
  {
    "id": "mcq_single",
    "label": "Multiple choice (one answer)",
    "description": "A question with several options where exactly one is correct.",
    "category": "objective",
    "levels": ["middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "mcq",
    "defaultMarks": 1,
    "keywords": ["mcq", "multiple choice", "objective", "one answer", "tick"],
    "node": null,
    "features": {"options": "single", "optionMedia": true}
  },
  {
    "id": "mcq_multi",
    "label": "Multiple choice (multiple answers)",
    "description": "A question where more than one option may be correct.",
    "category": "objective",
    "levels": ["senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "mcq",
    "defaultMarks": 1,
    "keywords": ["mcq", "multiple answers", "select all", "objective", "multi"],
    "node": null,
    "features": {"options": "multiple", "optionMedia": true}
  },
  {
    "id": "true_false",
    "label": "True / False",
    "description": "A statement marked true or false.",
    "category": "objective",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "mcq",
    "defaultMarks": 1,
    "keywords": ["true", "false", "correct the statement", "objective"],
    "node": null,
    "features": {"options": "true_false"}
  },
  {
    "id": "assertion_reason",
    "label": "Assertion – Reason",
    "description": "Choose the option that best explains the assertion and reason.",
    "category": "objective",
    "levels": ["secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "mcq",
    "defaultMarks": 1,
    "keywords": ["assertion", "reason", "a and r", "objective", "statement"],
    "node": null,
    "features": {"options": "assertion_reason"}
  },
  {
    "id": "one_word",
    "label": "One-word answer",
    "description": "A short answer of a single word or phrase.",
    "category": "objective",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "short_answer",
    "defaultMarks": 1,
    "keywords": ["one word", "short answer", "fill", "name the"],
    "node": null,
    "features": {"answerSpace": true}
  },
  {
    "id": "fill_blanks",
    "label": "Fill in the blanks",
    "description": "A sentence with one or more dotted blanks to complete.",
    "category": "objective",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "short_answer",
    "defaultMarks": 1,
    "keywords": ["fill", "blank", "complete", "cloze", "missing word"],
    "node": null,
    "features": {"blanks": true}
  },
  {
    "id": "matching",
    "label": "Match the following",
    "description": "Match items in one column with items in another.",
    "category": "objective",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 4,
    "keywords": ["match", "matching", "pair", "columns", "following"],
    "node": "iaMatching",
    "features": {"pairs": true}
  },
  {
    "id": "sequencing",
    "label": "Arrange in order",
    "description": "Number jumbled items in the correct sequence.",
    "category": "objective",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 4,
    "keywords": ["sequence", "order", "arrange", "steps", "chronology"],
    "node": "iaOrdering",
    "features": {"ordering": true}
  },
  {
    "id": "odd_one_out",
    "label": "Find the odd one out",
    "description": "Identify the item that does not belong to the group.",
    "category": "objective",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "short_answer",
    "defaultMarks": 1,
    "keywords": ["odd one out", "different", "group", "classify"],
    "node": null,
    "features": {}
  },
  {
    "id": "picture_identification",
    "label": "Identify the picture",
    "description": "Name or choose what each picture shows.",
    "category": "picture",
    "levels": ["preprimary", "primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "mcq",
    "defaultMarks": 1,
    "keywords": ["picture", "identify", "image", "what is this", "visual"],
    "node": "iaPictureGrid",
    "features": {"pictureGrid": true, "options": "single", "optionMedia": true}
  },
  {
    "id": "picture_matching",
    "label": "Match the pictures",
    "description": "Match pictures to pictures or to words.",
    "category": "picture",
    "levels": ["preprimary", "primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 4,
    "keywords": ["picture", "match", "image", "visual", "pair"],
    "node": "iaPictureGrid",
    "features": {"pictureGrid": true, "pairs": true}
  },
  {
    "id": "picture_grid",
    "label": "Picture grid",
    "description": "A labelled grid of pictures for counting, naming or discussion.",
    "category": "picture",
    "levels": ["preprimary", "primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 4,
    "keywords": ["picture", "grid", "images", "count", "label"],
    "node": "iaPictureGrid",
    "features": {"pictureGrid": true}
  },
  {
    "id": "label_diagram",
    "label": "Label the diagram",
    "description": "Place labels on a supplied diagram.",
    "category": "picture",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 4,
    "keywords": ["label", "diagram", "parts", "annotate", "figure"],
    "node": "iaLabelDiagram",
    "features": {"labels": true}
  },
  {
    "id": "short_answer",
    "label": "Short answer",
    "description": "A two- or three-line written answer.",
    "category": "descriptive",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "short_answer",
    "defaultMarks": 2,
    "keywords": ["short", "brief", "answer", "write"],
    "node": null,
    "features": {"answerSpace": true}
  },
  {
    "id": "descriptive",
    "label": "Descriptive answer",
    "description": "A paragraph-length written answer.",
    "category": "descriptive",
    "levels": ["middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 5,
    "keywords": ["describe", "explain", "paragraph", "answer"],
    "node": null,
    "features": {"answerSpace": true}
  },
  {
    "id": "long_answer",
    "label": "Long answer",
    "description": "An extended written answer with several points.",
    "category": "descriptive",
    "levels": ["secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "long_answer",
    "defaultMarks": 10,
    "keywords": ["long", "essay", "discuss", "elaborate", "extended"],
    "node": null,
    "features": {"answerSpace": true}
  },
  {
    "id": "numerical",
    "label": "Numerical problem",
    "description": "A calculation or word problem with a worked answer.",
    "category": "mathematical",
    "levels": ["secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "numerical",
    "defaultMarks": 3,
    "keywords": ["numerical", "calculate", "problem", "maths", "solve"],
    "node": null,
    "features": {"math": true, "answerSpace": true}
  },
  {
    "id": "practical",
    "label": "Practical / experiment",
    "description": "A laboratory or practical activity with observations.",
    "category": "practical",
    "levels": ["middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 10,
    "keywords": ["practical", "experiment", "lab", "activity", "record"],
    "node": null,
    "features": {"answerSpace": true, "table": true}
  },
  {
    "id": "trace_write",
    "label": "Trace and write",
    "description": "Trace a letter, word or number and write it again.",
    "category": "picture",
    "levels": ["preprimary", "primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 2,
    "keywords": ["trace", "handwriting", "letters", "numbers", "copy"],
    "node": "iaTraceRow",
    "features": {"trace": true}
  },
  {
    "id": "colour_draw",
    "label": "Colour / draw",
    "description": "Colour a picture or draw in a framed space.",
    "category": "picture",
    "levels": ["preprimary", "primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 3,
    "keywords": ["colour", "color", "draw", "paint", "shade"],
    "node": "iaDrawFrame",
    "features": {"draw": true, "answerSpace": true}
  },
  {
    "id": "count_and_write",
    "label": "Count and write",
    "description": "Count the pictures and write the number.",
    "category": "picture",
    "levels": ["preprimary", "primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 2,
    "keywords": ["count", "number", "how many", "write", "picture"],
    "node": "iaPictureGrid",
    "features": {"pictureGrid": true, "blanks": true}
  },
  {
    "id": "pattern_completion",
    "label": "Complete the pattern",
    "description": "Continue a repeating pattern by tracing.",
    "category": "picture",
    "levels": ["preprimary", "primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 2,
    "keywords": ["pattern", "sequence", "complete", "trace", "repeat"],
    "node": "iaTraceRow",
    "features": {"trace": true}
  },
  {
    "id": "essay",
    "label": "Essay",
    "description": "An extended piece of formal writing.",
    "category": "descriptive",
    "levels": ["secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "long_answer",
    "defaultMarks": 15,
    "keywords": ["essay", "composition", "writing", "extended"],
    "node": null,
    "features": {"answerSpace": true, "table": true}
  },
  {
    "id": "letter_writing",
    "label": "Letter / notice / report",
    "description": "A functional piece of writing in a fixed format.",
    "category": "descriptive",
    "levels": ["middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "long_answer",
    "defaultMarks": 5,
    "keywords": ["letter", "notice", "report", "application", "writing"],
    "node": null,
    "features": {"answerSpace": true}
  },
  {
    "id": "story_writing",
    "label": "Story / picture composition",
    "description": "Write a story or description from a picture.",
    "category": "descriptive",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "long_answer",
    "defaultMarks": 8,
    "keywords": ["story", "picture", "composition", "creative", "write"],
    "node": "iaPictureGrid",
    "features": {"pictureGrid": true, "answerSpace": true}
  },
  {
    "id": "derivation",
    "label": "Derivation / proof",
    "description": "Derive or prove a result step by step.",
    "category": "mathematical",
    "levels": ["senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 5,
    "keywords": ["derivation", "proof", "derive", "show that", "steps"],
    "node": null,
    "features": {"math": true, "answerSpace": true}
  },
  {
    "id": "graph_work",
    "label": "Graph / grid work",
    "description": "Draw or read a graph on a supplied grid.",
    "category": "mathematical",
    "levels": ["secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "numerical",
    "defaultMarks": 4,
    "keywords": ["graph", "grid", "plot", "axis", "chart"],
    "node": "iaDrawFrame",
    "features": {"draw": true, "math": true}
  },
  {
    "id": "data_interpretation",
    "label": "Data interpretation",
    "description": "Read or interpret a table or data set.",
    "category": "mathematical",
    "levels": ["secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "numerical",
    "defaultMarks": 4,
    "keywords": ["data", "interpret", "table", "graph", "analyse"],
    "node": null,
    "features": {"table": true, "math": true}
  },
  {
    "id": "table_completion",
    "label": "Complete the table",
    "description": "Fill in the missing cells of a table.",
    "category": "technical",
    "levels": ["middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 4,
    "keywords": ["table", "complete", "fill", "cells", "chart"],
    "node": null,
    "features": {"table": true, "blanks": true}
  },
  {
    "id": "technical_diagram",
    "label": "Technical diagram",
    "description": "Label and annotate a technical drawing.",
    "category": "technical",
    "levels": ["engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 5,
    "keywords": ["diagram", "technical", "annotate", "drawing", "label"],
    "node": "iaLabelDiagram",
    "features": {"labels": true, "draw": true}
  },
  {
    "id": "formula_based",
    "label": "Formula-based problem",
    "description": "Solve a problem by applying a formula.",
    "category": "technical",
    "levels": ["engineering", "postgrad", "professional"],
    "apiType": "numerical",
    "defaultMarks": 5,
    "keywords": ["formula", "equation", "solve", "substitute", "calculate"],
    "node": null,
    "features": {"math": true, "answerSpace": true}
  },
  {
    "id": "code_output",
    "label": "Code / output",
    "description": "Predict the output or explain a code fragment.",
    "category": "technical",
    "levels": ["undergrad", "engineering", "postgrad", "professional"],
    "apiType": "short_answer",
    "defaultMarks": 3,
    "keywords": ["code", "output", "program", "predict", "trace"],
    "node": null,
    "features": {"answerSpace": true}
  },
  {
    "id": "sql_query",
    "label": "Write the query",
    "description": "Write a query or command for a given task.",
    "category": "technical",
    "levels": ["undergrad", "engineering", "postgrad", "professional"],
    "apiType": "short_answer",
    "defaultMarks": 3,
    "keywords": ["sql", "query", "database", "write", "command"],
    "node": null,
    "features": {"answerSpace": true}
  },
  {
    "id": "comprehension",
    "label": "Reading comprehension",
    "description": "A passage followed by linked questions.",
    "category": "comprehension",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 10,
    "keywords": ["comprehension", "passage", "read", "unseen", "questions"],
    "node": "iaStimulus",
    "features": {"stimulus": true, "children": true}
  },
  {
    "id": "case_study",
    "label": "Case study",
    "description": "A scenario followed by analytical questions.",
    "category": "comprehension",
    "levels": ["senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 10,
    "keywords": ["case study", "scenario", "analyse", "situation", "questions"],
    "node": "iaStimulus",
    "features": {"stimulus": true, "children": true}
  },
  {
    "id": "source_based",
    "label": "Source-based question",
    "description": "A source extract followed by questions.",
    "category": "comprehension",
    "levels": ["secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 5,
    "keywords": ["source", "extract", "document", "based", "questions"],
    "node": "iaStimulus",
    "features": {"stimulus": true, "children": true}
  },
  {
    "id": "data_case",
    "label": "Data / passage case set",
    "description": "A data set or passage with linked analytical questions.",
    "category": "comprehension",
    "levels": ["professional"],
    "apiType": "descriptive",
    "defaultMarks": 10,
    "keywords": ["data", "passage", "case", "set", "analysis"],
    "node": "iaStimulus",
    "features": {"stimulus": true, "children": true, "table": true}
  },
  {
    "id": "observation",
    "label": "Observation / record",
    "description": "Record observations or readings in a table.",
    "category": "practical",
    "levels": ["senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 5,
    "keywords": ["observation", "record", "readings", "table", "experiment"],
    "node": null,
    "features": {"table": true, "answerSpace": true}
  },
  {
    "id": "project",
    "label": "Project / activity",
    "description": "A practical project or drawing activity.",
    "category": "practical",
    "levels": ["primary", "middle", "secondary", "senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 10,
    "keywords": ["project", "activity", "make", "build", "draw"],
    "node": "iaDrawFrame",
    "features": {"draw": true, "answerSpace": true}
  },
  {
    "id": "viva",
    "label": "Viva / oral",
    "description": "An oral examination question.",
    "category": "practical",
    "levels": ["senior", "undergrad", "engineering", "postgrad", "professional"],
    "apiType": "descriptive",
    "defaultMarks": 5,
    "keywords": ["viva", "oral", "speaking", "explain", "interview"],
    "node": null,
    "features": {}
  }
]