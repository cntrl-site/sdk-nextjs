import { TextModel } from './TextModel';
import { glueEnglish } from './englishRules';
import { Break, breakLines, defaultBreakerOptions, Piece } from './lineBreaker';
import { distributeSpacing } from './distributeSpacing';

export type Hyphenate = (word: string) => number[];

export interface RunStyle {
  font: string;
  caps: string;
  transform: string;
  fontSize: number;
  letterSpacing: number;
  wordSpacing: number;
}

export interface StyledRun {
  start: number;
  end: number;
  style: RunStyle;
}

export interface LayoutLine {
  start: number;
  end: number;
  letter: number;
  word: number;
  hyphen: boolean;
  // offset of a character the line ends after but the browser would not wrap at on its own
  wrapAfter?: number;
}

export interface ParagraphLayout {
  lines: LayoutLine[];
  groups: Array<[number, number]>;
}

export interface LayoutOptions {
  width: number;
  english: boolean;
  justify: boolean;
  hyphenate?: Hyphenate;
}

export type Measure = (text: string, style: RunStyle, prevChar?: string) => number;

const SPACE = /[ \xA0]/;
const NBSP = '\u00A0';
const HARD_BREAK_AFTER = /[—–-]/;
const MIN_HYPHENATED_WORD = 6;
const EMPTY: ParagraphLayout = { lines: [], groups: [] };

export function layoutParagraph(
  text: string,
  runs: StyledRun[],
  options: LayoutOptions,
  measure: Measure = measureText
): ParagraphLayout {
  if (!text.trim() || text.includes('\n') || runs.length === 0 || !(options.width > 0)) return EMPTY;
  const model = TextModel.fromText(text);
  if (options.english) {
    glueEnglish(model);
  } else {
    for (const match of text.matchAll(/\u00A0/g)) model.glue.add(match.index!);
  }
  const styleAt = runStyleLookup(runs);
  const { pieces, ranges, breaks } = buildPieces(text, model.glue, styleAt, options, measure);
  const lines = breakLines(pieces, breaks, { ...defaultBreakerOptions, width: options.width });

  return {
    groups: findGroups(text, model.glue),
    lines: lines.map((line, index) => {
      const start = ranges[line.start].start;
      const end = line.brk.lineEnd < ranges.length ? ranges[line.brk.lineEnd].start : text.length;
      const isLast = index === lines.length - 1;
      const target = line.width > options.width || (options.justify && !isLast) ? options.width : line.width;
      const style = styleAt(start);
      const { brk } = line;
      const wrapAfter = brk.kind === 'space' && text[end] === NBSP
        ? end
        : brk.emergency && brk.kind === 'hard' ? end - 1 : undefined;
      const spacing = distributeSpacing({
        width: line.width,
        target,
        chars: line.chars,
        spaces: line.spaces,
        fontSize: style.fontSize,
        spaceWidth: measure(' ', style)
      });
      return { start, end, ...spacing, hyphen: brk.kind === 'soft', ...(wrapAfter !== undefined ? { wrapAfter } : {}) };
    })
  };
}

function buildPieces(
  text: string,
  glue: Set<number>,
  styleAt: (offset: number) => RunStyle,
  options: LayoutOptions,
  measure: Measure
) {
  const n = text.length;
  const cut = Array.from({ length: n + 1 }, () => false);
  const kind: Array<'hard' | 'soft' | undefined> = Array.from({ length: n + 1 });
  const emergency = new Set<number>();
  for (let i = 0; i < n; i++) {
    if (SPACE.test(text[i])) {
      cut[i] = true;
      cut[i + 1] = true;
    }
    if (i > 0 && styleAt(i) !== styleAt(i - 1)) cut[i] = true;
    if (
      HARD_BREAK_AFTER.test(text[i])
      && i > 0 && i + 1 < n
      && !SPACE.test(text[i - 1]) && !SPACE.test(text[i + 1])
      && (text[i] === '—' || (/\p{L}/u.test(text[i - 1]) && /\p{L}/u.test(text[i + 1])))
    ) {
      cut[i + 1] = true;
      kind[i + 1] = 'hard';
    }
  }
  for (const index of hyphenationPoints(text, options)) {
    if (kind[index]) continue;
    cut[index] = true;
    kind[index] = 'soft';
  }
  for (const token of text.matchAll(/[^ \xA0]+/g)) {
    const from = token.index!;
    const to = from + token[0].length;
    if (spanWidth(text, from, to, styleAt, measure) <= options.width) continue;
    // a word wider than the line may be cut anywhere, hyphenated between letters
    for (let i = from + 1; i < to; i++) {
      if (kind[i] || /[\p{M}\uDC00-\uDFFF]/u.test(text[i])) continue;
      cut[i] = true;
      kind[i] = /\p{L}/u.test(text[i - 1]) && /\p{L}/u.test(text[i]) ? 'soft' : 'hard';
      emergency.add(i);
    }
  }

  const pieces: Piece[] = [];
  const ranges: Array<{ start: number }> = [];
  const breaks: Break[] = [];
  let start = 0;
  for (let i = 1; i <= n; i++) {
    if ((!cut[i] && i < n) || i === start) continue;
    const pieceText = text.slice(start, i);
    const style = styleAt(start);
    const isSpace = pieceText.length === 1 && SPACE.test(pieceText);
    const index = pieces.length;
    pieces.push({
      width: measure(pieceText, style, start > 0 ? text[start - 1] : ' '),
      chars: pieceText.length,
      spaces: isSpace ? 1 : 0
    });
    ranges.push({ start });
    if (isSpace) {
      breaks.push({ lineEnd: index, nextStart: index + 1, kind: 'space', hyphenWidth: 0, ...(glue.has(start) ? { emergency: true } : {}) });
    }
    const after = i < n ? kind[i] : undefined;
    if (after) {
      breaks.push({
        lineEnd: index + 1,
        nextStart: index + 1,
        kind: after,
        hyphenWidth: after === 'soft' ? measure('-', style) : 0,
        ...(emergency.has(i) ? { emergency: true as const } : {})
      });
    }
    start = i;
  }
  breaks.push({ lineEnd: pieces.length, nextStart: pieces.length, kind: 'end', hyphenWidth: 0 });
  return { pieces, ranges, breaks };
}

