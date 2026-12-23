import { FC, useEffect, useId, useMemo, useState } from 'react';
import { CntrlColor } from '@cntrl-site/color';
import { BeautifyMode, getLayoutStyles, Hyphens, RichTextItem as TRichTextItem, TextAlign } from '@cntrl-site/sdk';
import JSXStyle from 'styled-jsx/style';
import { ItemProps } from '../Item';
import { useRichTextItem } from './useRichTextItem';
import { LIST_STYLES_ID } from '../../../utils/RichTextConverter/RichTextConverter';
import { useCntrlContext } from '../../../provider/useCntrlContext';
import { useRichTextItemValues } from '../useRichTextItemValues';
import { useRegisterResize } from '../../../common/useRegisterResize';
import { getFontFamilyValue } from '../../../utils/getFontFamilyValue';
import { useExemplary } from '../../../common/useExemplary';
import { useItemAngle } from '../useItemAngle';
import { getStyleFromItemStateAndParams } from '../../../utils/getStyleFromItemStateAndParams';
import { useCurrentLayout } from '../../../common/useCurrentLayout';
import { useItemGeometry } from '../../../ItemGeometry/useItemGeometry';
import { RichTextGeometryController } from '../../../ItemGeometry/RichTextGeometryController';
import { RICH_TEXT_LAYOUT_PENDING_CLASS } from '../../../utils/RichTextConverter/RichTextConverter';
import { getHeadingTag } from '../../../utils/getHeadingTag';
import { detectLang } from '../../../utils/detectLang';
import { getFontVariationSettings } from '../../../utils/getFontVariationSettings';
import { FIT_BLOCK_ATTRIBUTE, FIT_HYPHEN_CLASS, FIT_READY_ATTRIBUTE, FIT_WRAP_CLASS } from '../../../utils/Beautify/fitParagraphs';
import { parseSizing } from '../useSizing';
import { useBeautify } from './useBeautify';
import { hasHyphenation, hasTypography } from '../../../utils/Beautify/cleanupSettings';

