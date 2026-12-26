/** Selectable regions in the live preview and their control-panel section. */

export type DesignerSection = 'page' | 'header' | 'footer' | 'typography'

export type DesignerSelection =
  | 'page'
  | 'header'
  | 'header.left_logo'
  | 'header.left_text'
  | 'header.institution'
  | 'header.right_text'
  | 'header.right_logo'
  | 'header.roll_no'
  | 'footer'
  | 'footer.left_text'
  | 'footer.center_text'
  | 'footer.right_text'
  | 'footer.page_number'
  | 'body'

export function sectionForSelection(selection: DesignerSelection): DesignerSection {
  if (selection === 'page') return 'page'
  if (selection === 'footer' || selection.startsWith('footer.')) return 'footer'
  if (selection === 'body') return 'typography'
  return 'header'
}

export function defaultSelectionForSection(section: DesignerSection): DesignerSelection {
  if (section === 'page') return 'page'
  if (section === 'footer') return 'footer'
  if (section === 'typography') return 'body'
  return 'header'
}

export function selectionLabel(selection: DesignerSelection): string {
  switch (selection) {
    case 'page':
      return 'Page'
    case 'header':
      return 'Header'
    case 'header.left_logo':
      return 'College logo'
    case 'header.left_text':
      return 'Header left text'
    case 'header.institution':
      return 'Institution details'
    case 'header.right_text':
      return 'Header right text'
    case 'header.right_logo':
      return 'IntelliAttend logo'
    case 'header.roll_no':
      return 'Roll number grid'
    case 'footer':
      return 'Footer'
    case 'footer.left_text':
      return 'Footer left text'
    case 'footer.center_text':
      return 'Footer centre text'
    case 'footer.right_text':
      return 'Footer right text'
    case 'footer.page_number':
      return 'Page number'
    case 'body':
      return 'Question text'
  }
}
