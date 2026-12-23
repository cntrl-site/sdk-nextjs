import { DateStructuredBlock, getLayoutStyles, QuoteStructuredBlock, RichTextStructuredBlock, StructuredBlockType, TextAlign } from '@cntrl-site/sdk';
import { FC, useId, useMemo, useState } from 'react';
import JSXStyle from 'styled-jsx/style';
import { useCntrlContext } from '../../../provider/useCntrlContext';
import { useItemGeometry } from '../../../ItemGeometry/useItemGeometry';
import { LIST_STYLES_ID, RichTextConverter } from '../../../utils/RichTextConverter/RichTextConverter';
import { detectLang } from '../../../utils/detectLang';
import { getHeadingTag } from '../../../utils/getHeadingTag';
import { StructuredBlockItemProps } from '../StructuredBlockItem';
import { boxRule, textColumnsRule, textStylesRule } from '../textStylesRule';
import { useCurrentLayout } from '../../../common/useCurrentLayout';
import { useBeautify } from '../../items/RichTextItem/useBeautify';
import { hasHyphenation, hasTypography } from '../../../utils/Beautify/cleanupSettings';
import { FIT_BLOCK_ATTRIBUTE, FIT_HYPHEN_CLASS, FIT_READY_ATTRIBUTE, FIT_WRAP_CLASS } from '../../../utils/Beautify/fitParagraphs';

type TextBlock = RichTextStructuredBlock | QuoteStructuredBlock | DateStructuredBlock;

const richTextConverter = new RichTextConverter();

export const StructuredRichText: FC<StructuredBlockItemProps<TextBlock>> = ({ block }) => {
  const reactId = useId();
  const id = `${reactId}-structured-text-${block.id}`;
  const { layouts } = useCntrlContext();
  const [ref, setRef] = useState<HTMLDivElement | null>(null);
  useItemGeometry(block.id, ref);
  const headingTag = getHeadingTag(block);
  const isQuote = block.type === StructuredBlockType.Quote;
  const paragraphTag = headingTag ? 'span' : 'p';
  const { layoutId } = useCurrentLayout();
  const current = layoutId ? block.layoutParams[layoutId] : undefined;
  const isFittable = block.type !== StructuredBlockType.Date;
  const { fit, ready: fitReady } = useBeautify(ref, {
    enabled: isFittable && hasTypography(current?.beautify),
    english: true,
    hyphenate: hasHyphenation(current),
    justify: current?.textAlign === TextAlign.Justify,
    fitKey: [layoutId, block.commonParams.text].join('|')
  });
  const [content, rangeStyles, listStyles] = useMemo(
    () => richTextConverter.toHtml(block, layouts, { isScaledToViewport: false, paragraphTag, fit }),
    [block, layouts, paragraphTag, fit]
  );
  const lang = useMemo(() => detectLang(block.commonParams.text), [block.commonParams.text]);
  // only a text block of the stack flows in columns: a quote keeps to its box, a date to its line
  const isText = block.type === StructuredBlockType.RichText;
  const Wrapper = (headingTag ?? (isQuote ? 'blockquote' : 'div')) as 'div';
  const layoutValues: Record<string, any>[] = [block.layoutParams];
  return (
    <>
      <Wrapper
        ref={setRef}
        lang={lang}
        className={`structured-text-${block.id}`}
        {...(layoutId && (!fit || fitReady) ? { [FIT_READY_ATTRIBUTE]: '' } : {})}
        style={fit ? { hyphens: 'manual', WebkitHyphens: 'manual' } : undefined}
      >
        {isQuote ? <div className={`structured-quote-box-${block.id}`}>{content}</div> : content}
      </Wrapper>
      {listStyles && <JSXStyle id={LIST_STYLES_ID}>{listStyles}</JSXStyle>}
      <JSXStyle id={id}>
        {rangeStyles}
        {`
          .structured-text-${block.id} {
            margin: 0;
          }
          .structured-text-${block.id} [${FIT_BLOCK_ATTRIBUTE}] {
            overflow-wrap: normal;
          }
          .structured-text-${block.id} .${FIT_HYPHEN_CLASS}::after {
            content: "-\\200B";
          }
          .structured-text-${block.id} .${FIT_WRAP_CLASS}::after {
            content: "\\200B";
          }
        `}
        {`${getLayoutStyles(layouts, layoutValues, ([layoutParams]) => (`
          ${isFittable && hasTypography(layoutParams.beautify) ? `
            .structured-text-${block.id}:not([${FIT_READY_ATTRIBUTE}]) {
              visibility: hidden;
            }
          ` : ''}
          ${textStylesRule(`.structured-text-${block.id}`, layoutParams)}
          ${isText ? textColumnsRule(`.structured-text-${block.id}`, layoutParams) : ''}
          ${isQuote ? boxRule(`.structured-quote-box-${block.id}`, layoutParams) : ''}
          ${hasHyphenation(layoutParams) ? `
            .structured-text-${block.id} {
              hyphens: auto;
              -webkit-hyphens: auto;
            }
          ` : ''}
        `))}`}
      </JSXStyle>
    </>
  );
};

