/**
 * Searchable, categorised question palette.
 *
 * A teacher picks a type; the registry factory inserts a normal question with
 * starter content. There is no modal wizard and no screen per type.
 */
import { useMemo, useState } from 'react'
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { Search, X } from 'lucide-react'
import {
  QUESTION_CATEGORY_LABELS,
  QUESTION_CATEGORY_ORDER,
  type EducationLevel,
  type QuestionCategory,
  type QuestionTypeCatalogueEntry,
} from '../../design/questionTypes.catalog'
import { QUESTION_TYPE_MAP } from '../../design/questionTypes'
import { searchQuestionTypes } from '../../design/questionKinds'

interface QuestionPaletteProps {
  open: boolean
  onClose: () => void
  onSelect: (type: QuestionTypeCatalogueEntry) => void
  defaultLevel?: EducationLevel | 'all'
  institutionId?: string | null
  hiddenTypes?: readonly string[]
}

const RECENT_LIMIT = 5

function recentKey(institutionId?: string | null): string {
  return `ia.exam.recentTypes.${institutionId ?? 'default'}`
}

function readRecent(institutionId?: string | null): string[] {
  try {
    const raw = localStorage.getItem(recentKey(institutionId))
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : []
  } catch {
    return []
  }
}

function writeRecent(institutionId: string | null | undefined, id: string): void {
  try {
    const next = [id, ...readRecent(institutionId).filter((value) => value !== id)].slice(0, RECENT_LIMIT)
    localStorage.setItem(recentKey(institutionId), JSON.stringify(next))
  } catch {
    // Storage is a convenience only; never block authoring on it.
  }
}

export default function QuestionPalette({
  open,
  onClose,
  onSelect,
  defaultLevel = 'all',
  institutionId = null,
  hiddenTypes = [],
}: QuestionPaletteProps) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<QuestionCategory | 'all'>('all')
  const [level, setLevel] = useState<EducationLevel | 'all'>(defaultLevel)
  const [recent] = useState<string[]>(() => readRecent(institutionId))

  const results = useMemo(
    () => searchQuestionTypes({ query, category, level, hidden: hiddenTypes }),
    [query, category, level, hiddenTypes],
  )

  const recentTypes = useMemo(() => {
    if (query.trim() || category !== 'all' || level !== 'all') return []
    return recent
      .map((id) => QUESTION_TYPE_MAP.get(id))
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .filter((entry) => !hiddenTypes.includes(entry.id))
      .slice(0, RECENT_LIMIT)
  }, [recent, query, category, level, hiddenTypes])

  const choose = (entry: QuestionTypeCatalogueEntry) => {
    writeRecent(institutionId, entry.id)
    onSelect(entry)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      // A fixed height keeps the palette the same size while the category tabs
      // swap their result sets; the cards scroll inside the body.
      PaperProps={{ sx: { height: 'min(620px, 85vh)' } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        Add a question
        <Box sx={{ flex: 1 }} />
        <IconButton size="small" aria-label="Close palette" onClick={onClose}>
          <X size={17} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <TextField
          autoFocus
          fullWidth
          size="small"
          placeholder="Search by name or keyword (mcq, picture, match, blank…)"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search size={16} />
              </InputAdornment>
            ),
          }}
        />

        <Tabs
          value={category}
          onChange={(_, value: QuestionCategory | 'all') => setCategory(value)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ mt: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Tab value="all" label="All" />
          {QUESTION_CATEGORY_ORDER.map((value) => (
            <Tab key={value} value={value} label={QUESTION_CATEGORY_LABELS[value]} />
          ))}
        </Tabs>

        {recentTypes.length > 0 ? (
          <Box sx={{ mt: 2 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
              Recent
            </Typography>
            <Box sx={{ mt: 0.75, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
              {recentTypes.map((entry) => (
                <PaletteCard key={`recent-${entry.id}`} entry={entry} onSelect={choose} />
              ))}
            </Box>
          </Box>
        ) : null}

        <Box sx={{ mt: 2, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
          {results.map((entry) => (
            <PaletteCard key={entry.id} entry={entry} onSelect={choose} />
          ))}
        </Box>

        {results.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No question types match this search and filter.
            </Typography>
            <Button
              size="small"
              sx={{ mt: 1, textTransform: 'none' }}
              onClick={() => {
                setQuery('')
                setCategory('all')
                setLevel('all')
              }}
            >
              Clear filters
            </Button>
          </Box>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  )
}

function PaletteCard({
  entry,
  onSelect,
}: {
  entry: QuestionTypeCatalogueEntry
  onSelect: (entry: QuestionTypeCatalogueEntry) => void
}) {
  return (
    <Box
      role="button"
      tabIndex={0}
      onClick={() => onSelect(entry)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(entry)
        }
      }}
      sx={{
        textAlign: 'left',
        p: 1.25,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        cursor: 'pointer',
        transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        '&:hover, &:focus-visible': {
          borderColor: 'primary.main',
          boxShadow: '0 1px 4px rgba(16,24,40,0.08)',
          outline: 'none',
        },
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        <Typography sx={{ fontWeight: 600, fontSize: '0.9rem' }}>{entry.label}</Typography>
        <Chip size="small" variant="outlined" label={`${entry.defaultMarks} ${entry.defaultMarks === 1 ? 'mark' : 'marks'}`} />
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
        {entry.description}
      </Typography>
    </Box>
  )
}