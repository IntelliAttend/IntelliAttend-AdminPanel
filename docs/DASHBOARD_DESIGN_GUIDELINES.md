# Dashboard Design Guidelines

## Your Creative Freedom

Each role dashboard can have its own visual personality. Here's what you CAN customize:

### Layout Patterns (Pick One per Role)

```
STUDENT (Person 1): Card Grid Layout
┌──────────┬──────────┬──────────┐
│ Attendance│ Schedule │ Notices  │
│  Stats    │  Today   │  Alert   │
├──────────┼──────────┼──────────┤
│ Subjects │ Resources│ Progress │
│  List    │  Cards   │  Chart   │
└──────────┴──────────┴──────────┘
→ Clean, minimal, student-friendly
→ Use motion.div for entrance animations
→ Focus on "what do I need to know right now"

FACULTY (Person 2): Action-Oriented Layout
┌─────────────────────────────┐
│  Today's Classes  │ Quick Actions │
├───────────────────┼───────────────┤
│  Attendance Table │ Session Control│
├───────────────────┴───────────────┤
│  Reports / Analytics Section      │
└───────────────────────────────────┘
→ Data-dense, professional
→ Focus on "what do I need to do today"
→ Tables with inline actions

HOD+PRINCIPAL (Person 3): Overview Layout
┌──────────┬──────────┬──────────┐
│ Dept 1   │ Dept 2   │ Dept 3   │
│ Stats    │ Stats    │ Stats    │
├──────────┴──────────┴──────────┤
│  Comparative Charts / Trends    │
├─────────────────────────────────┤
│  Department Cards / Grid        │
└─────────────────────────────────┘
→ Executive summary feel
→ Charts and comparisons
→ Focus on "what's happening across campus"
```

### Color Accents per Role

Each role can emphasize different colors from the theme:

| Role | Primary Accent | Secondary | Use For |
|------|---------------|-----------|---------|
| Student | Teal `#0d9488` | Green `#10b981` | Attendance, progress |
| Faculty | Indigo `#4f46e5` | Blue `#3b82f6` | Sessions, reports |
| HOD | Amber `#f59e0b` | Orange `#f97316` | Department stats |
| Principal | Purple `#8b5cf6` | Pink `#ec4899` | College-wide metrics |

### Animation Patterns

```
Student:  framer-motion entrance (opacity + y slide)
Faculty:  Minimal or none (data-heavy, fast loading)
HOD:      Subtle card hover effects
Principal: Chart entrance animations
```

---

## What MUST Stay Consistent

### 1. Card Style (Every Card Must Use This)

```tsx
// CORRECT — consistent card style
<Card sx={{
  p: 3,
  borderRadius: 2.5,
  boxShadow: 'none',
  border: '1px solid',
  borderColor: border,  // isDark ? alpha('#fff', 0.08) : '#e2e8f0'
}}>
  {/* content */}
</Card>

// WRONG — inconsistent
<Card sx={{ p: 3, boxShadow: 3 }}>  {/* NO shadow 3 */}
<Card sx={{ p: 3, borderRadius: 2 }}>  {/* NO borderRadius 2 */}
<Card sx={{ p: 3, border: '2px solid' }}>  {/* NO 2px border */}
```

### 2. Typography Scale

```tsx
// Page title
<Typography variant="h4" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>

// Section title
<Typography variant="h6" sx={{ fontWeight: 700 }}>

// Subtitle / description
<Typography variant="body2" color="text.secondary">

// Stat number
<Typography variant="h4" sx={{ fontWeight: 700, color: brandTeal }}>

// Label
<Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
```

### 3. Loading States

```tsx
// CORRECT — centered spinner
{isLoading ? (
  <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
    <CircularProgress size={28} />
  </Box>
) : (
  // content
)}

// WRONG — text loading
{isLoading ? <Typography>Loading...</Typography> : ...}
```

### 4. Empty States

```tsx
// CORRECT — icon + text
<Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, py: 6 }}>
  <CalendarClock size={36} style={{ opacity: 0.3 }} />
  <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
    No data available.
  </Typography>
</Box>
```

### 5. Dark Mode Support (Every Page Must Have This)

```tsx
const theme = useTheme()
const isDark = theme.palette.mode === 'dark'
const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
const headerBg = isDark ? '#1a1a1a' : '#f8fafc'

// Use border, headerBg in sx props
<Card sx={{ bgcolor: isDark ? '#121212' : '#ffffff' }}>
```

### 6. Spacing

```tsx
// Page gap between sections
<Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>

// Card padding
<Card sx={{ p: 3 }}>

// Between header and content
<Box sx={{ mb: 3 }}>

// Between filter and table
<Box sx={{ mb: 2.5 }}>
```

---

## Import Pattern

Every page should start like this:

```tsx
import React from 'react'
import {
  Box, Typography, Card, useTheme, alpha,
  CircularProgress, Chip, Grid
} from '@mui/material'
import { tokens } from '@shared/theme/tokens'

const MyDashboard: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = tokens.getBorder(isDark, alpha)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Your creative layout here */}
    </Box>
  )
}

export default MyDashboard
```

---

## Quick Checklist Before PR

- [ ] Every Card uses `borderRadius: 2.5`, `boxShadow: 'none'`, `border: '1px solid'`
- [ ] Dark mode works (useTheme + alpha for borders)
- [ ] Loading state uses CircularProgress, not text
- [ ] Empty state has icon + text
- [ ] Typography follows the scale (h4 for titles, h6 for sections, body2 for descriptions)
- [ ] No hardcoded colors — use theme palette or brand tokens
- [ ] Page has `gap: 3` between sections
- [ ] No `any` types (use interfaces from types.ts)
