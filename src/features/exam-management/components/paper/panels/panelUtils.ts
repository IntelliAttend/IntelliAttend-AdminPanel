/**
 * Shared helpers for the capability-driven question panels.
 *
 * Panels write structured nodes through the document JSON, never through a
 * per-type editor screen. This keeps adding a type to one registry row.
 */
import type { JSONContent } from '@tiptap/core'
import {
  createDrawFrameNode,
  createLabelDiagramNode,
  createMatchingNode,
  createOrderingNode,
  createPictureGridNode,
  createStimulusNode,
  createTraceRowNode,
  ensureNode,
  IA_NODE_ATTRS,
  replaceNodeAttrs,
  type ContentNodeName,
} from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'

function templateNode(type: ContentNodeName): JSONContent {
  switch (type) {
    case 'iaMatching':
      return createMatchingNode()
    case 'iaOrdering':
      return createOrderingNode()
    case 'iaPictureGrid':
      return createPictureGridNode()
    case 'iaLabelDiagram':
      return createLabelDiagramNode()
    case 'iaTraceRow':
      return createTraceRowNode()
    case 'iaDrawFrame':
      return createDrawFrameNode()
    case 'iaStimulus':
      return createStimulusNode()
    default:
      return { type, attrs: { ...(IA_NODE_ATTRS[type] ?? {}) } }
  }
}

/** Patch that replaces (or first inserts) a structured node's attributes. */
export function patchNodeAttrs(
  question: PaperQuestionDraft,
  type: ContentNodeName,
  attrs: Record<string, unknown>,
): Partial<PaperQuestionDraft> {
  const base = question.content && question.content.type ? question.content : { type: 'doc', content: [] }
  const content = replaceNodeAttrs(ensureNode(base, templateNode(type)), type, attrs)
  return { content }
}

/** Move an item inside an array without mutating the source. */
export function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction
  if (index < 0 || target < 0 || target >= list.length) return list
  const next = [...list]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item)
  return next
}

export function replaceItem<T>(list: T[], index: number, item: T): T[] {
  return list.map((current, position) => (position === index ? item : current))
}

export function removeItem<T>(list: T[], index: number): T[] {
  return list.filter((_, position) => position !== index)
}

export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}