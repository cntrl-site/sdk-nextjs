import { Break, breakLines, defaultBreakerOptions, Line, Piece } from './lineBreaker';
import { distributeSpacing } from './distributeSpacing';

function build(text: string) {
  const pieces: Piece[] = [];
  const labels: string[] = [];
  const breaks: Break[] = [];
  const tokens = text.split(/([ _])/);
  for (const token of tokens) {
    if (token === '') continue;
    if (token === ' ' || token === '_') {
      if (token === ' ') breaks.push({ lineEnd: pieces.length, nextStart: pieces.length + 1, kind: 'space', hyphenWidth: 0 });
      pieces.push({ width: 1, chars: 1, spaces: 1 });
      labels.push(' ');
      continue;
    }
    const parts = token.split('|');
    parts.forEach((part, i) => {
      pieces.push({ width: part.length, chars: part.length, spaces: 0 });
      labels.push(part);
      if (i < parts.length - 1) breaks.push({ lineEnd: pieces.length, nextStart: pieces.length, kind: 'soft', hyphenWidth: 1 });
    });
  }
  breaks.push({ lineEnd: pieces.length, nextStart: pieces.length, kind: 'end', hyphenWidth: 0 });
  return { pieces, breaks, labels };
}

function render(lines: Line[], labels: string[]): string[] {
  return lines.map(line => labels.slice(line.start, line.brk.lineEnd).join('') + (line.brk.kind === 'soft' ? '-' : ''));
}

function layout(text: string, width: number) {
  const { pieces, breaks, labels } = build(text);
  const lines = breakLines(pieces, breaks, { ...defaultBreakerOptions, width });
  return { lines, text: render(lines, labels) };
}

