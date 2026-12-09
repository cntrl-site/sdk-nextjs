let supported: boolean | undefined;

export function isScrollTimelineSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (supported !== undefined) return supported;
  supported = false;
  try {
    if (typeof (window as { ScrollTimeline?: unknown }).ScrollTimeline !== 'function' || typeof Element.prototype.animate !== 'function') {
      return supported;
    }
    const probe = document.createElement('div').animate([{ opacity: 0 }, { opacity: 1 }], {
      timeline: new ScrollTimeline({ source: document.documentElement, axis: 'block' }),
      rangeStart: '1px',
      rangeEnd: '2px'
    });
    const rangeStart = (probe as unknown as { rangeStart?: { offset?: unknown } | string }).rangeStart;
    const offset = typeof rangeStart === 'object' && rangeStart !== null ? rangeStart.offset : rangeStart;
    supported = String(offset) === '1px';
    probe.cancel();
  } catch {
    supported = false;
  }
  return supported;
}
