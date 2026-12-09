import { useEffect, useState } from 'react';
import isEqual from 'lodash.isequal';
import ResizeObserver from 'resize-observer-polyfill';
import { fitParagraphs, TextFit } from '../../../utils/Beautify/fitParagraphs';
import { clearMeasureCache, Hyphenate } from '../../../utils/Beautify/paragraphLayout';
import { loadEnglishHyphenator } from '../../../utils/Beautify/englishHyphenator';

interface Options {
  enabled: boolean;
  english: boolean;
  /** Whether the lines are fitted with words hyphenated at their ends. */
  hyphenate: boolean;
  justify: boolean;
  fitKey: string;
}

interface Beautify {
  fit: TextFit | undefined;
  ready: boolean;
}

const NO_FIT: TextFit = {};
const READY_TIMEOUT = 3000;

export function useBeautify(container: HTMLElement | null, { enabled, english, hyphenate: hyphenates, justify, fitKey }: Options): Beautify {
  const [fit, setFit] = useState<TextFit>(NO_FIT);
  const [ready, setReady] = useState(false);
  const [hyphenate, setHyphenate] = useState<Hyphenate>();
  const [hyphenationFailed, setHyphenationFailed] = useState(false);
  const hyphenationSettled = !english || !hyphenates || hyphenate !== undefined || hyphenationFailed;

  useEffect(() => {
    if (!enabled || !english || !hyphenates || hyphenate) return;
    let active = true;
    loadEnglishHyphenator().then((loaded) => {
      if (active) setHyphenate(() => loaded);
    }).catch((error) => {
      console.warn('Beautify: hyphenation patterns failed to load, lines are fitted without hyphens.', error);
      if (active) setHyphenationFailed(true);
    });
    return () => {
      active = false;
    };
  }, [enabled, english, hyphenates, hyphenate]);

  useEffect(() => {
    if (!enabled || ready) return;
    const timeout = setTimeout(() => setReady(true), READY_TIMEOUT);
    return () => clearTimeout(timeout);
  }, [enabled, ready]);

  useEffect(() => {
    if (!enabled || !container) {
      setFit(NO_FIT);
      return;
    }
    let active = true;
    let frame = 0;
    let fontsReady = !document.fonts;
    const update = () => {
      if (!active) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = fitParagraphs(container, { english, justify, hyphenate: hyphenates ? hyphenate : undefined });
        setFit(current => isEqual(current, next) ? current : next);
        if (fontsReady && hyphenationSettled) setReady(true);
      });
    };
    const onFontsLoaded = () => {
      clearMeasureCache();
      update();
    };
    update();
    document.fonts?.ready.then(() => {
      fontsReady = true;
      onFontsLoaded();
    });
    document.fonts?.addEventListener('loadingdone', onFontsLoaded);
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', onFontsLoaded);
    };
  }, [enabled, container, english, justify, hyphenates, hyphenate, hyphenationSettled, fitKey]);

  return { fit: enabled ? fit : undefined, ready };
}
