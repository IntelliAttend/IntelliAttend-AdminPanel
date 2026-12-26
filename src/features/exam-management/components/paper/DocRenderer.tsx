/**
 * Read-only renderer for authored question JSON.
 *
 * A recursive renderer is used instead of injecting editor HTML so the paper
 * preview only renders node types the editor actually produces, and math is
 * prepared with KaTeX in the same place as the PDF renderer.
 *
 * Structured Phase B nodes (blanks, matching, ordering, picture grids, label
 * diagrams) render their stored attributes here and in the PDF. Unknown nodes
 * are always visible.
 */
import { Box, Table, TableBody, TableCell, TableRow } from '@mui/material'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import type { JSONContent } from '@tiptap/core'
import { useArtifactUrl } from '../../hooks/useArtifactUrl'

const URL_PATTERN = /^(https?:|mailto:|data:image\/)/i

function safeSrc(src: unknown): string | undefined {
  if (typeof src !== 'string') return undefined
  return URL_PATTERN.test(src) ? src : undefined
}

function MathNode({ latex, block }: { latex: string; block: boolean }) {
  let html = ''
  try {
    html = katex.renderToString(latex, { throwOnError: false, displayMode: block, strict: 'ignore' })
  } catch {
    html = latex
  }
  return (
    <Box
      component={block ? 'div' : 'span'}
      sx={{ display: block ? 'block' : 'inline', my: block ? 1 : 0 }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

/**
 * Resolve a stored artifact id to a signed URL. Each image is its own
 * component so the hook rules stay valid inside the recursive renderer.
 */
function ArtifactImage({
  artifactId,
  src,
  alt,
  widthMm,
  maxHeightMm,
}: {
  artifactId?: string | null
  src?: unknown
  alt?: string
  widthMm?: number
  maxHeightMm?: number
}) {
  const direct = safeSrc(src)
  const query = useArtifactUrl(direct ? null : artifactId ?? null)
  const resolved = direct ?? query.data
  if (!resolved) {
    return (
      <Box
        component="span"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: '18mm',
          minHeight: '10mm',
          px: 0.75,
          border: '1px dashed',
          borderColor: 'divider',
          borderRadius: 1,
          color: 'text.disabled',
          fontSize: '0.72em',
          fontStyle: 'italic',
        }}
      >
        [image{alt ? `: ${alt}` : ''}]
      </Box>
    )
  }
  return (
    <Box
      component="img"
      src={resolved}
      alt={alt ?? ''}
      sx={{
        maxWidth: '100%',
        ...(maxHeightMm ? { maxHeight: `${maxHeightMm}mm` } : {}),
        ...(widthMm && widthMm > 0 ? { width: `${widthMm}mm` } : {}),
        objectFit: 'contain',
        display: 'block',
        my: 0.5,
      }}
    />
  )
}

function Inline({ node }: { node: JSONContent }) {
  let content: React.ReactNode = node.text ?? null
  const marks = node.marks ?? []
  for (const mark of marks) {
    switch (mark.type) {
      case 'bold':
        content = <strong>{content}</strong>
        break
      case 'italic':
        content = <em>{content}</em>
        break
      case 'underline':
        content = <span style={{ textDecoration: 'underline' }}>{content}</span>
        break
      case 'strike':
        content = <span style={{ textDecoration: 'line-through' }}>{content}</span>
        break
      case 'superscript':
        content = <sup>{content}</sup>
        break
      case 'subscript':
        content = <sub>{content}</sub>
        break
      case 'link': {
        const href = safeSrc((mark.attrs as { href?: string } | undefined)?.href)
        content = href ? (
          <a href={href} target="_blank" rel="noreferrer">
            {content}
          </a>
        ) : (
          content
        )
        break
      }
      default:
        break
    }
  }
  return <>{content}</>
}

interface MatchItem {
  id?: string
  text?: string
  artifact_id?: string | null
}

function MatchingBlock({ attrs }: { attrs: Record<string, unknown> }) {
  const left = Array.isArray(attrs.left) ? (attrs.left as MatchItem[]) : []
  const right = Array.isArray(attrs.right) ? (attrs.right as MatchItem[]) : []
  const rows = Math.max(left.length, right.length)
  if (rows === 0) return null
  return (
    <Table
      size="small"
      sx={{ my: 0.75, width: '100%', border: '1px solid', borderColor: 'divider' }}
    >
      <TableBody>
        <TableRow>
          <TableCell sx={{ fontWeight: 700, fontSize: '0.8em' }}>
            <strong>{String(attrs.left_heading ?? 'Column A')}</strong>
          </TableCell>
          <TableCell sx={{ width: '18%', textAlign: 'center', fontSize: '0.8em' }} />
          <TableCell sx={{ fontWeight: 700, fontSize: '0.8em' }}>
            <strong>{String(attrs.right_heading ?? 'Column B')}</strong>
          </TableCell>
        </TableRow>
        {Array.from({ length: rows }, (_, index) => (
          <TableRow key={index}>
            <TableCell sx={{ py: 0.5, fontSize: '0.9em' }}>
              {left[index]?.text || (left[index]?.artifact_id ? '🖼' : '—')}
            </TableCell>
            <TableCell sx={{ borderBottomStyle: 'dotted', py: 0.5 }} />
            <TableCell sx={{ py: 0.5, fontSize: '0.9em' }}>
              {attrs.show_letters !== false ? (
                <Box component="span" sx={{ fontWeight: 600, mr: 0.75 }}>
                  ({String.fromCharCode(97 + index)})
                </Box>
              ) : null}
              {right[index]?.text || (right[index]?.artifact_id ? '🖼' : '—')}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function OrderingBlock({ attrs }: { attrs: Record<string, unknown> }) {
  const items = Array.isArray(attrs.items) ? (attrs.items as MatchItem[]) : []
  if (items.length === 0) return null
  return (
    <Box sx={{ my: 0.75 }}>
      {items.map((item, index) => (
        <Box key={item.id ?? index} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, my: 0.4 }}>
          <Box
            component="span"
            sx={{
              width: '6mm',
              height: '5mm',
              flexShrink: 0,
              border: '1px solid',
              borderColor: 'text.secondary',
              borderRadius: attrs.style === 'boxes' ? 0.5 : 0,
            }}
          />
          <Box component="span" sx={{ fontSize: '0.92em' }}>
            {item.text || '—'}
          </Box>
        </Box>
      ))}
    </Box>
  )
}

interface PictureItem {
  id?: string
  artifact_id?: string | null
  caption?: string
}

function PictureGridBlock({ attrs }: { attrs: Record<string, unknown> }) {
  const items = Array.isArray(attrs.items) ? (attrs.items as PictureItem[]) : []
  const columns = Math.max(1, Math.min(6, Number(attrs.columns) || 3))
  const height = Math.max(10, Math.min(80, Number(attrs.item_height_mm) || 28))
  if (items.length === 0) return null
  return (
    <Box
      sx={{
        my: 0.75,
        display: 'grid',
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gap: 1.5,
      }}
    >
      {items.map((item, index) => (
        <Box
          key={item.id ?? index}
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1,
            p: 0.75,
            textAlign: 'center',
            minHeight: `${height}mm`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.5,
          }}
        >
          <ArtifactImage
            artifactId={item.artifact_id ?? null}
            alt={item.caption || `Picture ${index + 1}`}
            maxHeightMm={height - 8}
          />
          {item.caption ? (
            <Box sx={{ fontSize: '0.78em', color: 'text.secondary' }}>{item.caption}</Box>
          ) : null}
        </Box>
      ))}
    </Box>
  )
}

interface LabelMarker {
  id?: string
  x?: number
  y?: number
  text?: string
}

function LabelDiagramBlock({ attrs }: { attrs: Record<string, unknown> }) {
  const labels = Array.isArray(attrs.labels) ? (attrs.labels as LabelMarker[]) : []
  return (
    <Box sx={{ my: 0.75 }}>
      <Box
        sx={{
          position: 'relative',
          display: 'inline-block',
          maxWidth: '100%',
          minWidth: '40mm',
          minHeight: '24mm',
          border: attrs.artifact_id ? 'none' : '1px dashed',
          borderColor: 'divider',
          borderRadius: 1,
          overflow: 'hidden',
        }}
      >
        {attrs.artifact_id ? (
          <ArtifactImage artifactId={String(attrs.artifact_id)} alt="Diagram" maxHeightMm={80} />
        ) : (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '24mm',
              color: 'text.disabled',
              fontSize: '0.75em',
            }}
          >
            [diagram]
          </Box>
        )}
        {labels.map((label, index) => (
          <Box
            key={label.id ?? index}
            sx={{
              position: 'absolute',
              left: `${Math.max(0, Math.min(100, Number(label.x) || 0))}%`,
              top: `${Math.max(0, Math.min(100, Number(label.y) || 0))}%`,
              transform: 'translate(-50%, -50%)',
              width: 18,
              height: 18,
              borderRadius: '50%',
              border: '1px solid',
              borderColor: 'text.primary',
              bgcolor: 'background.paper',
              fontSize: '0.7em',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
            }}
          >
            {index + 1}
          </Box>
        ))}
      </Box>
      {attrs.show_bank !== false && labels.length > 0 ? (
        <Box sx={{ mt: 0.75, fontSize: '0.85em' }}>
          {labels.map((label, index) => (
            <Box component="span" key={label.id ?? index} sx={{ mr: 1.5 }}>
              {index + 1}. {label.text || '—'}
            </Box>
          ))}
        </Box>
      ) : null}
    </Box>
  )
}

