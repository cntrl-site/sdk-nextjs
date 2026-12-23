export interface SpacingInput {
  width: number;
  target: number;
  chars: number;
  spaces: number;
  fontSize: number;
  spaceWidth: number;
}

export interface Spacing {
  letter: number;
  word: number;
}

const LETTER_SHARE = 0.4;

const NO_CHANGE: Spacing = { letter: 0, word: 0 };

export function distributeSpacing(line: SpacingInput): Spacing {
  const { width, target, chars, spaces, fontSize, spaceWidth } = line;
  const delta = target - width;
  if (Math.abs(delta) < 0.05 || width <= 0 || chars === 0) return NO_CHANGE;

  const letterLimits = delta < 0 ? [-0.06 * fontSize, 0] : [0, 0.08 * fontSize];
  const wordLimits = delta < 0 ? [-0.5 * spaceWidth, 0] : [0, 1.2 * fontSize];
  const letterPart = spaces > 0 ? delta * LETTER_SHARE : delta;

  const letter = clamp(letterPart / chars, letterLimits[0], letterLimits[1]);
  const wordPart = delta - letter * chars;
  const word = spaces > 0 ? clamp(wordPart / spaces, wordLimits[0], wordLimits[1]) : 0;
  const leftover = wordPart - word * spaces;
  return { letter: clamp(letter + leftover / chars, letterLimits[0], letterLimits[1]), word };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
