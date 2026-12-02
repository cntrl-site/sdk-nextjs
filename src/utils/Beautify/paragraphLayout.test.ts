import { layoutParagraph, Measure, RunStyle, StyledRun } from './paragraphLayout';

const style: RunStyle = { font: 'mono', caps: 'normal', transform: 'none', fontSize: 10, letterSpacing: 0, wordSpacing: 0 };
const mono: Measure = text => text.length;
const runs = (text: string): StyledRun[] => [{ start: 0, end: text.length, style }];
function lines(text: string, width: number, extra: { justify?: boolean; hyphenate?: (word: string) => number[] } = {}) {
  return layoutParagraph(text, runs(text), { width, english: true, justify: false, ...extra }, mono).lines;
}

describe('layoutParagraph', () => {
  it('gives lines as paragraph offsets, leaving out the space they break at', () => {
    expect(lines('aaaa bbbb cccc dddd', 9).map(({ start, end }) => [start, end])).toEqual([[0, 9], [10, 19]]);
  });

  it('ends a line inside a word with a hyphen', () => {
    const result = lines('aaaa contemporary', 9, { hyphenate: word => (word === 'contemporary' ? [3, 6] : []) });
    expect(result.map(({ start, end, hyphen }) => [start, end, hyphen])).toEqual([[0, 8, true], [8, 17, false]]);
  });

  it('does not break inside a non-breaking group', () => {
    expect(lines('aaaa bbbb a cccc', 11).map(({ start, end }) => [start, end])).toEqual([[0, 9], [10, 16]]);
  });

  it('stretches justified lines but the last one', () => {
    const [first, last] = lines('aaa bbbb cccc dddd', 9, { justify: true });
    expect(first.letter * 8 + first.word * 1).toBeCloseTo(1, 5);
    expect(last).toMatchObject({ letter: 0, word: 0 });
  });

  it('squeezes a line that takes the next word within 2%', () => {
    const text = `${'a'.repeat(24)} ${'b'.repeat(25)} ccccc ddddd`;
    const [first] = lines(text, 49.5);
    expect(first.end).toBe(50);
    expect(first.letter * 50 + first.word).toBeCloseTo(-0.5, 5);
  });

  it('lays out nothing for an empty paragraph or one without a width', () => {
    expect(lines('   ', 100)).toEqual([]);
    expect(lines('text', 0)).toEqual([]);
  });
});
