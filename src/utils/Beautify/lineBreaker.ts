export type BreakKind = 'space' | 'hard' | 'soft' | 'end';

export interface Piece {
  width: number;
  chars: number;
  spaces: number;
}

export interface Break {
  lineEnd: number;
  nextStart: number;
  kind: BreakKind;
  hyphenWidth: number;
}

export interface Line {
  start: number;
  brk: Break;
  width: number;
  chars: number;
  spaces: number;
}

export interface BreakerOptions {
  width: number;
  threshold: number;
  calibratedThreshold: number;
  bigGap: number;
  maxConsecutiveHyphens: number;
  hyphenMinGain: number;
}

export const defaultBreakerOptions: Omit<BreakerOptions, 'width'> = {
  threshold: 0.02,
  calibratedThreshold: 0.03,
  bigGap: 0.12,
  maxConsecutiveHyphens: 2,
  hyphenMinGain: 0.01
};

const LINE_COST = 10000;
const LONE_WORD_COST = LINE_COST * 2;

export function breakLines(pieces: Piece[], breaks: Break[], options: BreakerOptions): Line[] {
  return new LineBreaker(pieces, breaks, options).run();
}

class LineBreaker {
  private readonly widths: number[] = [0];
  private readonly chars: number[] = [0];
  private readonly spaces: number[] = [0];

  constructor(
    private readonly pieces: Piece[],
    private readonly breaks: Break[],
    private readonly options: BreakerOptions
  ) {
    for (const piece of pieces) {
      this.widths.push(this.widths[this.widths.length - 1] + piece.width);
      this.chars.push(this.chars[this.chars.length - 1] + piece.chars);
      this.spaces.push(this.spaces[this.spaces.length - 1] + piece.spaces);
    }
  }

  run(): Line[] {
    if (this.pieces.length === 0) return [];
    let lines = this.calibrated();
    const { width, bigGap } = this.options;
    const hasBigGap = lines.slice(0, -1).some(line => width - line.width > bigGap * width);
    if (hasBigGap) {
      const bottomUp = this.bottomUp();
      if (bottomUp && this.cost(bottomUp) < this.cost(lines)) lines = bottomUp;
    }
    return lines;
  }

  private calibrated(): Line[] {
    const thresholds = new Map<number, number>();
    let lines = this.topDown(thresholds);
    for (let i = 0; i < lines.length; i++) {
      const shorter = this.findUnevenPair(lines, thresholds);
      if (shorter === undefined) break;
      thresholds.set(shorter, this.options.calibratedThreshold);
      lines = this.topDown(thresholds);
    }
    return this.withoutLoneWords(lines, thresholds);
  }

  private withoutLoneWords(initial: Line[], initialThresholds: Map<number, number>): Line[] {
    const { threshold, calibratedThreshold } = this.options;
    let lines = initial;
    let thresholds = initialThresholds;
    let limits = new Map<number, number>();
    for (let k = 1; k < lines.length; k++) {
      if (!this.isLoneWord(lines[k].start, lines[k].brk)) continue;
      const attempts: Array<[Map<number, number>, Map<number, number>]> = [];
      for (const index of [k - 1, k]) {
        if (index === lines.length - 1 || (thresholds.get(index) ?? threshold) >= calibratedThreshold) continue;
        attempts.push([new Map(thresholds).set(index, calibratedThreshold), limits]);
      }
      const space = this.lastSpaceBefore(lines[k].start);
      if (space > lines[k - 1].start) attempts.push([thresholds, new Map(limits).set(k - 1, space)]);
      for (const [nextThresholds, nextLimits] of attempts) {
        const candidate = this.topDown(nextThresholds, nextLimits);
        if (this.cost(candidate) < this.cost(lines)) {
          lines = candidate;
          thresholds = nextThresholds;
          limits = nextLimits;
          break;
        }
      }
    }
    return lines;
  }

  private topDown(thresholds: Map<number, number>, limits = new Map<number, number>()): Line[] {
    const lines: Line[] = [];
    let start = 0;
    let hyphens = 0;
    while (start < this.pieces.length) {
      const threshold = thresholds.get(lines.length) ?? this.options.threshold;
      const brk = this.fitLine(start, threshold, hyphens, limits.get(lines.length));
      lines.push(this.makeLine(start, brk));
      hyphens = brk.kind === 'soft' ? hyphens + 1 : 0;
      if (brk.nextStart <= start) break;
      start = brk.nextStart;
    }
    return lines;
  }

