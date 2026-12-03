import { TextModel } from './TextModel';

export type DashStyle = 'closed-em' | 'spaced-en';

export function isEnglishText(text: string, lang: string | undefined): boolean {
  if (lang !== undefined) return lang === 'en';
  return !/[^\t\n\r\u0020-\u024F\u2000-\u206F]/.test(text);
}

const URL_PATTERN = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+\.[\w.]+/g;
const LETTER = '\\p{L}';

export function cleanupSpaces(model: TextModel) {
  model.replace(/[\t\u2000-\u200A\u202F\u205F\u3000]/g, ' ');
  model.replace(/ {2,}/g, ' ');
  model.replace(/^ +| +$/g, '');
}

export function cleanupEnglish(model: TextModel, dashStyle: DashStyle = 'closed-em') {
  model.protect(URL_PATTERN);
  cleanupSpaces(model);

  model.replace(/\.\s?\.\s?\./g, '…');

  model.replace(/(\d)'(\d{1,2})"/g, '$1′$2″');

  const sentenceDash = dashStyle === 'closed-em' ? '—' : ' – ';
  model.replace(/(?<=\S) ?-{2,3} ?(?=\S)/g, sentenceDash);
  model.replace(/(\S) [-–—] (?=(\S))/g, (m) => (
    /\d/.test(m[1]) && /\d/.test(m[2]) ? `${m[1]} − ` : `${m[1]}${sentenceDash}`
  ));
  if (dashStyle === 'closed-em') model.replace(/(?<=\S) —|(?<=\S)— (?=\S)/g, '—');
  model.replace(/(?<![\d–-])(\d{1,4})-(\d{1,4})(?![\d–-])/g, (m) => (
    m[1].length === 3 && m[2].length === 4 ? m[0] : `${m[1]}–${m[2]}`
  ));
  model.replace(/(?<=^|[\s(])-(?=\d)/g, '−');

  model.replace(/(?<=^|[\s([{—–‘'])"/g, '“');
  model.replace(/"/g, '”');
  model.replace(new RegExp(`(?<=[${LETTER}\\d])'(?=${LETTER})`, 'gu'), '’');
  model.replace(/'(?=\d0s|\d\ds?\b)/g, '’');
  model.replace(/(?<=^|\s)'(?=(?:tis|twas|em|cause|til|n|round|bout)\b)/gi, '’');
  model.replace(/(?<=^|[\s([{—–“])'/g, '‘');
  model.replace(/'/g, '’');

  model.replace(/\((?:c|C)\)/g, '©');
  model.replace(/\((?:r|R)\)/g, '®');
  model.replace(/\((?:tm|TM)\)/g, '™');
  model.replace(/\+\/?-(?=\s?\d)/g, '±');
  model.replace(/(\d)( ?)x( ?)(?=\d)/gi, '$1$2×$3');

  model.replace(/ +(?=[,.;:!?)\]}%])/g, '');
  model.replace(/(?<=[([{“‘]) +/g, '');
  model.replace(/([$€£¥₴]) +(?=\d)/g, '$1');
  model.replace(/(?<=\p{Ll}{2})([,;])(?=\p{L})/gu, '$1 ');
  model.replace(/(?<=\p{Ll}{2}[.!?])(?=\p{Lu}\p{Ll})/gu, ' ');
}

const SHORT_GLUE_WORDS = new Set(['the', 'and', 'but', 'for', 'nor', 'yet', 'via', 'per']);
const HONORIFICS = new Set([
  'mr.',
  'mrs.',
  'ms.',
  'mx.',
  'dr.',
  'prof.',
  'st.',
  'rev.',
  'hon.',
  'gen.',
  'col.',
  'capt.',
  'lt.',
  'sgt.',
  'gov.',
  'sen.',
  'rep.',
  'pres.',
  'mt.',
  'ft.',
  'fr.',
  'sr.',
  'jr.',
  'mme.',
  'mlle.'
]);
const NAME_SUFFIXES = new Set(['jr.', 'sr.', 'esq.', 'phd', 'ph.d.', 'md', 'm.d.']);
const LABELS = new Set([
  'p.',
  'pp.',
  'no.',
  'nos.',
  'vol.',
  'vols.',
  'ch.',
  'chap.',
  'fig.',
  'figs.',
  'sec.',
  'art.',
  'apt.',
  'v.',
  '§',
  '¶',
  '#',
  'page',
  'pages',
  'chapter',
  'section',
  'figure',
  'table',
  'part',
  'step',
  'act',
  'scene',
  'room',
  'suite',
  'episode',
  'season',
  'volume',
  'article',
  'level',
  'grade',
  'item',
  'appendix',
  'version',
  'route',
  'gate',
  'platform',
  'flight',
  'line'
]);
const UNITS = new Set([
  '%',
  '‰',
  '°',
  '°c',
  '°f',
  'k',
  'km',
  'm',
  'cm',
  'mm',
  'µm',
  'nm',
  'mi',
  'ft',
  'yd',
  'kg',
  'g',
  'mg',
  'lb',
  'lbs',
  'oz',
  't',
  'l',
  'ml',
  'gal',
  'km/h',
  'mph',
  'kph',
  'm/s',
  's',
  'sec',
  'secs',
  'ms',
  'min',
  'mins',
  'h',
  'hr',
  'hrs',
  'px',
  'pt',
  'em',
  'dpi',
  'ppi',
  'b',
  'kb',
  'mb',
  'gb',
  'tb',
  'hz',
  'khz',
  'mhz',
  'ghz',
  'w',
  'kw',
  'mw',
  'v',
  'mv',
  'a',
  'ma',
  'mah',
  'kwh',
  'wh',
  'cal',
  'kcal',
  'x',
  'a.m.',
  'p.m.',
  'am',
  'pm',
  'bc',
  'ad',
  'bce',
  'ce',
  'o’clock'
]);
const MONTHS = new Set([
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
  'jan.',
  'feb.',
  'mar.',
  'apr.',
  'jun.',
  'jul.',
  'aug.',
  'sep.',
  'sept.',
  'oct.',
  'nov.',
  'dec.'
]);

const NUMBER = /^[−+±~≈]?[$€£¥₴]?\d[\d,.:–]*(?:st|nd|rd|th)?[%‰]?$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;
const ROMAN = /^(?=[IVXLC]{2})C{0,3}(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;
const INITIALS = /^(?:\p{Lu}\.)+$/u;
const LEADING_PUNCT = /^[“‘"'([{«]+/;
const TRAILING_PUNCT = /[”’"')\]}»,.;:!?…]+$/;
const DASH_OR_ELLIPSIS = /^[—–…]/;
const OPERATOR = /^[×=+−±÷:/]$/;

interface Token {
  text: string;
  start: number;
  end: number;
}

export function glueEnglish(model: TextModel) {
  const text = model.text;
  const tokens: Token[] = [];
  for (const m of text.matchAll(/[^ \u00A0]+/g)) {
    tokens.push({ text: m[0], start: m.index!, end: m.index! + m[0].length });
  }
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\u00A0') model.glue.add(i);
  }
  for (let i = 0; i < tokens.length - 1; i++) {
    const left = tokens[i];
    const right = tokens[i + 1];
    if (right.start - left.end !== 1) continue;
    const isLast = i + 1 === tokens.length - 1;
    if (shouldGlue(left.text, right.text, tokens[i - 1]?.text, isLast)) model.glue.add(left.end);
  }
}

function shouldGlue(left: string, right: string, beforeLeft: string | undefined, rightIsLast: boolean): boolean {
  const leftLower = left.toLowerCase();
  const leftCore = core(left);
  const rightCore = core(right);
  const rightCoreLower = rightCore.toLowerCase();
  const rightLower = right.replace(LEADING_PUNCT, '').replace(/[,;:!?)\]}”’"]+$/, '').toLowerCase();

  if (DASH_OR_ELLIPSIS.test(right)) return true;
  if (HONORIFICS.has(leftLower.replace(LEADING_PUNCT, ''))) return true;
  if (INITIALS.test(left.replace(LEADING_PUNCT, '')) && /^\p{Lu}/u.test(rightCore)) return true;
  if (NAME_SUFFIXES.has(rightLower)) return true;
  const leftIsNumber = NUMBER.test(left.replace(LEADING_PUNCT, ''));
  const rightIsNumber = NUMBER.test(right.replace(TRAILING_PUNCT, '')) || NUMBER.test(rightCore);
  if (leftIsNumber && (UNITS.has(rightLower) || UNITS.has(rightCoreLower))) return true;
  if (leftIsNumber && (MONTHS.has(rightLower) || MONTHS.has(rightCoreLower))) return true;
  if (MONTHS.has(leftLower.replace(LEADING_PUNCT, '')) && rightIsNumber) return true;
  if (LABELS.has(leftLower.replace(LEADING_PUNCT, '')) && (rightIsNumber || ROMAN.test(rightCore))) return true;
  if (leftIsNumber && CURRENCY_CODE.test(rightCore)) return true;
  if (CURRENCY_CODE.test(left) && rightIsNumber) return true;
  if ((leftIsNumber && OPERATOR.test(right)) || (OPERATOR.test(left) && rightIsNumber)) return true;
  if (ROMAN.test(rightCore) && /^\p{Lu}/u.test(leftCore)) return true;
  const isUnitOfNumber = beforeLeft !== undefined && NUMBER.test(beforeLeft) && UNITS.has(leftLower);
  if (!TRAILING_PUNCT.test(left) && /^[\p{L}&]+$/u.test(leftCore) && !isUnitOfNumber && !ROMAN.test(leftCore)) {
    if (leftCore.length > 0 && leftCore.length <= 2) return true;
    if (SHORT_GLUE_WORDS.has(leftCore.toLowerCase())) return true;
  }
  if (rightIsLast && rightCore.length > 0 && rightCore.length <= 4) return true;
  return false;
}

function core(token: string): string {
  return token.replace(LEADING_PUNCT, '').replace(TRAILING_PUNCT, '');
}