function hyphenationPoints(text: string, { hyphenate, english }: LayoutOptions): number[] {
  if (!hyphenate || !english) return [];
  const points: number[] = [];
  for (const token of text.matchAll(/[^ \xA0]+/g)) {
    if (/[@/\\\d]|www\./.test(token[0])) continue;
    for (const word of token[0].matchAll(/\p{L}+/gu)) {
      const value = word[0];
      const start = token.index! + word.index!;
      if (value.length < MIN_HYPHENATED_WORD) continue;
      if (/['’]/.test(text[start - 1] ?? '') || /['’]/.test(text[start + value.length] ?? '')) continue;
      if (value === value.toUpperCase()) continue;
      for (const point of hyphenate(value)) {
        if (point >= 2 && value.length - point >= 3) points.push(start + point);
      }
    }
  }
  return points;
}

function findGroups(text: string, glue: Set<number>): Array<[number, number]> {
  const groups: Array<[number, number]> = [];
  for (const index of [...glue].sort((a, b) => a - b)) {
    let from = index;
    while (from > 0 && !SPACE.test(text[from - 1])) from--;
    let to = index + 1;
    while (to < text.length && !SPACE.test(text[to])) to++;
    const last = groups[groups.length - 1];
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else groups.push([from, to]);
  }
  return groups;
}

function spanWidth(text: string, from: number, to: number, styleAt: (offset: number) => RunStyle, measure: Measure): number {
  let width = 0;
  let start = from;
  for (let i = from + 1; i <= to; i++) {
    if (i < to && styleAt(i) === styleAt(start)) continue;
    width += measure(text.slice(start, i), styleAt(start), start > 0 ? text[start - 1] : ' ');
    start = i;
  }
  return width;
}

function runStyleLookup(runs: StyledRun[]): (offset: number) => RunStyle {
  let current = 0;
  return (offset) => {
    if (offset < runs[current].start) current = 0;
    while (current < runs.length - 1 && offset >= runs[current].end) current++;
    return runs[current].style;
  };
}

let context: (CanvasRenderingContext2D & { fontVariantCaps?: string }) | null | undefined;
const widthCache = new Map<string, number>();

export function clearMeasureCache() {
  widthCache.clear();
}

export function measureText(text: string, style: RunStyle, prevChar = ' '): number {
  const shown = applyTransform(text, style.transform, prevChar);
  const key = `${style.font}|${style.caps}|${shown}`;
  let width = widthCache.get(key);
  if (width === undefined) {
    context ??= document.createElement('canvas').getContext('2d');
    if (context) {
      context.font = style.font;
      context.fontKerning = 'normal';
      context.fontVariantCaps = style.caps === 'small-caps' || style.caps === 'all-small-caps' ? style.caps : 'normal';
      width = context.measureText(shown).width;
    } else {
      width = shown.length * style.fontSize * 0.5;
    }
    if (widthCache.size > 20000) widthCache.clear();
    widthCache.set(key, width);
  }
  const spaces = text.split('').filter(ch => SPACE.test(ch)).length;
  return width + style.letterSpacing * text.length + style.wordSpacing * spaces;
}

function applyTransform(text: string, transform: string, prevChar: string): string {
  switch (transform) {
    case 'uppercase': return text.toUpperCase();
    case 'lowercase': return text.toLowerCase();
    case 'capitalize': return `${prevChar}${text}`.replace(/(^|\s)(\p{L})/gu, (_, s: string, l: string) => s + l.toUpperCase()).slice(1);
    default: return text;
  }
}
