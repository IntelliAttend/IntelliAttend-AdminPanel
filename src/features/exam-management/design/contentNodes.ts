/**
 * The question-content node contract.
 *
 * Authored question content is stored as TipTap/ProseMirror JSON and rendered
 * three times: in the editor, in the on-screen preview and in the server-side
 * PDF. Those three must agree about which node names exist, or a paper will
 * look different depending on where it is opened.
 *
 * This module is the single manifest. It is intentionally framework-free so
 * the PDF renderer's Python twin (`pdf_renderer._render_node`) can mirror the
 * same names. Unknown nodes are never dropped: the preview shows a labelled
 * placeholder and the PDF prints a visible marker with the node's text.
 */
import type { JSONContent } from '@tiptap/core'

/** Institution-specific nodes prefixed with `ia` (IntelliAttend). */
export const IA_NODE_NAMES = [
  'iaImage',
  'iaField',
  'iaAnswerLines',
  'iaMarks',
  'iaPageBreak',
  // Phase B structural nodes.
  'iaBlank',
  'iaMatching',
  'iaOrdering',
  'iaPictureGrid',
  'iaLabelDiagram',
  // Phase C activity / stimulus nodes.
  'iaTraceRow',
  'iaDrawFrame',
  'iaAnswerBox',
  'iaStimulus',
] as const

export type IaNodeName = (typeof IA_NODE_NAMES)[number]

/** Every node name a paper document may contain. */
export type ContentNodeName = IaNodeName

/** Node names the standard editor emits, plus the `ia*` extensions. */
export const KNOWN_NODE_NAMES: ReadonlySet<string> = new Set<string>([
  'doc',
  'paragraph',
  'text',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
  'codeBlock',
  'hardBreak',
  'horizontalRule',
  'image',
  'inlineMath',
  'blockMath',
  'table',
  'tableRow',
  'tableHeader',
  'tableCell',
  ...IA_NODE_NAMES,
])

/** Marks are not nodes, but a renderer should recognise the standard set. */
export const KNOWN_MARK_NAMES: ReadonlySet<string> = new Set<string>([
  'bold',
  'italic',
  'underline',
  'strike',
  'superscript',
  'subscript',
  'link',
])

/** Attribute defaults per `ia*` node, shared by the editor and serialiser. */
export const IA_NODE_ATTRS: Record<IaNodeName, Record<string, unknown>> = {
  iaImage: {
    artifact_id: null,
    src: null,
    alt: '',
    width_mm: 0,
    alignment: 'left',
  },
  iaField: { key: '', label: '', fallback: '' },
  iaAnswerLines: { lines: 3, spacing_mm: 8, ruled: true, label: '' },
  iaMarks: { marks: '' },
  iaPageBreak: {},
  iaBlank: { id: '', style: 'dots', width_mm: 30, hint: '' },
  iaMatching: {
    id: '',
    left_heading: 'Column A',
    right_heading: 'Column B',
    left: [],
    right: [],
    show_letters: true,
    shuffle: false,
  },
  iaOrdering: { id: '', items: [], style: 'boxes' },
  iaPictureGrid: { id: '', items: [], columns: 3, item_height_mm: 28, frame: true },
  iaLabelDiagram: {
    id: '',
    artifact_id: null,
    labels: [],
    leader_lines: true,
    show_bank: true,
  },
  iaTraceRow: { id: '', text: 'A a', repeats: 3, guide: 'dotted', baseline: true },
  iaDrawFrame: { id: '', height_mm: 45, label: '', background: 'blank' },
  iaAnswerBox: { id: '', height_mm: 40, label: '', border: true, guide: 'none' },
  iaStimulus: { id: '', title: '', artifact_id: null, bordered: true, columns: 1 },
}

/** One match-able item in an `iaMatching` block. */
export interface IaMatchItem {
  id: string
  text: string
  artifact_id?: string | null
}

/** One picture in an `iaPictureGrid`. */
export interface IaPictureItem {
  id: string
  artifact_id?: string | null
  caption?: string
}

