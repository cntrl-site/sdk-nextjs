export interface TimelinePoint {
  position: number;
  value: number;
}

export interface TimelineFrames {
  values: { offset: number; value: number }[];
  rangeStart: number;
  rangeEnd: number;
}

export function getTimelineFrames(
  points: TimelinePoint[],
  sectionTop: number,
  articleWidth: number
): TimelineFrames | undefined {
  if (points.length === 0 || articleWidth <= 0) return;
  const sorted = points
    .map(({ position, value }) => ({ scroll: position * articleWidth + sectionTop, value }))
    .sort((a, b) => a.scroll - b.scroll);
  const firstVisible = sorted.findIndex(p => p.scroll > 0);
  if (firstVisible === -1) {
    const last = sorted[sorted.length - 1].value;
    return { values: [{ offset: 0, value: last }, { offset: 1, value: last }], rangeStart: 0, rangeEnd: 1 };
  }
  const visible = sorted.slice(firstVisible);
  if (firstVisible > 0) {
    const before = sorted[firstVisible - 1];
    const after = sorted[firstVisible];
    const t = (0 - before.scroll) / (after.scroll - before.scroll);
    visible.unshift({ scroll: 0, value: before.value + (after.value - before.value) * t });
  }
  if (visible.length === 1) {
    const { scroll, value } = visible[0];
    return { values: [{ offset: 0, value }, { offset: 1, value }], rangeStart: scroll, rangeEnd: scroll + 1 };
  }
  const rangeStart = visible[0].scroll;
  const rangeEnd = visible[visible.length - 1].scroll;
  const span = rangeEnd - rangeStart;
  return {
    values: visible.map(({ scroll, value }) => ({ offset: span === 0 ? 1 : (scroll - rangeStart) / span, value })),
    rangeStart,
    rangeEnd: span === 0 ? rangeStart + 1 : rangeEnd
  };
}
