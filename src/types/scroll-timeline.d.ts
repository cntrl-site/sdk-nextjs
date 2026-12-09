interface ScrollTimelineOptions {
  source?: Element | null;
  axis?: 'block' | 'inline' | 'x' | 'y';
}

declare class ScrollTimeline extends AnimationTimeline {
  constructor(options?: ScrollTimelineOptions);
}

interface KeyframeAnimationOptions {
  rangeStart?: string;
  rangeEnd?: string;
}
