import { useEffect, useState } from 'react';
import isEqual from 'lodash.isequal';
import ResizeObserver from 'resize-observer-polyfill';
import { fitParagraphs, TextFit } from '../../../utils/Beautify/fitParagraphs';
import { clearMeasureCache, Hyphenate } from '../../../utils/Beautify/paragraphLayout';
import { loadEnglishHyphenator } from '../../../utils/Beautify/englishHyphenator';

interface Options {
  enabled: boolean;
  english: boolean;
  justify: boolean;
  fitKey: string;
}

const NO_FIT: TextFit = {};

export function useBeautify(container: HTMLElement | null, { enabled, english, justify, fitKey }: Options): TextFit | undefined {
  const [fit, setFit] = useState<TextFit>(NO_FIT);
  const [hyphenate, setHyphenate] = useState<Hyphenate>();

  useEffect(() => {
    if (!enabled || !english || hyphenate) return;
    let active = true;
    loadEnglishHyphenator().then((loaded) => {
      if (active) setHyphenate(() => loaded);
    }).catch((error) => {
      console.warn('Beautify: hyphenation patterns failed to load, lines are fitted without hyphens.', error);
    });
    return () => {
      active = false;
    };
  }, [enabled, english, hyphenate]);

  useEffect(() => {
    if (!enabled || !container) {
      setFit(NO_FIT);
      return;
    }
    let active = true;
    let frame = 0;
    const update = () => {
      if (!active) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = fitParagraphs(container, { english, justify, hyphenate });
        setFit(current => isEqual(current, next) ? current : next);
      });
    };
    const onFontsLoaded = () => {
      clearMeasureCache();
      update();
    };
    update();
    document.fonts?.ready.then(onFontsLoaded);
    document.fonts?.addEventListener('loadingdone', onFontsLoaded);
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', onFontsLoaded);
    };
  }, [enabled, container, english, justify, hyphenate, fitKey]);

  return enabled ? fit : undefined;
}
