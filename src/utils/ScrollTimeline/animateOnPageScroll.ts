type ScrollTimelineConstructor = new (options: {
  source?: Element | null;
  axis?: 'block' | 'inline' | 'x' | 'y';
}) => AnimationTimeline;

type ScrollAnimationOptions = KeyframeAnimationOptions & {
  timeline: AnimationTimeline;
  rangeStart: string;
  rangeEnd: string;
};

export function getScrollTimelineConstructor(): ScrollTimelineConstructor | undefined {
  if (typeof window === 'undefined') return undefined;
  const ctor = (window as unknown as { ScrollTimeline?: unknown }).ScrollTimeline;
  return typeof ctor === 'function' ? ctor as ScrollTimelineConstructor : undefined;
}

export function animateOnPageScroll(
  element: Element,
  keyframes: Keyframe[],
  rangeStart: string,
  rangeEnd: string
): Animation | undefined {
  const ScrollTimelineCtor = getScrollTimelineConstructor();
  if (!ScrollTimelineCtor) return undefined;
  const options: ScrollAnimationOptions = {
    timeline: new ScrollTimelineCtor({ source: document.documentElement, axis: 'block' }),
    fill: 'both',
    rangeStart,
    rangeEnd
  };
  return element.animate(keyframes, options);
}
