import type { PageMetrics } from './types'

// ─── INSTITUTIONAL CONSTANTS ─────────────────────────────────────────────────
export const INSTITUTION_NAME = 'MALLA REDDY COLLEGE OF ENGINEERING AND TECHNOLOGY'
export const INSTITUTION_SUBTITLE = '(An UGC Autonomous Institution \u2014 Govt. of India)'
export const INSTITUTION_ACCREDITATION = 'Affiliated to JNTUH | Approved by AICTE, NBA Tier-1 & NAAC with A-Grade | ISO 9001:2015'
export const DEFAULT_DEPARTMENT = 'DEPARTMENT OF ARTIFICIAL INTELLIGENCE AND MACHINE LEARNING'
export const MAX_TABLES_PER_PAGE = 2 // hard cap — never more than two section tables per page

export const REPORT_TITLE_SUMMARY = 'DAILY ATTENDANCE / ABSENTEES REPORT'
export const REPORT_TITLE_DETAILED = 'STUDENT-WISE ATTENDANCE AUDIT DOSSIER'

// ─── PALETTE (Bank-Statement Polish) ──────────────────────────────────────────
export const BRAND_TEAL: [number, number, number] = [13, 148, 136]        // #0d9488 Primary Teal
export const BRAND_TEAL_DARK: [number, number, number] = [15, 118, 110]   // #0f766e
export const BRAND_NAVY: [number, number, number] = [15, 23, 42]          // #0f172a
export const TEXT_PRIMARY: [number, number, number] = [15, 23, 42]        // Slate 900
export const TEXT_SECONDARY: [number, number, number] = [71, 85, 105]     // Slate 600
export const TEXT_MUTED: [number, number, number] = [148, 163, 184]       // Slate 400
export const BORDER_COLOR: [number, number, number] = [203, 213, 225]     // Slate 300
export const BORDER_LIGHT: [number, number, number] = [226, 232, 240]     // Slate 200
export const BG_LIGHT: [number, number, number] = [248, 250, 252]         // Slate 50
export const BG_HEADER_TINT: [number, number, number] = [240, 253, 250]   // Teal 50
export const BG_ALT_ROW: [number, number, number] = [249, 250, 251]       // Gray 50
export const GREEN: [number, number, number] = [16, 185, 129]             // Emerald 500
export const AMBER: [number, number, number] = [245, 158, 11]             // Amber 500
export const RED: [number, number, number] = [239, 68, 68]                 // Red 500

// ─── PAGE DIMENSIONS (A4 Standard) ───────────────────────────────────────────
export const PAGE_W = 210
export const PAGE_H = 297
export const MARGIN = { top: 26, bottom: 24, left: 30, right: 30 }
export const CONTENT_W = PAGE_W - MARGIN.left - MARGIN.right

export const PAGE_METRICS: PageMetrics = {
  pageW: PAGE_W,
  pageH: PAGE_H,
  contentW: CONTENT_W,
  margin: MARGIN,
}

// ─── HEADER LAYOUT (Measured 3-Zone Grid) ────────────────────────────────────
// Both logos share this height; widths are computed from native aspect ratios.
export const LOGO_HEIGHT = 20.95   // mm — equal visual weight for both logos (+15px @96dpi over 17mm)
export const LOGO_GAP = 4           // mm — gap between each logo zone and center text
export const HEADER_LOGO_UP = 6.62  // mm — logos raised +25px @96dpi above the default anchor
export const HEADER_INNER_PAD = 14  // mm — full header content spans 14 .. pageWidth-14 (expanded band)

// Native aspect ratios (from actual asset dimensions)
export const CREST_ASPECT = 1.13    // 113×100 px
export const APPLOGO_ASPECT = 1.307 // 536×410 px

// Right block: logo + tagline stacked vertically
export const TAGLINE_TEXT = 'Smart Campus Platform'
export const TAGLINE_FONT_SIZE = 5.5
export const TAGLINE_GAP = 1.5 // mm between logo bottom and tagline text top

// Full header: band A (institution identity) baseline just below the teal bar
export const HEADER_TOP_Y = 29.05 // mm — first baseline; +21.55mm (~82px @96dpi) below the teal bar's base (9.7)
export const HEADER_BAND_GAP = 2 // mm — spacing between identity band and report identity band
export const HEADER_LOGO_RAISE = 3 // mm — logos sit beside dept/title rows (raised above band top)
export const HEADER_LOGO_RIGHT_SHIFT = -3.97 // mm — extra shift for the right logo block (+ = right, - = left)
export const HEADER_LOGO_LEFT_SHIFT = 6.6 // mm — extra rightward shift for the left crest (~25px)

// ─── WATERMARK & SECURITY ────────────────────────────────────────────────────
// Sparse, classic diagonal security text. No imagery — always reads as a
// watermark, never as a pasted picture.
export const WATERMARK_TEXT_OPACITY = 0.03
export const WATERMARK_TEXT_SIZE = 9.5 // pt — single sparse diagonal band
export const WATERMARK_DIAGONAL_SPACING = 42 // mm between diagonal text lines (measured along page normal)
export const WATERMARK_TEXT = 'OFFICIAL ATTENDANCE RECORD \u2022 INSTITUTIONAL USE ONLY'
export const WATERMARK_LOGO_OPACITY = 0.1 // right-side app logo, stamped faintly on every page
export const WATERMARK_LOGO_WIDTH = 150 // mm — watermark image width (height scales by native aspect)

export const SYSTEM_DISCLAIMER =
  'Official System-Generated Record issued via IntelliAttend Platform. Digitally authenticated; physical seal and signatures validate authorized academic archival.'
export const POWERED_BY_TEXT = 'Powered by IntelliAttend \u2022 Smart Attendance Platform'
export const APP_VERSION = 'v2.4.0'
