import { BeautifyMode } from '@cntrl-site/sdk';

export interface CleanupSettings {
  beautify?: BeautifyMode;
  hyphenate?: boolean;
}

export function hasTypography(beautify: BeautifyMode | undefined): boolean {
  return beautify === BeautifyMode.All || beautify === BeautifyMode.Typography;
}

export function hasHyphenation(settings: CleanupSettings | undefined): boolean {
  return settings?.hyphenate ?? hasTypography(settings?.beautify);
}
