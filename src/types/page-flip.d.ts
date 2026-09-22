declare module 'page-flip' {
  export interface PageFlipSettings {
    width?: number
    height?: number
    size?: 'fixed' | 'stretch'
    minWidth?: number
    maxWidth?: number
    minHeight?: number
    maxHeight?: number
    drawShadow?: boolean
    flippingTime?: number
    usePortrait?: boolean
    startZIndex?: number
    autoSize?: boolean
    maxShadowOpacity?: number
    showCover?: boolean
    mobileScrollSupport?: boolean
    swipeDistance?: number
    clickEventForward?: boolean
    useMouseEvents?: boolean
    showPageCorners?: boolean
    disableFlipByClick?: boolean
    startPage?: number
  }

  export interface PageFlipInitEvent {
    page: number
    mode: 'portrait' | 'landscape'
  }

  export interface PageFlipEvent {
    data: number | PageFlipInitEvent | string
    object: unknown
  }

  export class PageFlip {
    constructor(element: HTMLElement, settings?: PageFlipSettings)
    loadFromHTML(items: NodeListOf<Element> | HTMLElement[]): void
    loadFromImages(images: string[]): void
    updateFromHTML(items: NodeListOf<Element> | HTMLElement[]): void
    updateFromImages(images: string[]): void
    destroy(): void
    update(): void
    clear(): void
    flipNext(corner?: 'top' | 'bottom'): void
    flipPrev(corner?: 'top' | 'bottom'): void
    flip(pageIndex: number, corner?: 'top' | 'bottom'): void
    turnToPage(pageIndex: number): void
    turnToNextPage(): void
    turnToPrevPage(): void
    getPageCount(): number
    getCurrentPageIndex(): number
    getState(): string
    getOrientation(): 'portrait' | 'landscape'
    on(event: 'flip', callback: (e: PageFlipEvent) => void): this
    on(event: 'changeState', callback: (e: PageFlipEvent) => void): this
    on(event: 'changeOrientation', callback: (e: PageFlipEvent) => void): this
    on(event: 'init', callback: (e: PageFlipEvent) => void): this
    on(event: string, callback: (e: PageFlipEvent) => void): this
    off(event: string): void
    trigger(event: string, object?: unknown, data?: unknown): void
  }
}