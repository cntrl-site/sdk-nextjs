import { TextModel } from './TextModel';
import { cleanupEnglish, glueEnglish } from './englishRules';

function clean(text: string): string {
  const model = TextModel.fromText(text);
  cleanupEnglish(model);
  return model.text;
}

function glued(text: string): string {
  const model = TextModel.fromText(text);
  cleanupEnglish(model);
  glueEnglish(model);
  return model.text.split('').map((ch, i) => (model.glue.has(i) ? '_' : ch)).join('');
}

describe('cleanupEnglish', () => {
  it('collapses spaces and trims the paragraph', () => {
    expect(clean('  Hello \t  world  ')).toBe('Hello world');
  });

  it('curls quotes and apostrophes', () => {
    expect(clean('"It\'s fine," she said. \'Really.\'')).toBe('“It’s fine,” she said. ‘Really.’');
    expect(clean('Back in the \'90s we\'d rock \'n\' roll.')).toBe('Back in the ’90s we’d rock ’n’ roll.');
  });

  it('turns hyphens into the right dashes and minus signs', () => {
    expect(clean('Wait -- what?')).toBe('Wait—what?');
    expect(clean('It was late - too late.')).toBe('It was late—too late.');
    expect(clean('Pages 10-20, years 1990-2000.')).toBe('Pages 10–20, years 1990–2000.');
    expect(clean('Call 555-1234.')).toBe('Call 555-1234.');
    expect(clean('It is -5 outside and 7 - 3 = 4.')).toBe('It is −5 outside and 7 − 3 = 4.');
    expect(clean('A well-known fact.')).toBe('A well-known fact.');
  });

  it('keeps spaced en dashes when asked', () => {
    const model = TextModel.fromText('It was late - too late.');
    cleanupEnglish(model, 'spaced-en');
    expect(model.text).toBe('It was late – too late.');
  });

  it('replaces dots, signs, primes and multiplication', () => {
    expect(clean('Well... (c) 2024 Acme(tm), +-5. He is 5\'10" tall. 1920x1080 or 3 x 4.'))
      .toBe('Well… © 2024 Acme™, ±5. He is 5′10″ tall. 1920×1080 or 3 × 4.');
  });

  it('fixes spacing around punctuation', () => {
    expect(clean('Hello , world ! ( yes ) 50 % off, $ 20.')).toBe('Hello, world! (yes) 50% off, $20.');
    expect(clean('one,two;three')).toBe('one, two; three');
  });

  it('leaves URLs and e-mails alone', () => {
    expect(clean('See https://example.com/a--b or mail me@x--y.com now')).toBe('See https://example.com/a--b or mail me@x--y.com now');
  });

  it('reports what it changed as edits of the original text', () => {
    const text = 'Say "hi"  -- ok ';
    const model = TextModel.fromText(text);
    cleanupEnglish(model);
    expect(model.text).toBe('Say “hi”—ok');
    expect(model.getEdits(text.length)).toEqual([
      { start: 4, end: 5, text: '“' },
      { start: 7, end: 13, text: '”—' },
      { start: 15, end: 16, text: '' }
    ]);
  });
});

describe('glueEnglish', () => {
  it('binds short words to the next word', () => {
    expect(glued('I saw a cat in the garden and it ran off quickly.'))
      .toBe('I_saw a_cat in_the_garden and_it_ran off quickly.');
  });

  it('does not bind across punctuation', () => {
    expect(glued('It is so, then we go home now.')).toBe('It_is_so, then we_go_home_now.');
  });

  it('binds names, numbers, units, labels and dates', () => {
    expect(glued('Dr. Watson met J. R. R. Tolkien on June 5, 2024 at 10 a.m. in Room 4 for exactly 250 km today.'))
      .toBe('Dr._Watson met J._R._R._Tolkien on_June_5, 2024 at_10_a.m. in_Room_4 for_exactly 250_km today.');
    expect(glued('Henry VIII paid 100 USD for page 12 of World War II history books.'))
      .toBe('Henry_VIII paid 100_USD for_page_12 of_World War_II history books.');
  });

  it('binds a short last word to the word before it', () => {
    expect(glued('Everything changed after that day.')).toBe('Everything changed after that_day.');
  });

  it('binds arithmetic and number ranges', () => {
    expect(glued('A banner of 3 x 4 m, and 7 - 3 = 4 on pp. 140-162 yesterday.'))
      .toBe('A_banner of_3_×_4_m, and_7_−_3_=_4 on_pp._140–162 yesterday.');
  });

  it('keeps an author non-breaking space', () => {
    expect(glued('Nine\u00A0hundred apples.')).toBe('Nine_hundred apples.');
  });
});
