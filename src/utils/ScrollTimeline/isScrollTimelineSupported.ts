import { animateOnPageScroll, getScrollTimelineConstructor } from './animateOnPageScroll';

let supported: boolean | undefined;

export function isScrollTimelineSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (supported !== undefined) return supported;
  supported = false;
  try {
    if (!getScrollTimelineConstructor() || typeof Element.prototype.animate !== 'function') {
      return supported;
    }
    const probe = animateOnPageScroll(document.createElement('div'), [{ opacity: 0 }, { opacity: 1 }], '1px', '2px');
    if (!probe) return supported;
    const rangeStart = (probe as unknown as { rangeStart?: { offset?: unknown } | string }).rangeStart;
    const offset = typeof rangeStart === 'object' && rangeStart !== null ? rangeStart.offset : rangeStart;
    supported = String(offset) === '1px';
    probe.cancel();
  } catch {
    supported = false;
  }
  return supported;
}