/** One placement marker in an `iaLabelDiagram`. */
export interface IaLabel {
  id: string
  x: number
  y: number
  text: string
}

/** One row in an `iaOrdering` block. */
export interface IaOrderItem {
  id: string
  text: string
}

export interface UnknownNode {
  type: string
  count: number
  text: string
}

/** Generate a stable id for a new structured node / item. */
export function iaId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${prefix}_${random}`
}

/** Collect the first non-empty text under a node, depth-first. */
function firstText(node: JSONContent): string {
  if (typeof node.text === 'string' && node.text.trim()) return node.text.trim().slice(0, 120)
  for (const child of node.content ?? []) {
    const found = firstText(child)
    if (found) return found
  }
  return ''
}

/** Collect unknown node types once each, with a text sample for diagnostics. */
export function scanUnknownNodes(doc: JSONContent | null | undefined): UnknownNode[] {
  if (!doc) return []
  const seen = new Map<string, UnknownNode>()
  const walk = (node: JSONContent) => {
    const type = typeof node.type === 'string' ? node.type : ''
    if (type && !KNOWN_NODE_NAMES.has(type)) {
      const existing = seen.get(type)
      const sample = firstText(node)
      if (existing) {
        existing.count += 1
        if (!existing.text && sample) existing.text = sample
      } else {
        seen.set(type, { type, count: 1, text: sample })
      }
    }
    ;(node.content ?? []).forEach(walk)
  }
  walk(doc)
  return Array.from(seen.values())
}

/** True when the document contains only nodes this client understands. */
export function hasOnlyKnownNodes(doc: JSONContent | null | undefined): boolean {
  return scanUnknownNodes(doc).length === 0
}

/** Keys that only make sense while a response is live (signed URLs). */
const RUNTIME_ATTR_KEYS = new Set(['src', 'url', 'token', 'expires_at'])

/**
 * Return a deep copy safe to store.
 *
 * `iaImage` references an artifact by id; the signed ``src`` used by the
 * editor expires and must never be persisted. Plain `image` nodes keep their
 * source for backward compatibility with content authored before `iaImage`.
 */
export function stripRuntimeAttrs(doc: JSONContent | null | undefined): JSONContent {
  if (!doc) return { type: 'doc', content: [] }
  const walk = (node: JSONContent): JSONContent => {
    const attrs = node.attrs as Record<string, unknown> | undefined
    let nextAttrs = attrs
    if (attrs && node.type === 'iaImage') {
      nextAttrs = { ...attrs }
      for (const key of RUNTIME_ATTR_KEYS) delete nextAttrs[key]
      if (typeof nextAttrs.artifact_id !== 'string' || !nextAttrs.artifact_id) {
        nextAttrs.artifact_id = null
      }
    }
    return {
      ...node,
      ...(nextAttrs ? { attrs: nextAttrs } : {}),
      ...(node.content ? { content: node.content.map(walk) } : {}),
    }
  }
  return walk(doc)
}

/** The first artifact id referenced by an `iaImage` node, if any. */
export function iaImageArtifactId(node: JSONContent): string | null {
  if (node.type !== 'iaImage') return null
  const value = (node.attrs as { artifact_id?: unknown } | undefined)?.artifact_id
  return typeof value === 'string' && value ? value : null
}

// ── Structured node helpers ────────────────────────────────────────────
//
// Panels edit these blocks through the document JSON rather than through the
// editor cursor. Keeping the helpers here means the editor, preview, panels
// and serialiser all agree about the node shape.

function attrsOf(node: JSONContent): Record<string, unknown> {
  const attrs = node.attrs
  return attrs && typeof attrs === 'object' ? (attrs as Record<string, unknown>) : {}
}

/** First node of a given type, depth-first. */
export function findNode(
  doc: JSONContent | null | undefined,
  type: ContentNodeName,
): JSONContent | null {
  if (!doc) return null
  if (doc.type === type) return doc
  for (const child of doc.content ?? []) {
    const found = findNode(child, type)
    if (found) return found
  }
  return null
}

/** Every node of a given type, depth-first. */
export function findNodes(
  doc: JSONContent | null | undefined,
  type: ContentNodeName,
): JSONContent[] {
  if (!doc) return []
  const out: JSONContent[] = []
  const walk = (node: JSONContent) => {
    if (node.type === type) out.push(node)
    for (const child of node.content ?? []) walk(child)
  }
  walk(doc)
  return out
}

export function hasNode(doc: JSONContent | null | undefined, type: ContentNodeName): boolean {
  return findNode(doc, type) !== null
}

/** Read a structured node's attributes, with sane defaults. */
export function nodeAttrs(
  doc: JSONContent | null | undefined,
  type: ContentNodeName,
): Record<string, unknown> {
  const node = findNode(doc, type)
  return node ? { ...(IA_NODE_ATTRS[type] ?? {}), ...attrsOf(node) } : { ...(IA_NODE_ATTRS[type] ?? {}) }
}

/** Replace the attributes of the first node of `type`, preserving children. */
export function replaceNodeAttrs(
  doc: JSONContent,
  type: ContentNodeName,
  attrs: Record<string, unknown>,
): JSONContent {
  let replaced = false
  const walk = (node: JSONContent): JSONContent => {
    if (!replaced && node.type === type) {
      replaced = true
      return { ...node, attrs: { ...attrsOf(node), ...attrs } }
    }
    return {
      ...node,
      ...(node.content ? { content: node.content.map(walk) } : {}),
    }
  }
  return walk(doc)
}

/** Replace the attributes of the nth node of `type`. */
export function updateNodeAt(
  doc: JSONContent,
  type: ContentNodeName,
  index: number,
  attrs: Record<string, unknown>,
): JSONContent {
  let seen = 0
  const walk = (node: JSONContent): JSONContent => {
    if (node.type === type) {
      const current = seen++
      if (current === index) return { ...node, attrs: { ...attrsOf(node), ...attrs } }
    }
    return {
      ...node,
      ...(node.content ? { content: node.content.map(walk) } : {}),
    }
  }
  return walk(doc)
}

/** Remove the nth node of `type`. A paragraph that becomes empty is kept. */
export function removeNodeAt(
  doc: JSONContent,
  type: ContentNodeName,
  index: number,
): JSONContent {
  let seen = 0
  const walk = (node: JSONContent): JSONContent | null => {
    if (node.type === type) {
      const current = seen++
      if (current === index) return null
    }
    if (!node.content) return node
    return {
      ...node,
      content: node.content
        .map(walk)
        .filter((child): child is JSONContent => child !== null),
    }
  }
  return walk(doc) ?? { type: 'doc', content: [] }
}

/** Append top-level nodes to a document. */
export function appendNodes(doc: JSONContent, nodes: JSONContent[]): JSONContent {
  return { ...doc, content: [...(doc.content ?? []), ...nodes] }
}

/** Insert a top-level node of `type` when the document has none. */
export function ensureNode(doc: JSONContent, node: JSONContent): JSONContent {
  const type = node.type as ContentNodeName
  if (type && hasNode(doc, type)) return doc
  return appendNodes(doc, [node])
}

export function createBlankNode(overrides: Partial<Record<string, unknown>> = {}): JSONContent {
  return {
    type: 'iaBlank',
    attrs: { ...IA_NODE_ATTRS.iaBlank, id: iaId('blank'), ...overrides },
  }
}

export function createMatchingNode(
  pairs: { left: string; right: string }[] = [
    { left: '', right: '' },
    { left: '', right: '' },
    { left: '', right: '' },
  ],
): JSONContent {
  return {
    type: 'iaMatching',
    attrs: {
      ...IA_NODE_ATTRS.iaMatching,
      id: iaId('match'),
      left: pairs.map((pair) => ({ id: iaId('l'), text: pair.left })),
      right: pairs.map((pair) => ({ id: iaId('r'), text: pair.right })),
    },
  }
}

export function createOrderingNode(items: string[] = ['', '', '', '']): JSONContent {
  return {
    type: 'iaOrdering',
    attrs: {
      ...IA_NODE_ATTRS.iaOrdering,
      id: iaId('order'),
      items: items.map((text) => ({ id: iaId('item'), text })),
    },
  }
}

export function createPictureGridNode(
  captions: string[] = ['', '', '', ''],
  overrides: Record<string, unknown> = {},
): JSONContent {
  return {
    type: 'iaPictureGrid',
    attrs: {
      ...IA_NODE_ATTRS.iaPictureGrid,
      id: iaId('pics'),
      items: captions.map((caption) => ({ id: iaId('pic'), artifact_id: null, caption })),
      ...overrides,
    },
  }
}

export function createLabelDiagramNode(overrides: Record<string, unknown> = {}): JSONContent {
  return {
    type: 'iaLabelDiagram',
    attrs: {
      ...IA_NODE_ATTRS.iaLabelDiagram,
      id: iaId('label'),
      labels: [],
      ...overrides,
    },
  }
}

export function createTraceRowNode(overrides: Record<string, unknown> = {}): JSONContent {
  return {
    type: 'iaTraceRow',
    attrs: { ...IA_NODE_ATTRS.iaTraceRow, id: iaId('trace'), ...overrides },
  }
}

export function createDrawFrameNode(overrides: Record<string, unknown> = {}): JSONContent {
  return {
    type: 'iaDrawFrame',
    attrs: { ...IA_NODE_ATTRS.iaDrawFrame, id: iaId('draw'), ...overrides },
  }
}

export function createAnswerBoxNode(overrides: Record<string, unknown> = {}): JSONContent {
  return {
    type: 'iaAnswerBox',
    attrs: { ...IA_NODE_ATTRS.iaAnswerBox, id: iaId('abox'), ...overrides },
  }
}

export function createAnswerLinesNode(overrides: Record<string, unknown> = {}): JSONContent {
  return {
    type: 'iaAnswerLines',
    attrs: { ...IA_NODE_ATTRS.iaAnswerLines, ...overrides },
  }
}

/**
 * The stimulus container is a real block node (`content: block+`), so its
 * passage is edited inline and its children render recursively in the preview
 * and PDF. It must always start with at least one block.
 */
export function createStimulusNode(overrides: Record<string, unknown> = {}): JSONContent {
  return {
    type: 'iaStimulus',
    attrs: { ...IA_NODE_ATTRS.iaStimulus, id: iaId('stim'), ...overrides },
    content: [{ type: 'paragraph' }],
  }
}

/** Artifact ids referenced anywhere in a document (images and picture grids). */
export function collectArtifactIds(doc: JSONContent | null | undefined): string[] {
  if (!doc) return []
  const ids = new Set<string>()
  const walk = (node: JSONContent) => {
    const attrs = attrsOf(node)
    if (node.type === 'iaImage' || node.type === 'iaLabelDiagram' || node.type === 'iaStimulus') {
      if (typeof attrs.artifact_id === 'string' && attrs.artifact_id) ids.add(attrs.artifact_id)
    }
    if (node.type === 'iaPictureGrid' && Array.isArray(attrs.items)) {
      for (const item of attrs.items as IaPictureItem[]) {
        if (item && typeof item.artifact_id === 'string' && item.artifact_id) ids.add(item.artifact_id)
      }
    }
    if (node.type === 'iaMatching') {
      for (const list of [attrs.left, attrs.right]) {
        if (!Array.isArray(list)) continue
        for (const item of list as IaMatchItem[]) {
          if (item && typeof item.artifact_id === 'string' && item.artifact_id) ids.add(item.artifact_id)
        }
      }
    }
    for (const child of node.content ?? []) walk(child)
  }
  walk(doc)
  return Array.from(ids)
}