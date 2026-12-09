import { BeautifyMode } from '@cntrl-site/sdk';

/** What the clean up keeps of a text on a layout: its mode, and whether its words are hyphenated. */
export interface CleanupSettings {
  beautify?: BeautifyMode;
  hyphenate?: boolean;
}

export function hasTypography(beautify: BeautifyMode | undefined): boolean {
  return beautify === BeautifyMode.All || beautify === BeautifyMode.Typography;
}

/**
 * Whether the words of a text are hyphenated, a clean up of its own: a text cleaned up before it was
 * has no say of its own, and keeps the hyphens its typography fitted its lines with.
 */
export function hasHyphenation(settings: CleanupSettings | undefined): boolean {
  return settings?.hyphenate ?? hasTypography(settings?.beautify);
}
