import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import {
  IA_NODE_NAMES,
  KNOWN_NODE_NAMES,
  collectArtifactIds,
  createAnswerBoxNode,
  createDrawFrameNode,
  createStimulusNode,
  createTraceRowNode,
  findNode,
  findNodes,
  hasOnlyKnownNodes,
  removeNodeAt,
  scanUnknownNodes,
  stripRuntimeAttrs,
  updateNodeAt,
} from './contentNodes'

describe('content node contract', () => {
  it('registers every ia node and the standard editor nodes', () => {
    for (const name of IA_NODE_NAMES) expect(KNOWN_NODE_NAMES.has(name)).toBe(true)
    expect(KNOWN_NODE_NAMES.has('paragraph')).toBe(true)
    expect(KNOWN_NODE_NAMES.has('tableCell')).toBe(true)
  })

  it('reports unknown nodes once with a sample', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [
        { type: 'mysteryBlock', content: [{ type: 'text', text: 'hello' }] },
        { type: 'mysteryBlock' },
      ],
    }
    const unknown = scanUnknownNodes(doc)
    expect(unknown).toHaveLength(1)
    expect(unknown[0]).toMatchObject({ type: 'mysteryBlock', count: 2, text: 'hello' })
    expect(hasOnlyKnownNodes(doc)).toBe(false)
  })

  it('accepts a document made only of known nodes', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Q1' }] },
        { type: 'iaImage', attrs: { artifact_id: 'a1' } },
        { type: 'iaAnswerLines', attrs: { lines: 3 } },
      ],
    }
    expect(scanUnknownNodes(doc)).toEqual([])
    expect(hasOnlyKnownNodes(doc)).toBe(true)
  })

  it('strips the signed src from iaImage but keeps the artifact id', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'iaImage',
          attrs: {
            artifact_id: 'artifact-1',
            src: 'https://example.test/content?token=expiring',
            alt: 'diagram',
          },
        },
      ],
    }
    const stored = stripRuntimeAttrs(doc)
    const attrs = (stored.content?.[0].attrs ?? {}) as Record<string, unknown>
    expect(attrs.artifact_id).toBe('artifact-1')
    expect(attrs.alt).toBe('diagram')
    expect(attrs.src).toBeUndefined()
    // The original document is not mutated.
    expect((doc.content?.[0].attrs as { src?: string }).src).toContain('token=')
  })

  it('leaves a legacy image node intact', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [{ type: 'image', attrs: { src: 'https://example.test/legacy.png' } }],
    }
    const stored = stripRuntimeAttrs(doc)
    expect((stored.content?.[0].attrs as { src?: string }).src).toBe(
      'https://example.test/legacy.png',
    )
  })
})

describe('structured node helpers', () => {
  const doc: JSONContent = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Complete: ' }, { type: 'iaBlank', attrs: { id: 'b1' } }] },
      { type: 'paragraph', content: [{ type: 'iaBlank', attrs: { id: 'b2' } }] },
      {
        type: 'iaPictureGrid',
        attrs: { items: [{ id: 'p1', artifact_id: 'art-1', caption: 'Cat' }] },
      },
      { type: 'iaLabelDiagram', attrs: { artifact_id: 'art-2', labels: [] } },
    ],
  }

  it('finds and counts structured nodes', () => {
    expect(findNode(doc, 'iaBlank')).not.toBeNull()
    expect(findNodes(doc, 'iaBlank')).toHaveLength(2)
    expect(findNode(doc, 'iaMatching')).toBeNull()
  })

  it('updates and removes a specific occurrence', () => {
    const updated = updateNodeAt(doc, 'iaBlank', 1, { style: 'box' })
    const blanks = findNodes(updated, 'iaBlank')
    expect((blanks[0].attrs as { style?: string }).style).toBeUndefined()
    expect((blanks[1].attrs as { style?: string }).style).toBe('box')

    const removed = removeNodeAt(doc, 'iaBlank', 0)
    expect(findNodes(removed, 'iaBlank')).toHaveLength(1)
  })

  it('collects artifact ids from pictures, diagrams and matching pairs', () => {
    const withMatching: JSONContent = {
      type: 'doc',
      content: [
        ...(doc.content ?? []),
        {
          type: 'iaMatching',
          attrs: {
            left: [{ id: 'l1', text: 'A', artifact_id: 'art-3' }],
            right: [{ id: 'r1', text: 'B' }],
          },
        },
      ],
    }
    expect(collectArtifactIds(withMatching).sort()).toEqual(['art-1', 'art-2', 'art-3'])
  })
})

describe('Phase C activity nodes', () => {
  it('creates a trace row, draw frame and answer box with defaults', () => {
    const trace = createTraceRowNode({ text: 'A a' })
    expect(trace.type).toBe('iaTraceRow')
    expect((trace.attrs as { text?: string }).text).toBe('A a')

    const draw = createDrawFrameNode()
    expect(draw.type).toBe('iaDrawFrame')
    expect(Number((draw.attrs as { height_mm?: number }).height_mm)).toBeGreaterThan(0)

    const box = createAnswerBoxNode()
    expect(box.type).toBe('iaAnswerBox')
    expect((box.attrs as { guide?: string }).guide).toBe('none')
  })

  it('creates a stimulus with at least one block of content', () => {
    const stimulus = createStimulusNode({ title: 'Passage' })
    expect(stimulus.type).toBe('iaStimulus')
    expect(stimulus.content).toHaveLength(1)
    expect(stimulus.content?.[0].type).toBe('paragraph')
  })

  it('collects an artifact id from a stimulus image', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [{ type: 'iaStimulus', attrs: { artifact_id: 'stim-1', title: 'P' }, content: [] }],
    }
    expect(collectArtifactIds(doc)).toEqual(['stim-1'])
  })
})
