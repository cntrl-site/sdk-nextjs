import type { Hyphenate } from './paragraphLayout';
import { createLiangHyphenator } from './liangHyphenator';

let englishHyphenator: Promise<Hyphenate> | undefined;

export function loadEnglishHyphenator(): Promise<Hyphenate> {
  englishHyphenator ??= import('./enUsHyphenationPatterns').then(({ patterns, exceptions }) => {
    const hyphenate = createLiangHyphenator(patterns, exceptions);
    const cache = new Map<string, number[]>();
    return (word: string) => {
      let points = cache.get(word);
      if (!points) {
        points = hyphenate(word);
        cache.set(word, points);
      }
      return points;
    };
  }).catch((error) => {
    englishHyphenator = undefined;
    throw error;
  });
  return englishHyphenator;
}
