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

  it('breaks a glued pair that does not fit on one line, wrapping after a non-breaking space', () => {
    const result = lines('aaaa\u00A0bbbb', 6);
    expect(result.map(({ start, end, wrapAfter }) => [start, end, wrapAfter])).toEqual([[0, 4, 4], [5, 9, undefined]]);
  });

  it('breaks an English glued pair at its plain space when it does not fit', () => {
    expect(lines('1000000 km', 8).map(({ start, end }) => [start, end])).toEqual([[0, 7], [8, 10]]);
  });

  it('cuts a word wider than the line with hyphens between letters', () => {
    const text = 'abcdefghij';
    const result = layoutParagraph(text, runs(text), { width: 4, english: false, justify: false }, mono).lines;
    expect(result.length).toBeGreaterThan(1);
    expect(result.map(({ start, end }) => text.slice(start, end)).join('')).toBe(text);
    for (const line of result) expect(line.end - line.start + (line.hyphen ? 1 : 0)).toBeLessThanOrEqual(4);
    expect(result.slice(0, -1).every(line => line.hyphen)).toBe(true);
  });

  it('cuts a long number without hyphens, wrapping after its last digit', () => {
    const text = '1234567890';
    const result = layoutParagraph(text, runs(text), { width: 4, english: false, justify: false }, mono).lines;
    for (const line of result) expect(line.end - line.start).toBeLessThanOrEqual(4);
    expect(result.some(line => line.hyphen)).toBe(false);
    expect(result.slice(0, -1).map(line => line.wrapAfter)).toEqual(result.slice(0, -1).map(line => line.end - 1));
  });

  it('cuts without hyphens when the box is narrower than a letter and a hyphen', () => {
    const text = 'abc def';
    const result = layoutParagraph(text, runs(text), { width: 1.5, english: false, justify: false }, mono).lines;
    expect(result.map(({ start, end, hyphen, wrapAfter }) => [text.slice(start, end), hyphen, wrapAfter])).toEqual([
      ['a', false, 0],
      ['b', false, 1],
      ['c', false, undefined],
      ['d', false, 4],
      ['e', false, 5],
      ['f', false, undefined]
    ]);
  });

  it('keeps no word, pair or last line whole when the box is narrower than a letter', () => {
    const text = 'run from the container\u2019s computed style of during render.';
    for (const english of [true, false]) {
      const result = layoutParagraph(text, runs(text), { width: 0.5, english, justify: false }, mono).lines;
      expect(result.every(({ start, end }) => end - start === 1)).toBe(true);
    }
  });

  it('puts a letter per line in a box of almost no width', () => {
    const text = 'aa bb';
    const result = layoutParagraph(text, runs(text), { width: 0.01, english: true, justify: false }, mono).lines;
    expect(result.map(({ start, end }) => text.slice(start, end))).toEqual(['a', 'a', 'b', 'b']);
  });

  it('keeps words whole and pairs glued while they fit', () => {
    const result = lines('aaaa bbbbbbb 10 km', 8);
    expect(result.map(({ start, end, hyphen }) => [start, end, hyphen])).toEqual([[0, 4, false], [5, 12, false], [13, 18, false]]);
  });

  it('lays out nothing for an empty paragraph or one without a width', () => {
    expect(lines('   ', 100)).toEqual([]);
    expect(lines('text', 0)).toEqual([]);
  });
});