describe('breakLines', () => {
  it('fills lines with whole words when they fit', () => {
    expect(layout('aaaa bbbb cccc dddd', 9).text).toEqual(['aaaa bbbb', 'cccc dddd']);
  });

  it('pulls the next word up when it needs at most 2% of squeezing', () => {
    const { text, lines } = layout(`${'a'.repeat(24)} ${'b'.repeat(25)} cc dd`, 49.5);
    expect(text[0]).toBe(`${'a'.repeat(24)} ${'b'.repeat(25)}`);
    expect(lines[0].width).toBe(50);
  });

  it('hyphenates the next word when the whole word does not fit', () => {
    expect(layout('aaaa bbbb ccc|dddd|eeee', 15).text).toEqual(['aaaa bbbb ccc-', 'ddddeeee']);
  });

  it('never breaks inside a glued group', () => {
    expect(layout('aaaa bbbb cc_dd ee', 12).text).toEqual(['aaaa bbbb', 'cc dd ee']);
  });

  it('keeps at most two hyphenated lines in a row', () => {
    const pieces: Piece[] = [
      { width: 4, chars: 4, spaces: 0 },
      { width: 4, chars: 4, spaces: 0 },
      { width: 2, chars: 2, spaces: 0 },
      { width: 1, chars: 1, spaces: 1 },
      { width: 1, chars: 1, spaces: 0 },
      { width: 4, chars: 4, spaces: 0 }
    ];
    const breaks: Break[] = [
      { lineEnd: 1, nextStart: 1, kind: 'soft', hyphenWidth: 1 },
      { lineEnd: 2, nextStart: 2, kind: 'soft', hyphenWidth: 1 },
      { lineEnd: 3, nextStart: 4, kind: 'space', hyphenWidth: 0 },
      { lineEnd: 5, nextStart: 5, kind: 'soft', hyphenWidth: 1 },
      { lineEnd: 6, nextStart: 6, kind: 'end', hyphenWidth: 0 }
    ];
    const lines = breakLines(pieces, breaks, { ...defaultBreakerOptions, width: 5, bigGap: 1 });
    expect(lines.map(line => line.brk.kind)).toEqual(['soft', 'soft', 'space', 'end']);
  });

  it('recalculates bottom-up when a long group leaves a hole', () => {
    const { text, lines } = layout('aaaa bbbb cccc dddd eeee ffff_ggggg_hhhhh ii', 20);
    expect(text).toHaveLength(3);
    expect(text[2]).toBe('ffff ggggg hhhhh ii');
    const holes = lines.slice(0, -1).map(line => 20 - line.width);
    expect(Math.max(...holes)).toBeLessThan(16);
  });

  it('never leaves a hole the next two words fit in when recalculating bottom-up', () => {
    expect(layout('aaa b cc d e ffffff gg', 10).text[0]).not.toBe('aaa b');
  });

  it('lets an uneven shorter line squeeze up to 3%', () => {
    const words = `${'a'.repeat(31)} ${'b'.repeat(9)} ${'c'.repeat(29)} ${'d'.repeat(5)} ${'e'.repeat(5)}`;
    const { text } = layout(words, 40);
    expect(text[0]).toBe(`${'a'.repeat(31)} ${'b'.repeat(9)}`);
  });

  it('pulls a lone last word up when the line above takes it within 3%', () => {
    expect(layout(`${'a'.repeat(19)} ${'b'.repeat(19)} e`, 40).text).toEqual([`${'a'.repeat(19)} ${'b'.repeat(19)} e`]);
  });

  it('pushes a word down to a lone word that cannot be pulled up', () => {
    expect(layout('aaaa bbbb cccc dddd eeee', 19).text).toEqual(['aaaa bbbb cccc', 'dddd eeee']);
  });

  it('never leaves a hyphenated tail and one word on the last line', () => {
    expect(layout('aaaa bbbb ccc|dddd eeee', 14).text).toEqual(['aaaa bbbb', 'cccdddd eeee']);
  });

  it('never leaves only a hyphenated tail on the last line', () => {
    expect(layout('aaaa bbbb cccc ddd|eeee', 15).text).toEqual(['aaaa bbbb', 'cccc dddeeee']);
  });

  it('keeps at least two words on the last line of a longer paragraph', () => {
    const { text } = layout('aaaa bbbb cccc dddd eeee ffff gggg hhhh iiii', 14);
    expect(text[text.length - 1].split(' ').length).toBeGreaterThanOrEqual(2);
  });

  it('keeps a lone word when nothing around it can share its line', () => {
    expect(layout('aaaa bbbb ccc|dddd|eeee', 15).text).toEqual(['aaaa bbbb ccc-', 'ddddeeee']);
    expect(layout('aaaaaaaa', 5).text).toEqual(['aaaaaaaa']);
  });
});

describe('distributeSpacing', () => {
  it('splits a squeeze 40/60 between letters and words', () => {
    const spacing = distributeSpacing({ width: 510, target: 500, chars: 80, spaces: 12, fontSize: 20, spaceWidth: 5 });
    expect(spacing.letter * 80).toBeCloseTo(-4, 5);
    expect(spacing.word * 12).toBeCloseTo(-6, 5);
  });

  it('moves what one spacing cannot take to the other', () => {
    const spacing = distributeSpacing({ width: 520, target: 500, chars: 100, spaces: 10, fontSize: 1, spaceWidth: 5 });
    expect(spacing.letter).toBeCloseTo(-0.06, 5);
    expect(spacing.letter * 100 + spacing.word * 10).toBeCloseTo(-20, 5);
  });

  it('puts everything on letters when the line has no spaces', () => {
    const spacing = distributeSpacing({ width: 102, target: 100, chars: 20, spaces: 0, fontSize: 20, spaceWidth: 5 });
    expect(spacing.word).toBe(0);
    expect(102 + spacing.letter * 20).toBeCloseTo(100, 5);
  });

  it('leaves a line that already fits alone', () => {
    expect(distributeSpacing({ width: 100, target: 100, chars: 20, spaces: 3, fontSize: 20, spaceWidth: 5 }))
      .toEqual({ letter: 0, word: 0 });
  });
});
