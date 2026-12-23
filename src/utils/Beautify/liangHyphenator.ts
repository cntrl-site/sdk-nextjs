import type { Hyphenate } from './paragraphLayout';

export function createLiangHyphenator(patterns: string, exceptions: string): Hyphenate {
  const table = new Map<string, number[]>();
  let longest = 0;
  for (const pattern of patterns.split(/\s+/)) {
    if (!pattern) continue;
    const letters = pattern.replace(/\d/g, '');
    const levels = Array.from({ length: letters.length + 1 }, () => 0);
    let gap = 0;
    for (const ch of pattern) {
      if (ch >= '0' && ch <= '9') levels[gap] = Number(ch);
      else gap++;
    }
    table.set(letters, levels);
    longest = Math.max(longest, letters.length);
  }

  const known = new Map<string, number[]>();
  for (const word of exceptions.split(/\s+/)) {
    if (word) known.set(word.replace(/-/g, '').toLowerCase(), breakPoints(word));
  }

  return (word: string) => {
    const lower = word.toLowerCase();
    const exception = known.get(lower);
    if (exception) return exception;
    const text = `.${lower}.`;
    const levels = Array.from({ length: text.length + 1 }, () => 0);
    for (let start = 0; start < text.length; start++) {
      const last = Math.min(text.length, start + longest);
      for (let end = start + 1; end <= last; end++) {
        const found = table.get(text.slice(start, end));
        if (!found) continue;
        found.forEach((level, k) => {
          if (level > levels[start + k]) levels[start + k] = level;
        });
      }
    }
    const points: number[] = [];
    for (let m = 1; m < lower.length; m++) {
      if (levels[m + 1] % 2 === 1) points.push(m);
    }
    return points;
  };
}

function breakPoints(hyphenated: string): number[] {
  const points: number[] = [];
  let index = 0;
  for (const ch of hyphenated) {
    if (ch === '-') points.push(index);
    else index++;
  }
  return points;
}
