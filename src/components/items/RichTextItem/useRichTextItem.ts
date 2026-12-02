import { RichTextItem } from '@cntrl-site/sdk';
import { RichTextConverter } from '../../../utils/RichTextConverter/RichTextConverter';
import { useCntrlContext } from '../../../provider/useCntrlContext';
import { ReactNode } from 'react';
import { TextFit } from '../../../utils/Beautify/fitParagraphs';

const richTextConverter = new RichTextConverter();

export function useRichTextItem(item: RichTextItem, fit?: TextFit): [ReactNode[], string, string | undefined] {
  const { layouts } = useCntrlContext();
  return richTextConverter.toHtml(item, layouts, { fit });
}