  private fitLine(start: number, threshold: number, hyphensBefore: number, maxNextStart = Infinity): Break {
    const { width, maxConsecutiveHyphens, hyphenMinGain } = this.options;
    const max = width * (1 + threshold);
    let first: Break | undefined;
    let best: Break | undefined;
    let bestWhole: Break | undefined;
    let bestAnyHyphen: Break | undefined;
    for (const brk of this.breaksFrom(start)) {
      first ??= brk;
      if (brk.nextStart > maxNextStart) break;
      const w = this.lineWidth(start, brk);
      if (w - brk.hyphenWidth > max) break;
      if (w > max) continue;
      bestAnyHyphen = brk;
      if (brk.kind === 'soft' && hyphensBefore >= maxConsecutiveHyphens) continue;
      best = brk;
      if (brk.kind !== 'soft') bestWhole = brk;
    }
    if (!best) return bestAnyHyphen ?? first!;
    if (
      best.kind === 'soft'
      && bestWhole
      && this.lineWidth(start, bestWhole) >= width * (1 - hyphenMinGain)
    ) {
      return bestWhole;
    }
    return best;
  }

  private findUnevenPair(lines: Line[], thresholds: Map<number, number>): number | undefined {
    const { width, threshold, calibratedThreshold } = this.options;
    const gap = (line: Line) => Math.max(0, width - line.width);
    for (let i = 0; i + 2 < lines.length; i++) {
      const a = gap(lines[i]);
      const b = gap(lines[i + 1]);
      const bigger = Math.max(a, b);
      if (bigger <= 0 || Math.abs(a - b) <= bigger / 4) continue;
      const shorter = a > b ? i : i + 1;
      if ((thresholds.get(shorter) ?? threshold) < calibratedThreshold) return shorter;
    }
    return undefined;
  }

  private bottomUp(): Line[] | undefined {
    const { width, calibratedThreshold } = this.options;
    const max = width * (1 + calibratedThreshold);
    const end = this.pieces.length;
    const starts = Array.from(new Set([0, ...this.breaks.map(b => b.nextStart)]))
      .filter(s => s < end)
      .sort((a, b) => b - a);
    const best = new Map<number, { cost: number; brk?: Break }>([[end, { cost: 0 }]]);
    for (const start of starts) {
      let bestCost = Infinity;
      let bestBrk: Break | undefined;
      const earliestEnd = this.earliestEnd(start);
      for (const brk of this.breaksFrom(start)) {
        const w = this.lineWidth(start, brk);
        const rest = best.get(brk.nextStart);
        const overflows = w - brk.hyphenWidth > max;
        if (overflows && bestBrk) break;
        if (!rest || brk.lineEnd < earliestEnd) continue;
        const cost = (overflows || w > max ? LINE_COST * 10 : this.lineCost(start, w, brk)) + rest.cost;
        if (cost < bestCost) {
          bestCost = cost;
          bestBrk = brk;
        }
        if (overflows) break;
      }
      if (bestBrk) best.set(start, { cost: bestCost, brk: bestBrk });
    }
    const lines: Line[] = [];
    let start = 0;
    while (start < end) {
      const brk = best.get(start)?.brk;
      if (!brk) return undefined;
      lines.push(this.makeLine(start, brk));
      start = brk.nextStart;
    }
    return lines;
  }

  private earliestEnd(start: number): number {
    const { width } = this.options;
    const wholeFits: number[] = [];
    for (const brk of this.breaksFrom(start)) {
      const w = this.lineWidth(start, brk);
      if (w - brk.hyphenWidth > width) break;
      if (brk.kind !== 'soft' && w <= width) wholeFits.push(brk.lineEnd);
    }
    return wholeFits.length >= 2 ? wholeFits[wholeFits.length - 2] : 0;
  }

  private cost(lines: Line[]): number {
    return lines.reduce((sum, line) => sum + this.lineCost(line.start, line.width, line.brk), 0);
  }

  private lineCost(start: number, w: number, brk: Break): number {
    const fill = w / this.options.width;
    const base = LINE_COST + (this.isLoneWord(start, brk) ? LONE_WORD_COST : 0);
    if (brk.kind === 'end') return base + (fill > 1 ? ((fill - 1) * 100) ** 2 * 2 : 0);
    const shape = fill <= 1 ? ((1 - fill) * 100) ** 2 : ((fill - 1) * 100) ** 2 * 2;
    return base + shape + (brk.kind === 'soft' ? 25 : 0);
  }

  private isLoneWord(start: number, brk: Break): boolean {
    if (start === 0 && brk.kind === 'end') return false;
    return this.spaces[brk.lineEnd] - this.spaces[start] === 0;
  }

  private lastSpaceBefore(index: number): number {
    let i = index - 1;
    while (i >= 0 && this.pieces[i].spaces === 0) i--;
    return i;
  }

  private makeLine(start: number, brk: Break): Line {
    return {
      start,
      brk,
      width: this.lineWidth(start, brk),
      chars: this.chars[brk.lineEnd] - this.chars[start] + (brk.kind === 'soft' ? 1 : 0),
      spaces: this.spaces[brk.lineEnd] - this.spaces[start]
    };
  }

  private lineWidth(start: number, brk: Break): number {
    return this.widths[brk.lineEnd] - this.widths[start] + brk.hyphenWidth;
  }

  private *breaksFrom(start: number): Generator<Break> {
    let lo = 0;
    let hi = this.breaks.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.breaks[mid].lineEnd <= start) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; i < this.breaks.length; i++) yield this.breaks[i];
  }
}