export const RichTextItem: FC<ItemProps<TRichTextItem>> = ({ item, sectionId, onResize, interactionCtrl, onVisibilityChange }) => {
  const reactId = useId();
  const id = `${reactId}-richtext-${item.id}`;
  const [ref, setRef] = useState<HTMLDivElement | null>(null);
  const { layouts } = useCntrlContext();
  const itemAngle = useItemAngle(item, sectionId, ref);
  const {
    blur: itemBlur,
    wordSpacing: itemWordSpacing,
    letterSpacing: itemLetterSpacing,
    color: itemColor,
    fontVariation,
    fontSize,
    lineHeight,
    xSizing,
    columns,
    columnGutter,
    hyphens
  } = useRichTextItemValues(item, sectionId, ref);
  const columnsEnabled = (columns ?? 1) > 1;
  const layoutValues: Record<string, any>[] = [item.area, item.layoutParams];
  const exemplary = useExemplary();
  const { layoutId } = useCurrentLayout();
  useRegisterResize(ref, onResize);
  const geometry = useItemGeometry(item.id, ref, RichTextGeometryController, { xSizing });
  geometry?.setAngle(itemAngle!);
  const stateParams = interactionCtrl?.getState<number | string | Record<string, number>>(['angle', 'blur', 'letterSpacing', 'wordSpacing', 'color', 'fontVariables']);
  const stateStyles = stateParams?.styles ?? {};
  const transition = stateParams?.transition ?? 'none';
  const textColor = useMemo(() => {
    const color = getStyleFromItemStateAndParams(stateParams?.styles?.color as string, itemColor);
    return color ? CntrlColor.parse(color) : undefined;
  }, [itemColor, stateStyles.color]);
  const angle = getStyleFromItemStateAndParams(stateStyles.angle, itemAngle);
  const blur = getStyleFromItemStateAndParams(stateStyles.blur, itemBlur);
  const letterSpacing = getStyleFromItemStateAndParams(stateStyles.letterSpacing, itemLetterSpacing);
  const wordSpacing = getStyleFromItemStateAndParams(stateStyles.wordSpacing, itemWordSpacing);
  // a state sets only the axes it changes; the rest keep the text's own (or animated) values
  const stateFontVariation = stateStyles.fontVariables as Record<string, number> | undefined;
  const fontVariationSettings = getFontVariationSettings(stateFontVariation ? { ...fontVariation, ...stateFontVariation } : fontVariation);
  const colorAlpha = textColor?.getAlpha();
  const rangeStyles = layoutId ? item.layoutParams[layoutId]?.rangeStyles ?? [] : [];
  const rangeColors = rangeStyles.filter((style) => style.style === 'COLOR');
  const hasVisibleRangeColors = rangeColors.some((color) => {
    const alpha = CntrlColor.parse(color.value!).getAlpha();
    return alpha > 0;
  });
  const isInteractive = colorAlpha !== 0 || hasVisibleRangeColors;
  const Wrapper = (getHeadingTag(item) ?? 'div') as 'div';
  const lang = useMemo(() => detectLang(item.commonParams.text), [item.commonParams.text]);
  const layoutParams = layoutId ? item.layoutParams[layoutId] : undefined;
  const beautify = layoutParams?.beautify;
  const hyphenated = hasHyphenation(layoutParams);
  const { fit, ready: fitReady } = useBeautify(ref, {
    enabled: isFitted(beautify, xSizing),
    english: true,
    hyphenate: hyphenated,
    justify: layoutParams?.textAlign === TextAlign.Justify,
    fitKey: [layoutId, item.commonParams.text, letterSpacing, wordSpacing, exemplary].join('|')
  });
  const [content, styles] = useRichTextItem(item, fit);
  useEffect(() => {
    onVisibilityChange?.(isInteractive);
  }, [isInteractive, onVisibilityChange]);

  return (
    <>
      <Wrapper
        lang={lang}
        ref={setRef}
        {...(layoutId && (!fit || fitReady) ? { [FIT_READY_ATTRIBUTE]: '' } : {})}
        className={`rich-text-wrapper-${item.id}${layoutId ? '' : ` ${RICH_TEXT_LAYOUT_PENDING_CLASS}`}`}
        style={{
          ...(blur !== undefined ? { filter: `blur(${blur as number * 100}vw)` } : {}),
          ...(textColor ? { color: `${textColor.fmt('rgba')}` } : {}),
          ...(angle !== undefined ? { transform: `rotate(${angle}deg)` } : {}),
          ...(letterSpacing !== undefined ? { letterSpacing: `${letterSpacing as number * exemplary}px` } : {}),
          ...(wordSpacing !== undefined ? { wordSpacing: `${wordSpacing as number * exemplary}px` } : {}),
          ...(fontVariationSettings !== undefined ? { fontVariationSettings } : {}),
          ...(fontSize !== undefined ? { fontSize: `${Math.round(fontSize * exemplary)}px` } : {}),
          ...(lineHeight !== undefined ? { lineHeight: `${lineHeight * exemplary}px` } : {}),
          ...(columnsEnabled ? { columnCount: columns, columnFill: 'balance' as const } : {}),
          ...(columnsEnabled && columnGutter !== undefined ? { columnGap: `${Math.round(columnGutter * exemplary)}px` } : {}),
          ...(hyphens !== undefined ? { hyphens, WebkitHyphens: hyphens } : {}),
          ...(hyphenated ? { hyphens: Hyphens.Auto, WebkitHyphens: Hyphens.Auto } : {}),
          ...(fit ? { hyphens: 'manual' as const, WebkitHyphens: 'manual' as const } : {}),
          willChange: blur !== 0 && blur !== undefined ? 'transform' : 'unset',
          transition
        }}
      >
        {content}
      </Wrapper>
      <JSXStyle id={id}>
        {styles}
        {`
          .rich-text-wrapper-${item.id} [${FIT_BLOCK_ATTRIBUTE}] {
            overflow-wrap: normal;
          }
          .rich-text-wrapper-${item.id} .${FIT_HYPHEN_CLASS}::after {
            content: "-\\200B";
          }
          .rich-text-wrapper-${item.id} .${FIT_WRAP_CLASS}::after {
            content: "\\200B";
          }
        `}
        {`${getLayoutStyles(layouts, layoutValues, ([area, layoutParams]) => {
          const color = CntrlColor.parse(layoutParams.color);
          const columns = layoutParams.columns ?? 1;
          const columnsEnabled = columns > 1;
          const hyphens = hasHyphenation(layoutParams) ? Hyphens.Auto : layoutParams.hyphens ?? Hyphens.None;
          return (`
            ${isFitted(layoutParams.beautify, layoutParams.sizing) ? `
              .rich-text-wrapper-${item.id}:not([${FIT_READY_ATTRIBUTE}]) {
                visibility: hidden;
              }
            ` : ''}
            .rich-text-wrapper-${item.id} {
              margin: 0;
              font-size: ${layoutParams.fontSize * 100}vw;
              line-height: ${layoutParams.lineHeight * 100}vw;
              letter-spacing: ${layoutParams.letterSpacing * 100}vw;
              word-spacing: ${layoutParams.wordSpacing * 100}vw;
              font-family: ${getFontFamilyValue(layoutParams.typeFace)};
              font-weight: ${layoutParams.fontWeight};
              font-style: ${layoutParams.fontStyle ? layoutParams.fontStyle : 'normal'};
              vertical-align: ${layoutParams.verticalAlign};
              font-variant: ${layoutParams.fontVariant};
              font-variation-settings: ${getFontVariationSettings(layoutParams.fontVariables) ?? 'normal'};
              color: ${color.fmt('rgba')};
              transform: rotate(${area.angle}deg);
              filter: ${layoutParams.blur !== 0 ? `blur(${layoutParams.blur * 100}vw)` : 'unset'};
              text-transform: ${layoutParams.textTransform};
              column-count: ${columnsEnabled ? columns : 'unset'};
              column-gap: ${columnsEnabled ? `${(layoutParams.columnGutter ?? 0) * 100}vw` : 'unset'};
              column-fill: ${columnsEnabled ? 'balance' : 'unset'};
              hyphens: ${hyphens};
              -webkit-hyphens: ${hyphens};
              hyphenate-limit-chars: 6 3 2;
              hyphenate-limit-lines: 2;
              hyphenate-limit-last: always;
              hyphenate-limit-zone: 8%;
              -webkit-hyphenate-limit-before: 3;
              -webkit-hyphenate-limit-after: 2;
              ${layoutParams.blur !== 0 ? 'will-change: transform;' : ''}
            }
            @supports not (color: oklch(42% 0.3 90 / 1)) {
              .rich-text-wrapper-${item.id} {
                color: ${color.fmt('rgba')};
              }
            }
          `);
        })}`}
      </JSXStyle>
    </>
  );
};

function isFitted(beautify: BeautifyMode | undefined, sizing: string | undefined): boolean {
  return hasTypography(beautify) && parseSizing(sizing).x !== 'auto';
}
