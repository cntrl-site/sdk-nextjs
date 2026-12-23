import { KeyframeType } from '@cntrl-site/sdk';
import { Animator } from '../Animator/Animator';
import { getTimelineFrames, TimelineFrames } from './getTimelineFrames';

function sampleFrames(frames: TimelineFrames, scroll: number): number {
  const { values, rangeStart, rangeEnd } = frames;
  const progress = (scroll - rangeStart) / (rangeEnd - rangeStart);
  if (progress <= values[0].offset) return values[0].value;
  const last = values[values.length - 1];
  if (progress >= last.offset) return last.value;
  const i = values.findIndex(v => v.offset >= progress);
  const a = values[i - 1];
  const b = values[i];
  return a.value + (b.value - a.value) * (progress - a.offset) / (b.offset - a.offset);
}

function animatorValue(points: { position: number; value: number }[], sectionTop: number, width: number, scroll: number) {
  const animator = new Animator(points.map(({ position, value }) => ({ position, type: KeyframeType.Opacity, value: { opacity: value } })));
  return animator.getOpacity({ opacity: 1 }, scroll / width - sectionTop / width).opacity;
}

describe('getTimelineFrames', () => {
  const cases: { name: string; points: { position: number; value: number }[]; sectionTop: number; width: number }[] = [
    { name: 'two points', points: [{ position: 0.2, value: 0 }, { position: 0.6, value: 1 }], sectionTop: 0, width: 390 },
    { name: 'unsorted, three points', points: [{ position: 1.4, value: 0.2 }, { position: 0.1, value: 1 }, { position: 0.7, value: 0 }], sectionTop: 812, width: 390 },
    { name: 'first point before page top', points: [{ position: -0.5, value: 0 }, { position: 0.5, value: 1 }], sectionTop: 0, width: 400 },
    { name: 'all points before page top', points: [{ position: -1, value: 0.3 }, { position: -0.2, value: 0.8 }], sectionTop: 0, width: 400 },
    { name: 'later section', points: [{ position: 0, value: 1 }, { position: 0.3, value: 0.5 }, { position: 0.9, value: 0 }], sectionTop: 2400, width: 1440 }
  ];

  for (const { name, points, sectionTop, width } of cases) {
    it(`matches the Animator at every scroll position: ${name}`, () => {
      const frames = getTimelineFrames(points, sectionTop, width)!;
      for (let scroll = 0; scroll <= sectionTop + 2 * width; scroll += 7) {
        expect(sampleFrames(frames, scroll)).toBeCloseTo(animatorValue(points, sectionTop, width, scroll), 6);
      }
    });
  }

  it('returns nothing before the article is measured', () => {
    expect(getTimelineFrames([{ position: 0, value: 0 }, { position: 1, value: 1 }], 0, 0)).toBeUndefined();
  });

  it('keeps offsets inside 0..1 and in order', () => {
    const frames = getTimelineFrames([{ position: 0.9, value: 0 }, { position: -0.1, value: 1 }, { position: 0.4, value: 0.5 }], 100, 500)!;
    const offsets = frames.values.map(v => v.offset);
    expect(offsets[0]).toBe(0);
    expect(offsets[offsets.length - 1]).toBe(1);
    expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
  });
});
