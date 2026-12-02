export interface Cell {
  ch: string;
  source?: number;
}

export interface TextEdit {
  start: number;
  end: number;
  text: string;
}

export class TextModel {
  readonly glue = new Set<number>();
  private protectedPatterns: RegExp[] = [];

  constructor(public cells: Cell[]) {}

  static fromText(text: string): TextModel {
    return new TextModel(text.split('').map((ch, source) => ({ ch, source })));
  }

  get text(): string {
    return this.cells.map(c => c.ch).join('');
  }

  protect(pattern: RegExp) {
    this.protectedPatterns.push(pattern);
  }

  replace(pattern: RegExp, replacer: string | ((match: RegExpMatchArray) => string)) {
    if (!pattern.global) throw new Error('TextModel.replace needs a global pattern');
    const text = this.text;
    const guarded = this.getProtectedRanges(text);
    const out: Cell[] = [];
    let last = 0;
    for (const match of text.matchAll(pattern)) {
      const start = match.index!;
      const end = start + match[0].length;
      if (guarded.some(([from, to]) => start < to && end > from)) continue;
      const next = typeof replacer === 'string' ? expandTemplate(replacer, match) : replacer(match);
      out.push(...this.cells.slice(last, start), ...this.splice(start, end, next));
      last = end;
    }
    if (last === 0 && out.length === 0) return;
    out.push(...this.cells.slice(last));
    this.cells = out;
  }

  getEdits(originalLength: number): TextEdit[] {
    const edits: TextEdit[] = [];
    let next = 0;
    let typed = '';
    for (const cell of this.cells) {
      if (cell.source === undefined) {
        typed += cell.ch;
        continue;
      }
      if (cell.source !== next || typed) edits.push({ start: next, end: cell.source, text: typed });
      typed = '';
      next = cell.source + 1;
    }
    if (next !== originalLength || typed) edits.push({ start: next, end: originalLength, text: typed });
    return edits;
  }

  private splice(start: number, end: number, next: string): Cell[] {
    const prev = this.cells.slice(start, end);
    if (prev.map(c => c.ch).join('') === next) return prev;
    let head = 0;
    while (head < prev.length && head < next.length && prev[head].ch === next[head]) head++;
    let tail = 0;
    while (
      tail < prev.length - head
      && tail < next.length - head
      && prev[prev.length - 1 - tail].ch === next[next.length - 1 - tail]
    ) {
      tail++;
    }
    const middle = next.slice(head, next.length - tail).split('').map(ch => ({ ch }));
    return [...prev.slice(0, head), ...middle, ...prev.slice(prev.length - tail)];
  }

  private getProtectedRanges(text: string): Array<[number, number]> {
    return this.protectedPatterns.flatMap(pattern => (
      Array.from(text.matchAll(pattern), (m): [number, number] => [m.index!, m.index! + m[0].length])
    ));
  }
}

function expandTemplate(template: string, match: RegExpMatchArray): string {
  return template.replace(/\$(\d)/g, (_, group: string) => match[Number(group)] ?? '');
}
