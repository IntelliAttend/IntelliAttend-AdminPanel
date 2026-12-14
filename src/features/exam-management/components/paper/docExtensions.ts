/**
 * Shared TipTap extension set for paper content.
 *
 * The same extensions drive the editor and the read-only renderer so the
 * preview (and the PDF renderer fed the same JSON) sees identical nodes.
 * The mathematics nodes are rendered with KaTeX.
 *
 * Structured Phase B blocks are atoms: their data lives in attributes and is
 * edited by the question inspector. The editor shows a compact, labelled
 * placeholder (never a blank gap), which keeps the canvas readable while the
 * inspector owns detailed editing.
 */
import type { Extensions, JSONContent } from '@tiptap/core'
import { Node, generateHTML, mergeAttributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import Image from '@tiptap/extension-image'
import Superscript from '@tiptap/extension-superscript'
import Subscript from '@tiptap/extension-subscript'
import Placeholder from '@tiptap/extension-placeholder'
import Mathematics from '@tiptap/extension-mathematics'
import { IA_NODE_ATTRS, type IaNodeName } from '../../design/contentNodes'

function arrayLength(value: unknown): number {
  return Array.isArray(value) ? value.length : 0
}

function blockChip(label: string): [string, Record<string, unknown>, string] {
  return ['div', { class: 'ia-block-chip' }, label]
}

/**
 * `ia*` nodes are deliberately simple. Their value is the stored contract, not
 * rich editor chrome: every renderer reads the same attributes, and content
 * authored by a newer client still round-trips through an older one.
 */
function iaNode(
  name: IaNodeName,
  options: { inline?: boolean; group?: string },
) {
  return Node.create({
    name,
    inline: options.inline ?? false,
    group: options.group ?? 'block',
    atom: true,
    selectable: true,
    addAttributes() {
      return Object.fromEntries(
        Object.entries(IA_NODE_ATTRS[name]).map(([key, value]) => [key, { default: value }]),
      )
    },
    parseHTML() {
      return [{ tag: `[data-ia-node="${name}"]` }]
    },
    renderHTML({ HTMLAttributes }) {
      const attrs = mergeAttributes(HTMLAttributes, { 'data-ia-node': name })
      if (name === 'iaImage') {
        const width = Number(attrs.width_mm) || 0
        return [
          'img',
          mergeAttributes(attrs, {
            src: typeof attrs.src === 'string' ? attrs.src : '',
            style: width > 0 ? `width:${width}mm` : '',
          }),
        ]
      }
      if (name === 'iaPageBreak') {
        return ['div', mergeAttributes(attrs, { class: 'ia-page-break' })]
      }
      if (name === 'iaAnswerLines') {
        const lines = Math.max(0, Math.min(30, Number(attrs.lines) || 0))
        const label = typeof attrs.label === 'string' ? attrs.label : ''
        const ruled = attrs.ruled !== false
        return [
          'div',
          mergeAttributes(attrs, { class: 'ia-answer-lines' }),
          ...(label ? [['span', { class: 'ia-answer-label' }, label] as [string, Record<string, unknown>, string]] : []),
          [
            'div',
            {
              class: 'ia-answer-lines-body',
              style: `height:${lines * (Number(attrs.spacing_mm) || 8)}mm;${
                ruled ? '' : 'background:none;'
              }`,
            },
          ] as [string, Record<string, unknown>],
        ]
      }
      if (name === 'iaAnswerBox') {
        const height = Math.max(10, Math.min(200, Number(attrs.height_mm) || 40))
        return [
          'div',
          mergeAttributes(attrs, {
            class: `ia-answer-box ia-answer-box-${String(attrs.guide ?? 'none')}`,
            style: `min-height:${height}mm`,
          }),
          String(attrs.label ?? ''),
        ]
      }
      if (name === 'iaTraceRow') {
        const text = String(attrs.text ?? '')
        const repeats = Math.max(1, Math.min(12, Number(attrs.repeats) || 3))
        return [
          'div',
          mergeAttributes(attrs, { class: `ia-trace-row ia-trace-${String(attrs.guide ?? 'dotted')}` }),
          Array.from({ length: repeats }, () => text).join('\u2003'),
        ]
      }
      if (name === 'iaDrawFrame') {
        const height = Math.max(15, Math.min(250, Number(attrs.height_mm) || 45))
        return [
          'div',
          mergeAttributes(attrs, {
            class: `ia-draw-frame ia-draw-${String(attrs.background ?? 'blank')}`,
            style: `min-height:${height}mm`,
          }),
          String(attrs.label ?? ''),
        ]
      }
      if (name === 'iaBlank') {
        const width = Math.max(5, Math.min(120, Number(attrs.width_mm) || 30))
        const style = attrs.style === 'line' ? 'solid' : attrs.style === 'box' ? 'solid' : 'dotted'
        return [
          'span',
          mergeAttributes(attrs, {
            class: `ia-blank ia-blank-${String(attrs.style ?? 'dots')}`,
            style: `min-width:${width}mm;border-bottom-style:${style}`,
          }),
          '\u00a0',
        ]
      }
      if (name === 'iaMatching') {
        return blockChip(`Match the following · ${Math.max(arrayLength(attrs.left), arrayLength(attrs.right))} pairs`)
      }
      if (name === 'iaOrdering') {
        return blockChip(`Arrange in order · ${arrayLength(attrs.items)} items`)
      }
      if (name === 'iaPictureGrid') {
        return blockChip(`Picture grid · ${arrayLength(attrs.items)} images`)
      }
      if (name === 'iaLabelDiagram') {
        return blockChip(`Label the diagram · ${arrayLength(attrs.labels)} labels`)
      }
      if (name === 'iaMarks') {
        return ['span', mergeAttributes(attrs, { class: 'ia-marks' }), `(${attrs.marks ?? ''})`]
      }
      return ['span', mergeAttributes(attrs, { class: 'ia-field' }), String(attrs.label ?? '')]
    },
  })
}

/**
 * The stimulus container is a real block node (`content: block+`). Its passage
 * is edited inline and its children are ordinary block content that the editor,
 * preview and PDF all walk recursively.
 */
const StimulusNode = Node.create({
  name: 'iaStimulus',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return Object.fromEntries(
      Object.entries(IA_NODE_ATTRS.iaStimulus).map(([key, value]) => [key, { default: value }]),
    )
  },
  parseHTML() {
    return [{ tag: '[data-ia-node="iaStimulus"]' }]
  },
  renderHTML({ HTMLAttributes }) {
    const attrs = mergeAttributes(HTMLAttributes, {
      'data-ia-node': 'iaStimulus',
      class: 'ia-stimulus',
    })
    return [
      'div',
      attrs,
      ['div', { class: 'ia-stimulus-title' }, String(attrs.title ?? '')],
      ['div', { class: 'ia-stimulus-body' }, 0],
    ]
  },
})

