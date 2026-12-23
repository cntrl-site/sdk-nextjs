import { createLiangHyphenator } from './liangHyphenator';
import { exceptions, patterns } from './enUsHyphenationPatterns';

const hyphenate = createLiangHyphenator(patterns, exceptions);
const show = (word: string) => hyphenate(word).reduceRight((s, i) => `${s.slice(0, i)}-${s.slice(i)}`, word);

describe('createLiangHyphenator', () => {
  it('hyphenates English words with the TeX patterns', () => {
    expect(['typography', 'hyphenation', 'extraordinary', 'relatives', 'Internationalization'].map(show))
      .toEqual(['ty-pog-ra-phy', 'hy-phen-ation', 'ex-tra-or-di-nary', 'rel-a-tives', 'In-ter-na-tion-al-iza-tion']);
  });

  it('takes exceptions as they are written, whatever the case', () => {
    expect(['present', 'project', 'table', 'Table', 'associate', 'recognizance'].map(show))
      .toEqual(['present', 'project', 'ta-ble', 'Ta-ble', 'as-so-ciate', 're-cog-ni-zance']);
  });

  it('applies a pattern with word edges and inner digits', () => {
    const tiny = createLiangHyphenator('.ab1 b2c 1cd', '');
    expect(tiny('abcd')).toEqual([]);
    expect(tiny('abxcd')).toEqual([2, 3]);
  });
});