function RenderNode({ node }: { node: JSONContent }) {
  const children = (node.content ?? []).map((child, index) => (
    <RenderNode key={index} node={child} />
  ))

  switch (node.type) {
    case 'doc':
      return <>{children}</>
    case 'text':
      return <Inline node={node} />
    case 'paragraph':
      return <Box component="p" sx={{ m: 0, mb: 0.5, whiteSpace: 'pre-wrap' }}>{children}</Box>
    case 'heading': {
      const level = (node.attrs as { level?: number } | undefined)?.level ?? 3
      const Tag = (`h${Math.min(4, Math.max(2, level))}` as 'h2' | 'h3' | 'h4')
      return <Box component={Tag} sx={{ m: 0, mb: 0.5, fontSize: '1.05em' }}>{children}</Box>
    }
    case 'bulletList':
      return <Box component="ul" sx={{ my: 0.5, pl: 2.5 }}>{children}</Box>
    case 'orderedList':
      return <Box component="ol" sx={{ my: 0.5, pl: 2.5 }}>{children}</Box>
    case 'listItem':
      return <Box component="li">{children}</Box>
    case 'blockquote':
      return (
        <Box component="blockquote" sx={{ my: 0.5, pl: 1.5, borderLeft: '3px solid', borderColor: 'divider' }}>
          {children}
        </Box>
      )
    case 'codeBlock':
      return (
        <Box component="pre" sx={{ my: 0.5, p: 0.75, bgcolor: 'action.hover', overflowX: 'auto', fontSize: '0.9em' }}>
          {children}
        </Box>
      )
    case 'hardBreak':
      return <br />
    case 'horizontalRule':
      return <Box component="hr" sx={{ my: 1, border: 0, borderTop: '1px solid', borderColor: 'divider' }} />
    case 'image': {
      const attrs = node.attrs as { src?: string; alt?: string } | undefined
      if (!safeSrc(attrs?.src)) return null
      return (
        <Box
          component="img"
          src={safeSrc(attrs?.src)}
          alt={String(attrs?.alt ?? '')}
          sx={{ maxWidth: '100%', my: 0.5, display: 'block' }}
        />
      )
    }
    case 'inlineMath': {
      const latex = String((node.attrs as { latex?: string } | undefined)?.latex ?? '')
      return <MathNode latex={latex} block={false} />
    }
    case 'blockMath': {
      const latex = String((node.attrs as { latex?: string } | undefined)?.latex ?? '')
      return <MathNode latex={latex} block />
    }
    case 'table':
      return (
        <Table size="small" sx={{ my: 0.5, width: 'auto', border: '1px solid', borderColor: 'divider' }}>
          <TableBody>{children}</TableBody>
        </Table>
      )
    case 'tableRow':
      return <TableRow>{children}</TableRow>
    case 'tableHeader':
    case 'tableCell': {
      const header = node.type === 'tableHeader'
      return (
        <TableCell
          component={header ? 'th' : 'td'}
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            fontWeight: header ? 700 : 400,
            py: 0.25,
            px: 0.5,
            fontSize: 'inherit',
          }}
        >
          {children}
        </TableCell>
      )
    }
    case 'iaImage': {
      const attrs = (node.attrs ?? {}) as {
        src?: string
        artifact_id?: string
        alt?: string
        width_mm?: number
      }
      return (
        <ArtifactImage
          artifactId={attrs.artifact_id}
          src={attrs.src}
          alt={attrs.alt}
          widthMm={attrs.width_mm}
        />
      )
    }
    case 'iaField': {
      const attrs = (node.attrs ?? {}) as { label?: string; fallback?: string }
      return (
        <span data-ia-field={String((node.attrs as { key?: string })?.key ?? '')}>
          {attrs.label || attrs.fallback || ''}
        </span>
      )
    }
    case 'iaAnswerLines': {
      const attrs = (node.attrs ?? {}) as {
        lines?: number
        spacing_mm?: number
        ruled?: boolean
        label?: string
      }
      const lines = Math.max(0, Math.min(30, Number(attrs.lines) || 0))
      const spacing = Number(attrs.spacing_mm) || 8
      return (
        <Box sx={{ my: 0.5 }}>
          {attrs.label ? (
            <Box component="span" sx={{ fontSize: '0.85em', color: 'text.secondary', mr: 1 }}>
              {attrs.label}
            </Box>
          ) : null}
          <Box
            aria-label={`${lines} answer lines`}
            sx={{
              height: `${lines * spacing}mm`,
              ...(attrs.ruled === false
                ? { border: '1px solid', borderColor: 'divider', borderRadius: 0.5 }
                : {
                    backgroundImage:
                      'repeating-linear-gradient(to bottom, transparent, transparent 7mm, rgba(15,23,42,0.35) 7mm, rgba(15,23,42,0.35) 7.2mm)',
                  }),
            }}
          />
        </Box>
      )
    }
    case 'iaAnswerBox': {
      const attrs = (node.attrs ?? {}) as {
        height_mm?: number
        label?: string
        border?: boolean
        guide?: string
      }
      const height = Math.max(10, Math.min(200, Number(attrs.height_mm) || 40))
      const guide = attrs.guide ?? 'none'
      return (
        <Box sx={{ my: 0.5 }}>
          {attrs.label ? (
            <Box component="span" sx={{ fontSize: '0.85em', color: 'text.secondary', mr: 1 }}>
              {attrs.label}
            </Box>
          ) : null}
          <Box
            sx={{
              minHeight: `${height}mm`,
              border: attrs.border === false ? 'none' : '1px solid',
              borderColor: 'divider',
              borderRadius: 0.5,
              ...(guide === 'grid'
                ? {
                    backgroundImage:
                      'linear-gradient(to right, rgba(15,23,42,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.12) 1px, transparent 1px)',
                    backgroundSize: '5mm 5mm',
                  }
                : {}),
              ...(guide === 'dots'
                ? { backgroundImage: 'radial-gradient(rgba(15,23,42,0.18) 1px, transparent 1px)', backgroundSize: '4mm 4mm' }
                : {}),
            }}
          />
        </Box>
      )
    }
    case 'iaTraceRow': {
      const attrs = (node.attrs ?? {}) as {
        text?: string
        repeats?: number
        guide?: string
        baseline?: boolean
      }
      const text = String(attrs.text ?? '')
      const repeats = Math.max(1, Math.min(12, Number(attrs.repeats) || 3))
      return (
        <Box
          sx={{
            my: 0.5,
            py: 1,
            px: 1,
            letterSpacing: '0.6em',
            fontSize: '1.4em',
            color: attrs.guide === 'dotted' ? 'text.disabled' : 'text.primary',
            borderBottom: attrs.baseline === false ? 'none' : '1px dotted',
            borderColor: 'divider',
            whiteSpace: 'pre-wrap',
          }}
        >
          {Array.from({ length: repeats }, () => text).join('\u2003')}
        </Box>
      )
    }
    case 'iaDrawFrame': {
      const attrs = (node.attrs ?? {}) as {
        height_mm?: number
        label?: string
        background?: string
      }
      const height = Math.max(15, Math.min(250, Number(attrs.height_mm) || 45))
      const background = attrs.background ?? 'blank'
      return (
        <Box sx={{ my: 0.5 }}>
          {attrs.label ? (
            <Box component="span" sx={{ fontSize: '0.85em', color: 'text.secondary', mr: 1 }}>
              {attrs.label}
            </Box>
          ) : null}
          <Box
            sx={{
              minHeight: `${height}mm`,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 0.5,
              ...(background === 'grid'
                ? {
                    backgroundImage:
                      'linear-gradient(to right, rgba(15,23,42,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.12) 1px, transparent 1px)',
                    backgroundSize: '5mm 5mm',
                  }
                : {}),
              ...(background === 'dots'
                ? { backgroundImage: 'radial-gradient(rgba(15,23,42,0.18) 1px, transparent 1px)', backgroundSize: '4mm 4mm' }
                : {}),
            }}
          />
        </Box>
      )
    }
    case 'iaStimulus': {
      const attrs = (node.attrs ?? {}) as {
        title?: string
        artifact_id?: string | null
        bordered?: boolean
        columns?: number
      }
      const columns = Number(attrs.columns) === 2 ? 2 : 1
      return (
        <Box
          sx={{
            my: 0.75,
            p: 1.25,
            border: attrs.bordered === false ? 'none' : '1px solid',
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'action.hover',
          }}
        >
          {attrs.title ? (
            <Box sx={{ fontWeight: 700, fontSize: '0.9em', mb: 0.5 }}>{attrs.title}</Box>
          ) : null}
          {attrs.artifact_id ? (
            <ArtifactImage artifactId={attrs.artifact_id} alt={attrs.title ?? 'Stimulus'} maxHeightMm={70} />
          ) : null}
          <Box sx={{ columnCount: columns, columnGap: '6mm' }}>{children}</Box>
        </Box>
      )
    }
    case 'iaMarks': {
      const marks = (node.attrs as { marks?: string | number } | undefined)?.marks ?? ''
      return <span> ({String(marks)})</span>
    }
    case 'iaPageBreak':
      return (
        <Box
          sx={{
            my: 1,
            py: 0.25,
            borderTop: '1px dashed',
            borderColor: 'divider',
            color: 'text.secondary',
            fontSize: '0.75em',
            textAlign: 'center',
          }}
        >
          Page break
        </Box>
      )
    case 'iaBlank': {
      const attrs = (node.attrs ?? {}) as {
        style?: string
        width_mm?: number
        hint?: string
      }
      const width = Math.max(5, Math.min(120, Number(attrs.width_mm) || 30))
      const boxed = attrs.style === 'box'
      return (
        <Box
          component="span"
          data-ia-node="iaBlank"
          title={attrs.hint || undefined}
          sx={{
            display: 'inline-block',
            minWidth: `${width}mm`,
            height: boxed ? '1.15em' : undefined,
            borderBottom: boxed ? undefined : `1.5px ${attrs.style === 'line' ? 'solid' : 'dotted'}`,
            border: boxed ? '1.5px solid' : undefined,
            borderColor: 'text.secondary',
            mx: 0.5,
            verticalAlign: 'baseline',
          }}
        >
          {attrs.hint ? <Box component="span" sx={{ fontSize: '0.7em', color: 'text.disabled' }}>{attrs.hint}</Box> : null}
        </Box>
      )
    }
    case 'iaMatching':
      return <MatchingBlock attrs={(node.attrs ?? {}) as Record<string, unknown>} />
    case 'iaOrdering':
      return <OrderingBlock attrs={(node.attrs ?? {}) as Record<string, unknown>} />
    case 'iaPictureGrid':
      return <PictureGridBlock attrs={(node.attrs ?? {}) as Record<string, unknown>} />
    case 'iaLabelDiagram':
      return <LabelDiagramBlock attrs={(node.attrs ?? {}) as Record<string, unknown>} />
    default:
      // An unknown node is shown, never silently dropped. That is how a paper
      // authored by a newer client stays honest instead of losing content.
      return (
        <Box
          component="span"
          data-unknown-node={node.type}
          sx={{
            display: 'inline-block',
            px: 0.5,
            border: '1px dashed',
            borderColor: 'warning.main',
            borderRadius: 0.5,
            color: 'warning.dark',
            fontSize: '0.8em',
          }}
        >
          [Unsupported content: {node.type}]
          {children}
        </Box>
      )
  }
}

export default function DocRenderer({ doc }: { doc: JSONContent | null | undefined }) {
  if (!doc || !doc.type) return null
  return <RenderNode node={doc} />
}