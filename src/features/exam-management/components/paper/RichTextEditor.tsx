/**
 * Rich academic content editor for one question (or passage).
 *
 * TipTap with KaTeX math, tables, images (through the existing artifact API),
 * lists, super/subscript and alignment. The toolbar is intentionally compact:
 * the question card is the primary surface, not the editor chrome.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material'
import { EditorContent, useEditor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Minus,
  Redo2,
  Scissors,
  Sigma,
  Subscript,
  Superscript,
  Table2,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { apiErrorMessage } from '../../types'
import { createBlankNode } from '../../design/contentNodes'
import { buildDocExtensions } from './docExtensions'
import { uploadPaperImage } from './paperUpload'

interface RichTextEditorProps {
  value: JSONContent
  onChange: (doc: JSONContent) => void
  placeholder?: string
  minHeight?: number
  editable?: boolean
}

function ToolButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip title={label}>
      <span>
        <IconButton
          size="small"
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          onClick={onClick}
          sx={{
            borderRadius: 1.5,
            minWidth: 30,
            height: 30,
            color: active ? 'primary.main' : 'text.secondary',
            bgcolor: active ? (t) => alpha(t.palette.primary.main, 0.12) : 'transparent',
            '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, active ? 0.16 : 0.06) },
          }}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  )
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = 'Type the question…',
  minHeight = 96,
  editable = true,
}: RichTextEditorProps) {
  const extensions = useMemo(() => buildDocExtensions(placeholder), [placeholder])
  const lastEmitted = useRef('')
  const [mathOpen, setMathOpen] = useState(false)
  const [mathBlock, setMathBlock] = useState(false)
  const [latex, setLatex] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const editor = useEditor({
    extensions,
    content: value,
    editable,
    editorProps: {
      attributes: {
        class: 'ia-question-prose',
        'aria-label': placeholder,
      },
    },
    onUpdate: ({ editor: instance }) => {
      const doc = instance.getJSON()
      lastEmitted.current = JSON.stringify(doc)
      onChange(doc)
    },
  })

  // Adopt external content (a reset, or the saved document after a reload)
  // without fighting the user's cursor on every keystroke.
  useEffect(() => {
    if (!editor) return
    const incoming = JSON.stringify(value ?? {})
    const current = JSON.stringify(editor.getJSON())
    if (incoming !== current && incoming !== lastEmitted.current) {
      editor.commands.setContent(value, { emitUpdate: false })
    }
  }, [editor, value])

  useEffect(() => {
    editor?.setEditable(editable)
  }, [editor, editable])

  const mathPreview = useMemo(() => {
    if (!latex.trim()) return ''
    try {
      return katex.renderToString(latex, {
        throwOnError: false,
        displayMode: mathBlock,
        strict: 'ignore',
      })
    } catch {
      return ''
    }
  }, [latex, mathBlock])

  const insertMath = () => {
    if (!editor || !latex.trim()) return
    if (mathBlock) editor.chain().focus().insertBlockMath({ latex }).run()
    else editor.chain().focus().insertInlineMath({ latex }).run()
    setMathOpen(false)
    setLatex('')
  }

  const uploadImage = async (file: File) => {
    if (!editor) return
    setUploading(true)
    setUploadError(null)
    try {
      const uploaded = await uploadPaperImage(file)
      // Store the durable artifact id. The signed URL is editor-only and is
      // stripped before saving, so a paper never depends on an expiring link.
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'iaImage',
          attrs: { artifact_id: uploaded.artifactId, src: uploaded.url, alt: uploaded.alt },
        })
        .run()
    } catch (error) {
      setUploadError(
        apiErrorMessage(
          error,
          'The image could not be inserted. Object storage may not be configured in this environment.',
        ),
      )
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  if (!editor) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress size={22} />
      </Box>
    )
  }

  return (
    <Box>
      <Box
        sx={{
          border: editable ? '1px solid' : 'none',
          borderColor: 'divider',
          borderRadius: 2,
          overflow: 'hidden',
          bgcolor: 'background.paper',
          transition: 'border-color 0.15s ease',
          '&:focus-within': { borderColor: editable ? 'primary.main' : 'divider' },
        }}
      >
        {editable && (
          <>
            <Stack
              direction="row"
              spacing={0.5}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
              sx={{
                px: 0.75,
                py: 0.5,
                borderBottom: '1px solid',
                borderColor: 'divider',
                bgcolor: (t) => alpha(t.palette.text.primary, 0.02),
              }}
            >
              <Stack direction="row" spacing={0.25} alignItems="center">
                <ToolButton label="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
                  <Bold size={16} />
                </ToolButton>
                <ToolButton label="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
                  <Italic size={16} />
                </ToolButton>
                <ToolButton label="Underline" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
                  <UnderlineIcon size={16} />
                </ToolButton>
                <ToolButton label="Superscript" active={editor.isActive('superscript')} onClick={() => editor.chain().focus().toggleSuperscript().run()}>
                  <Superscript size={16} />
                </ToolButton>
                <ToolButton label="Subscript" active={editor.isActive('subscript')} onClick={() => editor.chain().focus().toggleSubscript().run()}>
                  <Subscript size={16} />
                </ToolButton>
              </Stack>
              <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
              <Stack direction="row" spacing={0.25} alignItems="center">
                <ToolButton label="Bulleted list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
                  <List size={16} />
                </ToolButton>
                <ToolButton label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
                  <ListOrdered size={16} />
                </ToolButton>
              </Stack>
              <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
              <Stack direction="row" spacing={0.25} alignItems="center">
                <ToolButton label="Align left" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()}>
                  <AlignLeft size={16} />
                </ToolButton>
                <ToolButton label="Align centre" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()}>
                  <AlignCenter size={16} />
                </ToolButton>
                <ToolButton label="Align right" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()}>
                  <AlignRight size={16} />
                </ToolButton>
              </Stack>
              <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
              <Stack direction="row" spacing={0.25} alignItems="center">
                <ToolButton label="Insert table" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
                  <Table2 size={16} />
                </ToolButton>
                <ToolButton
                  label="Insert blank"
                  onClick={() => {
                    const blank = createBlankNode()
                    const inserted = editor.chain().focus().insertContent(blank).run()
                    if (!inserted) {
                      editor
                        .chain()
                        .focus()
                        .insertContent({ type: 'paragraph', content: [blank] })
                        .run()
                    }
                  }}
                >
                  <Minus size={16} />
                </ToolButton>
                <ToolButton
                  label="Insert page break"
                  onClick={() =>
                    editor.chain().focus().insertContent({ type: 'iaPageBreak', attrs: {} }).run()
                  }
                >
                  <Scissors size={16} />
                </ToolButton>
                <ToolButton
                  label="Insert equation"
                  onClick={() => {
                    setMathBlock(false)
                    setMathOpen(true)
                  }}
                >
                  <Sigma size={16} />
                </ToolButton>
                <ToolButton label="Upload image" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {uploading ? <CircularProgress size={14} /> : <ImagePlus size={16} />}
                </ToolButton>
              </Stack>
              <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
              <Stack direction="row" spacing={0.25} alignItems="center">
                <ToolButton label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
                  <Undo2 size={16} />
                </ToolButton>
                <ToolButton label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
                  <Redo2 size={16} />
                </ToolButton>
              </Stack>
            </Stack>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              aria-label="Question image"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void uploadImage(file)
              }}
            />
          </>
        )}

        <Box
          onClick={() => editor.chain().focus().run()}
          sx={{
            px: editable ? 1.5 : 0,
            py: editable ? 1.25 : 0,
            minHeight,
            cursor: editable ? 'text' : 'default',
            '& .ProseMirror': { outline: 'none', minHeight },
            '& .ProseMirror p': { my: 0.5 },
            '& .ProseMirror ul, & .ProseMirror ol': { my: 0.5, pl: 2.5 },
            '& .ProseMirror table': { borderCollapse: 'collapse', my: 1, width: '100%' },
            '& .ProseMirror td, & .ProseMirror th': {
              border: '1px solid',
              borderColor: 'divider',
              p: 0.5,
              minWidth: 40,
            },
            '& .ProseMirror th': { bgcolor: 'action.hover', fontWeight: 700 },
            '& .ProseMirror img': { maxWidth: '100%', height: 'auto' },
            '& .ProseMirror .ia-blank': {
              display: 'inline-block',
              minWidth: '24mm',
              borderBottom: '1.5px dotted',
              borderColor: 'text.secondary',
              lineHeight: 1,
            },
            '& .ProseMirror .ia-blank-box': {
              border: '1.5px solid',
              borderColor: 'text.secondary',
              px: 0.5,
            },
            '& .ProseMirror .ia-block-chip': {
              my: 0.75,
              px: 1,
              py: 0.75,
              borderRadius: 1,
              border: '1px dashed',
              borderColor: 'divider',
              bgcolor: 'action.hover',
              fontSize: '0.82em',
              color: 'text.secondary',
            },
            '& .ProseMirror .ia-stimulus': {
              my: 1,
              p: 1.25,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              bgcolor: 'action.hover',
            },
            '& .ProseMirror .ia-stimulus-title': {
              fontWeight: 700,
              fontSize: '0.9em',
              mb: 0.5,
            },
            '& .ProseMirror .ia-trace-row': {
              letterSpacing: '0.6em',
              fontSize: '1.4em',
              borderBottom: '1px dotted',
              borderColor: 'divider',
              py: 0.75,
              my: 0.5,
            },
            '& .ProseMirror .ia-draw-frame': {
              my: 0.5,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 0.5,
            },
            '& .ProseMirror .ia-answer-box': {
              my: 0.5,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 0.5,
            },
            '& .ProseMirror .ia-answer-lines-body': {
              backgroundImage:
                'repeating-linear-gradient(to bottom, transparent, transparent 7mm, rgba(15,23,42,0.35) 7mm, rgba(15,23,42,0.35) 7.2mm)',
            },
            '& .ProseMirror .ia-answer-label': {
              fontSize: '0.85em',
              color: 'text.secondary',
              marginRight: 8,
            },
            '& .ProseMirror p.is-editor-empty:first-of-type::before': {
              content: 'attr(data-placeholder)',
              color: 'text.disabled',
              float: 'left',
              height: 0,
              pointerEvents: 'none',
            },
            '& .tiptap-mathematics-render': {
              cursor: 'pointer',
              '&--inline': { display: 'inline-block' },
            },
          }}
        >
          <EditorContent editor={editor} />
        </Box>
      </Box>

      {uploadError && (
        <Alert severity="warning" sx={{ mt: 1 }} onClose={() => setUploadError(null)}>
          {uploadError}
        </Alert>
      )}

      <Dialog open={mathOpen} onClose={() => setMathOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Insert equation</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Write LaTeX, for example <code>\\frac&#123;a&#125;&#123;b&#125;</code> or{' '}
            <code>x^2 + y^2 = r^2</code>.
          </Typography>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="LaTeX"
            value={latex}
            onChange={(event) => setLatex(event.target.value)}
            sx={{ fontFamily: 'monospace' }}
          />
          <Box
            sx={{
              mt: 1.5,
              p: 1.5,
              minHeight: 56,
              border: '1px dashed',
              borderColor: 'divider',
              borderRadius: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflowX: 'auto',
            }}
            dangerouslySetInnerHTML={{ __html: mathPreview || '<span style="opacity:.45">Preview appears here</span>' }}
          />
          <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
            <Button
              size="small"
              variant={mathBlock ? 'outlined' : 'contained'}
              onClick={() => setMathBlock(false)}
              sx={{ textTransform: 'none' }}
            >
              Inline
            </Button>
            <Button
              size="small"
              variant={mathBlock ? 'contained' : 'outlined'}
              onClick={() => setMathBlock(true)}
              sx={{ textTransform: 'none' }}
            >
              Display
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMathOpen(false)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={insertMath} disabled={!latex.trim()} sx={{ textTransform: 'none' }}>
            Insert
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
