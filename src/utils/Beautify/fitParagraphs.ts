import { Hyphenate, layoutParagraph, ParagraphLayout, RunStyle, StyledRun } from './paragraphLayout';

export interface FitSegment {
  start: number;
  end: number;
  letterSpacing?: number;
  wordSpacing?: number;
  hyphen?: true;
  wrap?: true;
}

export type TextFit = Record<number, FitSegment[]>;

export interface FitOptions {
  english: boolean;
  justify: boolean;
  hyphenate?: Hyphenate;
}

export const FIT_BLOCK_ATTRIBUTE = 'data-rt-block';
export const FIT_LINE_ATTRIBUTE = 'data-rt-line';
export const FIT_READY_ATTRIBUTE = 'data-rt-fitted';
export const FIT_HYPHEN_CLASS = 'rt-hyphen';
export const FIT_WRAP_CLASS = 'rt-wrap';

const FIT_MARGIN = 0.5;
const MIN_FIT_WIDTH = 0.01;

export function fitParagraphs(container: HTMLElement, options: FitOptions): TextFit {
  const fit: TextFit = {};
  const styles = new Map<string, RunStyle>();
  for (const paragraph of Array.from(container.querySelectorAll<HTMLElement>(`[${FIT_BLOCK_ATTRIBUTE}]`))) {
    const paragraphStyle = getComputedStyle(paragraph);
    if (paragraphStyle.display === 'none') continue;
    const width = contentWidth(paragraphStyle);
    const { text, runs } = readRuns(paragraph, styles);
    const layout = layoutParagraph(text.replace(/\n$/, ''), runs, { ...options, width: Math.max(width - FIT_MARGIN, MIN_FIT_WIDTH) });
    if (layout.lines.length === 0) continue;
    fit[Number(paragraph.getAttribute(FIT_BLOCK_ATTRIBUTE))] = toSegments(text, runs, layout);
  }
  return fit;
}

function contentWidth(style: CSSStyleDeclaration): number {
  const width = Number.parseFloat(style.width);
  if (style.boxSizing !== 'border-box') return width;
  const sides = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] as const;
  return sides.reduce((rest, side) => rest - (Number.parseFloat(style[side]) || 0), width);
}

function readRuns(paragraph: HTMLElement, styles: Map<string, RunStyle>): { text: string; runs: StyledRun[] } {
  const runs: StyledRun[] = [];
  let text = '';
  const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue ?? '';
    if (!value) continue;
    let element = node.parentElement ?? paragraph;
    while (element !== paragraph && element.hasAttribute(FIT_LINE_ATTRIBUTE)) element = element.parentElement ?? paragraph;
    const style = runStyleOf(element, styles);
    const last = runs[runs.length - 1];
    if (last?.style === style) last.end += value.length;
    else runs.push({ start: text.length, end: text.length + value.length, style });
    text += value;
  }
  return { text, runs };
}

function runStyleOf(element: HTMLElement, styles: Map<string, RunStyle>): RunStyle {
  const style = getComputedStyle(element);
  const runStyle: RunStyle = {
    font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
    caps: style.fontVariantCaps,
    transform: style.textTransform,
    fontSize: Number.parseFloat(style.fontSize) || 16,
    letterSpacing: Number.parseFloat(style.letterSpacing) || 0,
    wordSpacing: Number.parseFloat(style.wordSpacing) || 0
  };
  const key = JSON.stringify(runStyle);
  const known = styles.get(key);
  if (known) return known;
  styles.set(key, runStyle);
  return runStyle;
}

function toSegments(text: string, runs: StyledRun[], layout: ParagraphLayout): FitSegment[] {
  const segments: FitSegment[] = [];
  const symbols = (offset: number) => Array.from(text.slice(0, offset)).length;
  for (const line of layout.lines) {
    if (line.end <= line.start) continue;
    for (const run of runs) {
      const start = Math.max(run.start, line.start);
      const end = Math.min(run.end, line.end);
      if (start >= end) continue;
      segments.push({
        start: symbols(start),
        end: symbols(end),
        ...(line.letter ? { letterSpacing: run.style.letterSpacing + line.letter } : {}),
        ...(line.word ? { wordSpacing: run.style.wordSpacing + line.word } : {}),
        ...(line.hyphen && end === line.end ? { hyphen: true as const } : {}),
        ...(line.wrapAfter === end - 1 ? { wrap: true as const } : {})
      });
    }
    if (line.wrapAfter === line.end) {
      segments.push({ start: symbols(line.end), end: symbols(line.end + 1), wrap: true });
    }
  }
  return segments;
}
