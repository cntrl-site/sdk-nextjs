import { useKeyframeValue } from '../../common/useKeyframeValue';
import { KeyframeType, RichTextItem } from '@cntrl-site/sdk';
import { useLayoutContext } from '../useLayoutContext';

const DEFAULT_COLOR = 'rgba(0, 0, 0, 1)';
const EMPTY_FONT_VARIATION: Record<string, number> = {};

export const useRichTextItemValues = (item: RichTextItem, sectionId: string, timelineElement?: HTMLElement | null) => {
  const layoutId = useLayoutContext();
  const blur = useKeyframeValue(
    item,
    KeyframeType.Blur,
    (item, layoutId) => {
      if (!layoutId) return;
      const layoutParams = item.layoutParams[layoutId];
      return 'blur' in layoutParams ? layoutParams.blur : 0;
    },
    (animator, scroll, value) => value !== undefined ? animator.getBlur({ blur: value }, scroll).blur : undefined,
    sectionId,
    [layoutId],
    timelineElement
  );

  const letterSpacing = useKeyframeValue(
    item,
    KeyframeType.LetterSpacing,
    (item, layoutId) => {
      if (!layoutId) return;
      const layoutParams = item.layoutParams[layoutId];
      return 'letterSpacing' in layoutParams ? layoutParams.letterSpacing : 0;
    },
    (animator, scroll, value) => value !== undefined ? animator.getLetterSpacing({ letterSpacing: value }, scroll).letterSpacing : undefined,
    sectionId,
    [layoutId]
  );

  const wordSpacing = useKeyframeValue(
    item,
    KeyframeType.WordSpacing,
    (item, layoutId) => {
      if (!layoutId) return;
      const layoutParams = item.layoutParams[layoutId];
      return 'wordSpacing' in layoutParams ? layoutParams.wordSpacing : 0;
    },
    (animator, scroll, value) => value !== undefined ? animator.getWordSpacing({ wordSpacing: value }, scroll).wordSpacing : undefined,
    sectionId,
    [layoutId]
  );

  const color = useKeyframeValue(
    item,
    KeyframeType.TextColor,
    (item, layoutId) => {
      if (!layoutId) return;
      const layoutParams = item.layoutParams[layoutId];
      return 'color' in layoutParams ? layoutParams.color : DEFAULT_COLOR;
    },
    (animator, scroll, value) => value ? animator.getTextColor({ color: value }, scroll).color : undefined,
    sectionId,
    [layoutId]
  );

  const fontVariation = useKeyframeValue(
    item,
    KeyframeType.FontVariation,
    (item, layoutId) => {
      if (!layoutId) return;
      const layoutParams = item.layoutParams[layoutId];
      return 'fontVariables' in layoutParams && layoutParams.fontVariables
        ? layoutParams.fontVariables
        : EMPTY_FONT_VARIATION;
    },
    (animator, scroll, value) => value ? animator.getFontVariation(value, scroll) : undefined,
    sectionId,
    [layoutId]
  );

  const fontSize = layoutId ? item.layoutParams[layoutId].fontSize : undefined;
  const lineHeight = layoutId ? item.layoutParams[layoutId].lineHeight : undefined;
  const xSizing = layoutId ? item.layoutParams[layoutId].sizing : undefined;
  const columns = layoutId ? item.layoutParams[layoutId].columns : undefined;
  const columnGutter = layoutId ? item.layoutParams[layoutId].columnGutter : undefined;
  const hyphens = layoutId ? item.layoutParams[layoutId].hyphens : undefined;

  return { blur, letterSpacing, wordSpacing, color, fontVariation, fontSize, lineHeight, xSizing, columns, columnGutter, hyphens };
};
