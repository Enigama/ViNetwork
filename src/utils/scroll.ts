export interface ScrollMetrics {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
}

// How close to the true bottom still counts as "at the bottom", in pixels.
// Mirrors a tail -f feel: close enough that minor layout jitter shouldn't
// disengage auto-follow.
export const SCROLL_BOTTOM_TOLERANCE_PX = 30;

export function isScrollAtBottom(
  { scrollTop, clientHeight, scrollHeight }: ScrollMetrics,
  tolerancePx: number = SCROLL_BOTTOM_TOLERANCE_PX
): boolean {
  return scrollTop + clientHeight >= scrollHeight - tolerancePx;
}