const IA_EXTENSIONS: Extensions = [
  iaNode('iaImage', { group: 'block' }),
  iaNode('iaField', { inline: true, group: 'inline' }),
  iaNode('iaAnswerLines', { group: 'block' }),
  iaNode('iaMarks', { inline: true, group: 'inline' }),
  iaNode('iaPageBreak', { group: 'block' }),
  iaNode('iaBlank', { inline: true, group: 'inline' }),
  iaNode('iaMatching', { group: 'block' }),
  iaNode('iaOrdering', { group: 'block' }),
  iaNode('iaPictureGrid', { group: 'block' }),
  iaNode('iaLabelDiagram', { group: 'block' }),
  iaNode('iaTraceRow', { group: 'block' }),
  iaNode('iaDrawFrame', { group: 'block' }),
  iaNode('iaAnswerBox', { group: 'block' }),
  StimulusNode,
]

export function buildDocExtensions(placeholder = 'Type the question…'): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      link: { openOnClick: false },
    }),
    Underline,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({ inline: false, allowBase64: false }),
    Superscript,
    Subscript,
    Placeholder.configure({ placeholder }),
    Mathematics.configure({
      katexOptions: { throwOnError: false, strict: 'ignore' },
    }),
    ...IA_EXTENSIONS,
  ]
}

/** Render authored JSON to HTML for read-only areas (preview, collapsed cards). */
export function renderDocHtml(doc: JSONContent | null | undefined): string {
  if (!doc || !doc.type) return ''
  try {
    return generateHTML(doc, buildDocExtensions())
  } catch {
    // A rendering failure must never blank a question.
    return ''
  }
}