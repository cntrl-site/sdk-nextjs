import { getLayoutStyles, Layout, StructuredBlockAnimation, StructuredBlockArea } from '@cntrl-site/sdk';
import { useEffect } from 'react';

// fixed timings, as the editor plays them: a fade 1s, a slide 0.7s rising 20px, neither waits
const SLIDE_DISTANCE_PX = 20;
const BLOCK_ANIMATION_PLAY = 'opacity 1000ms ease, transform 700ms ease';
// watched above the screen too, so a block's top passing the screen's bottom is reported however fast it is scrolled past
const ABOVE_SCREEN = 100000;

/** Drawn by the block's styles: absent, the block is hidden as its layout says; `still`, shown without playing. */
export type BlockAnimationPhase = 'shown' | 'still';

type OnCrossing = (entry: IntersectionObserverEntry) => void;

const blocks = new Map<Element, OnCrossing>();
let observer: IntersectionObserver | undefined;

// every block shares one observer, so scrolling past many of them is one check
function observe(element: Element, onCrossing: OnCrossing): () => void {
  observer ??= new IntersectionObserver(
    entries => entries.forEach(entry => blocks.get(entry.target)?.(entry)),
    { rootMargin: `${ABOVE_SCREEN}px 0px 0px 0px`, threshold: 0 }
  );
  blocks.set(element, onCrossing);
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    blocks.delete(element);
    if (blocks.size > 0) return;
    observer?.disconnect();
    observer = undefined;
  };
}

/**
 * The CSS of a block's scroll animation, for the element `useBlockAnimation` drives: hidden as each
 * layout says until it is played, only where scripts run to play it and motion is welcome. Nothing
 * for a block that animates on no layout.
 */
export function blockAnimationStyles(className: string, layouts: Layout[], area: Record<string, StructuredBlockArea>): string {
  if (!Object.values(area).some(layoutArea => layoutArea.animation)) return '';
  return `
    .${className}[data-block-animation] {
      opacity: 1;
      transform: none;
    }
    .${className}[data-block-animation="shown"] {
      transition: ${BLOCK_ANIMATION_PLAY};
    }
    ${getLayoutStyles(layouts, [area], ([{ animation }]) => (animation ? `
      @media (scripting: enabled) and (prefers-reduced-motion: no-preference) {
        .${className} {
          opacity: ${animation.fade ? 0 : 1};
          transform: ${animation.slide ? `translateY(${SLIDE_DISTANCE_PX}px)` : 'none'};
        }
      }
    ` : ''))}
  `;
}

/**
 * A block's scroll animation, as the editor draws it: below the screen the block is hidden, and it
 * plays as soon as its top is scrolled up onto the screen; one above it, or coming onto it from the
 * top, is shown still. Scrolling back down past a block plays it again. Only the phase is written,
 * to the element's `data-block-animation`; its styles draw it. With reduced motion, or where the
 * browser cannot tell, it is shown still.
 */
export function useBlockAnimation(element: HTMLElement | null, animation: StructuredBlockAnimation | undefined): void {
  const isAnimated = Boolean(animation?.fade || animation?.slide);

  useEffect(() => {
    if (!element || !isAnimated) return;
    const draw = (phase: BlockAnimationPhase | undefined) => {
      if (phase) element.dataset.blockAnimation = phase;
      else delete element.dataset.blockAnimation;
    };
    // nothing to tell when it comes into view: shown rather than left hidden
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      draw('still');
      return () => draw(undefined);
    }
    let isHidden = true;
    const stop = observe(element, (entry) => {
      if (!entry.isIntersecting) {
        isHidden = true;
        draw(undefined);
      } else if (isHidden) {
        isHidden = false;
        draw(entry.boundingClientRect.top < 0 ? 'still' : 'shown');
      }
    });
    return () => {
      stop();
      draw(undefined);
    };
  }, [element, isAnimated]);
}
