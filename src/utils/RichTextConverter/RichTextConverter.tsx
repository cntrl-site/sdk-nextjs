import { ReactElement, ReactNode } from 'react';
import { CntrlColor } from '@cntrl-site/color';
import {
  getLayoutMediaQuery,
  TextTransform,
  Layout,
  VerticalAlign,
  RichTextStyle,
  RichTextEntity,
  RichTextBlock,
  TextAlign
} from '@cntrl-site/sdk';
import { LinkWrapper } from '../../components/items/LinkWrapper';
import { getFontFamilyValue } from '../getFontFamilyValue';
import { FIT_BLOCK_ATTRIBUTE, FIT_HYPHEN_CLASS, FIT_LINE_ATTRIBUTE, FIT_WRAP_CLASS, FitSegment, TextFit } from '../Beautify/fitParagraphs';

/** Rich text to draw: a rich text item, or a block of a section's structured content that holds text. */
export interface RichTextSource {
  id: string;
  commonParams: {
    text: string;
    blocks?: RichTextBlock[];
  };
  layoutParams: Record<string, {
    rangeStyles?: RichTextStyle[];
    textAlign: TextAlign;
  }>;
}

interface ToHtmlOptions {
  /**
   * An item is drawn at its layout's exemplary width and scaled to the viewport as a whole, so once
   * the layout is known its lengths are pixels of the exemplary. Text in the page's flow, whose box a
   * scale would leave at the unscaled size, takes viewport units throughout.
   */
  isScaledToViewport?: boolean;
  /**
   * The element each paragraph is drawn in: a div unless said otherwise; a p for text read as
   * paragraphs, or, inside a heading, which takes no paragraphs, a span drawn as a block. A p or a
   * span keeps none of its own margins, so the text looks the same whichever it is drawn in.
   */
  paragraphTag?: 'div' | 'p' | 'span';
  fit?: TextFit;
}

interface StyleGroup {
  start: number;
  end: number;
  styles: Style[];
}

interface EntitiesGroup {
  link?: string;
  target?: string;
  download?: string;
  stylesGroup: StyleGroup[];
  start: number;
  end: number;
}

interface Style {
  name: string;
  value?: string;
}

export const FontStyles: Record<string, Record<string, string>> = {
  normal: { 'font-style': 'normal' },
  bold: { 'font-weight': 'bold' },
  italic: { 'font-style': 'italic' }
};

export const RICH_TEXT_LAYOUT_PENDING_CLASS = 'rich-text-layout-pending';

const SCALING_STYLES = new Set(['FONTSIZE', 'LINEHEIGHT', 'LETTERSPACING', 'WORDSPACING']);

const LIST_ITEM_CLASSES: Record<string, string> = {
  'unordered-list-item': 'rt-unordered-list-item',
  'ordered-list-item': 'rt-ordered-list-item'
};

/** The id the list styles are rendered under: one copy a page, however many texts have lists. */
export const LIST_STYLES_ID = 'cntrl-rich-text-lists';

// a list item's marker hangs before its first line; a numbered run restarts after anything else
const LIST_STYLES = `
  .rt-unordered-list-item,
  .rt-ordered-list-item {
    padding-left: 1.5em;
    text-indent: -1.5em;
  }
  .rt-unordered-list-item::before,
  .rt-ordered-list-item::before {
    display: inline-block;
    width: 1.5em;
    text-indent: 0;
  }
  .rt-unordered-list-item::before {
    content: '•';
  }
  .rt-paragraph,
  .rt-unordered-list-item {
    counter-reset: cntrl-list;
  }
  .rt-ordered-list-item {
    counter-increment: cntrl-list;
  }
  .rt-ordered-list-item::before {
    content: counter(cntrl-list) '.';
  }
`;

export class RichTextConverter {
  /** The text as elements, the styles of its ranges, and, where it has a list, the list styles every text shares, for the caller to render once. */
  toHtml(
    richText: RichTextSource,
    layouts: Layout[],
    { isScaledToViewport = true, paragraphTag: Paragraph = 'div', fit }: ToHtmlOptions = {}
  ): [ReactNode[], string, string | undefined] {
    const { text, blocks = [] } = richText.commonParams;
    const hasLists = blocks.some(block => block.type in LIST_ITEM_CLASSES);
    const root: ReactElement[] = [];
    // what a div is of itself, a paragraph drawn in another element is told: a block, without margins
    const paragraphRules: string[] = [];
    const styleRules = layouts.reduce<Record<string, string[]>>((rec, layout) => {
      rec[layout.id] = [];
      return rec;
    }, {});
    const currentLineHeight = layouts.reduce<Record<string, string | undefined>>((rec, layout) => {
      const styles = richText.layoutParams[layout.id].rangeStyles;
      rec[layout.id] = styles?.find(s => s.style === 'LINEHEIGHT')?.value;
      return rec;
    }, {});

    for (let blockIndex = 0; blockIndex < blocks.length; blockIndex++) {
      const block = blocks[blockIndex];
      const content = text.slice(block.start, block.end + 1);
      const entities = [...(block.entities ?? [])].sort((a, b) => a.start - b.start);
      const typeClass = hasLists ? ` ${LIST_ITEM_CLASSES[block.type] ?? 'rt-paragraph'}` : '';
      // an empty line keeps its height, as in the editor; a text never typed into comes without even its line break
      if (content === '' || content === '\n') {
        const id = `rt_${richText.id}_br_${blockIndex}`;
        root.push(<Paragraph key={id} className={`${id}${typeClass}`}><br /></Paragraph>);
        if (Paragraph !== 'div') paragraphRules.push(`.${id} { display: block; margin: 0; }`);
        layouts.forEach(l => {
          const lhForLayout = currentLineHeight[l.id];
          if (lhForLayout === undefined) return;
          const lineHeightStyle = { name: 'LINEHEIGHT', value: lhForLayout };
          const lh = RichTextConverter.fromRangeStylesToInline(lineHeightStyle, l.exemplary, isScaledToViewport);
          styleRules[l.id].push(`.rt_${richText.id}_br_${blockIndex} {${lh}}`);
          if (!isScaledToViewport) return;
          const lhPending = RichTextConverter.fromRangeStylesToInline(lineHeightStyle, l.exemplary, false);
          styleRules[l.id].push(`.${RICH_TEXT_LAYOUT_PENDING_CLASS} .rt_${richText.id}_br_${blockIndex} {${lhPending}}`);
        });
        continue;
      }
      const newStylesGroup = layouts.map(({ id: layoutId }) => {
        const params = richText.layoutParams[layoutId];
        const styles = params.rangeStyles!
          .filter(s => s.start >= block.start && s.end <= block.end)
          .map(s => ({ ...s, start: s.start - block.start, end: s.end - block.start }));
        return ({
          layout: layoutId,
          styles: this.normalizeStyles(styles, entities)
        });
      });
      const segments = fit?.[blockIndex];
      const fitted = (start: number, end: number) => fitSymbols(content, start, end, segments);
      const sameLayouts = groupBy(newStylesGroup, (item) => this.serializeRanges(item.styles ?? []));
      for (const group of Object.values(sameLayouts)) {
        const blockClass = `rt_${richText.id}-b${blockIndex}_${layouts.map(l => group.some(g => g.layout === l.id) ? '1' : '0').join('')}`;
        const kids: ReactNode[] = [];
        layouts.forEach(l => {
          const ta = richText.layoutParams[l.id].textAlign;
          styleRules[l.id].push(`
            .${blockClass} {
              display: ${group.some(g => g.layout === l.id) ? 'block' : 'none'};
              text-align: ${ta};
              white-space: pre-wrap;
              overflow-wrap: break-word;
            }
          `);
        });
        const item = group[0];
        const entitiesGroups = this.groupEntities(entities, item.styles) ?? [];
        let offset = 0;
        // every child covers its own stretch of the text, so its start offset keys it
        for (const entity of entitiesGroups) {
          const entityKids: ReactNode[] = [];
          if (offset < entity.start) {
            kids.push(
              <span key={offset}>
                {fitted(offset, entity.start)}
              </span>
            );
            offset = entity.start;
          }
          for (const style of entity.stylesGroup) {
            if (offset < style.start) {
              entityKids.push(
                <span key={offset}>
                  {fitted(offset, style.start)}
                </span>
              );
            }
            entityKids.push(
              <span key={style.start} className={`s-${style.start}-${style.end}`}>
                {fitted(style.start, style.end)}
              </span>
            );
            offset = style.end;
          }
          if (offset < entity.end) {
            entityKids.push(
              <span key={offset}>
                {fitted(offset, entity.end)}
              </span>
            );
            offset = entity.end;
          }
          if (entity.link) {
            kids.push(<LinkWrapper key={entity.start} url={entity.link} target={entity.target} download={entity.download}>{entityKids}</LinkWrapper>);
            continue;
          }
          kids.push(...entityKids);
        }
        if (offset < getSymbolsCount(content)) {
          kids.push(
            <span key={offset}>
              {fitted(offset, getSymbolsCount(content))}
            </span>
          );
        }
        for (const item of group) {
          const { exemplary } = layouts.find(l => l.id === item.layout)!;
          const entitiesGroups = this.groupEntities(entities, item.styles) ?? [];
          for (const entitiesGroup of entitiesGroups) {
            if (!entitiesGroup.stylesGroup) continue;
            for (const styleGroup of entitiesGroup.stylesGroup) {
              const lineHeight = styleGroup.styles.find(s => s.name === 'LINEHEIGHT');
              const color = styleGroup.styles.find(s => s.name === 'COLOR');
              const highlight = styleGroup.styles.find(s => s.name === 'HIGHLIGHT');
              if (lineHeight?.value) {
                currentLineHeight[item.layout] = lineHeight.value;
              }
              styleRules[item.layout].push(`
                .${blockClass} .s-${styleGroup.start}-${styleGroup.end} {
                  ${styleGroup.styles.map(s => RichTextConverter.fromRangeStylesToInline(s, exemplary, isScaledToViewport)).join('\n')}
                }
              `);
              const lengthStyles = styleGroup.styles.filter(s => SCALING_STYLES.has(s.name));
              if (isScaledToViewport && lengthStyles.length !== 0) {
                styleRules[item.layout].push(`
                .${RICH_TEXT_LAYOUT_PENDING_CLASS} .${blockClass} .s-${styleGroup.start}-${styleGroup.end} {
                  ${lengthStyles.map(s => RichTextConverter.fromRangeStylesToInline(s, exemplary, false)).join('\n')}
                }
              `);
              }
              if (color?.value || highlight?.value) {
                styleRules[item.layout].push(`
                @supports not (color: oklch(42% 0.3 90 / 1)) {
                  .${blockClass} .s-${styleGroup.start}-${styleGroup.end} {
                    ${color?.value ? `color: ${CntrlColor.parse(color.value).fmt('rgba')};` : ''}
                    ${highlight?.value ? `background-color: ${CntrlColor.parse(highlight.value).fmt('rgba')};` : ''}
                  }
                }
              `);
              }
            }
          }
        }
        const fitAttributes = fit ? { [FIT_BLOCK_ATTRIBUTE]: blockIndex } : {};
        root.push(<Paragraph key={blockClass} className={`${blockClass}${typeClass}`} {...fitAttributes}>{kids}</Paragraph>);
        // each layout shows or hides the paragraph itself
        if (Paragraph !== 'div') paragraphRules.push(`.${blockClass} { margin: 0; }`);
      }
    }
    const styles = [
      ...paragraphRules,
      ...layouts.map(l => `
      ${getLayoutMediaQuery(l.id, layouts)} {
        ${styleRules[l.id].join('\n')}
      }
    `)
    ].join('\n');
    return [
      root,
      styles,
      hasLists ? LIST_STYLES : undefined
    ];
  }

  private serializeRanges(ranges: { start: number; end: number; }[]): string {
    return ranges.map(r => `${r.start},${r.end}`).join(' ');
  }

  private normalizeStyles(styles: RichTextStyle[], entities: RichTextEntity[]): StyleGroup[] | undefined {
    const styleGroups: StyleGroup[] = [];
    const dividers = [...styles, ...entities].reduce((ds, s) => {
      ds.add(s.start);
      ds.add(s.end);
      return ds;
    }, new Set<number>());
    if (dividers.size === 0) return;
    const edges = Array.from(dividers).sort((a, b) => a - b);
    for (let i = 0; i < edges.length - 1; i += 1) {
      const start = edges[i];
      const end = edges[i + 1];
      const applied = styles.filter(s => Math.max(s.start, start) < Math.min(s.end, end));
      if (applied.length === 0) continue;
      styleGroups.push({
        start,
        end,
        styles: applied.map(s => ({ name: s.style, value: s.value }))
      });
    }

    return styleGroups;
  }

  private groupEntities(entities: RichTextEntity[], styleGroups?: StyleGroup[]): EntitiesGroup[] | undefined {
    const entitiesGroups: EntitiesGroup[] = [];
    if (!entities.length && !styleGroups) return;
    if (!styleGroups || styleGroups.length === 0) {
      const dividersSet = entities.reduce((ds, e) => {
        // some entities may have no data, need to filter them out
        // (case with deleting a section/page that was linked to)
        if (!e.hasOwnProperty('data')) return ds;
        ds.add(e.start);
        ds.add(e.end);
        return ds;
      }, new Set<number>([entities[0].start, entities[entities.length - 1].end]));
      const dividers = Array.from(dividersSet).sort((a, b) => a - b);
      for (let i = 0; i < dividers.length - 1; i += 1) {
        const start = dividers[i];
        const end = dividers[i + 1];
        const entity = entities.find(e => e.start === start);
        entitiesGroups.push({
          stylesGroup: [],
          start,
          end,
          ...(entity && { link: entity.data?.url ?? '', target: entity.data?.target ?? '_self', download: entity.data?.download })
        });
      }
      return entitiesGroups;
    }
    if (entities.length === 0) {
      entitiesGroups.push({
        stylesGroup: styleGroups,
        start: styleGroups[0].start,
        end: styleGroups[styleGroups.length - 1].end
      });
      return entitiesGroups;
    }
    const start = entities[0].start < styleGroups[0].start ? entities[0].start : styleGroups[0].start;
    const end = entities[entities.length - 1].end > styleGroups[styleGroups.length - 1].end ? entities[entities.length - 1].end : styleGroups[styleGroups.length - 1].end;
    const entitiesDividers = entities.reduce((ds, e) => {
      if (!e.hasOwnProperty('data')) return ds;
      ds.add(e.start);
      ds.add(e.end);
      return ds;
    }, new Set<number>([start, end]));
    const entityDividers = Array.from(entitiesDividers).sort((a, b) => a - b);

    for (let i = 0; i < entityDividers.length - 1; i += 1) {
      const start = entityDividers[i];
      const end = entityDividers[i + 1];
      const entity = entities.find(e => e.start === start);
      entitiesGroups.push({
        stylesGroup: styleGroups.filter(s => s.start >= start && s.end <= end),
        start,
        end,
        ...(entity && { link: entity.data?.url ?? '', target: entity.data?.target ?? '_self', download: entity.data?.download })
      });
    }

    return entitiesGroups;
  }

  private static fromRangeStylesToInline(draftStyle: Style, exemplary: number, isLayoutDefined: boolean): string {
    const { value, name } = draftStyle;
    const map: Record<string, Record<string, string | undefined>> = {
      COLOR: { color: getResolvedValue(value, name) },
      HIGHLIGHT: { 'background-color': getResolvedValue(value, name) },
      TYPEFACE: { 'font-family': `${getFontFamilyValue(value!)}` },
      FONTSTYLE: value ? { ...FontStyles[value] } : {},
      FONTWEIGHT: { 'font-weight': value },
      FONTSIZE: { 'font-size': getScaledValue(value, exemplary, isLayoutDefined) },
      LINEHEIGHT: { 'line-height': getScaledValue(value, exemplary, isLayoutDefined) },
      LETTERSPACING: { 'letter-spacing': getScaledValue(value, exemplary, isLayoutDefined) },
      WORDSPACING: { 'word-spacing': getScaledValue(value, exemplary, isLayoutDefined) },
      TEXTTRANSFORM: value ? { 'text-transform': value as TextTransform } : { 'text-transform': TextTransform.None },
      VERTICALALIGN: value ? { 'vertical-align': value as VerticalAlign } : { 'vertical-align': VerticalAlign.Unset },
      TEXTDECORATION: { 'text-decoration': value },
      FONTVARIANT: { 'font-variant': value }
    };
    const css = map[name];
    if (!css) {
      return '';
    }
    return Object.entries(css).filter(([, value]) => !!value).map(([prop, value]) => `${prop}: ${value};`).join('\n');
  }
}

function groupBy<I>(items: I[], getKey: (item: I) => PropertyKey): Record<PropertyKey, I[]> {
  const groups: Record<PropertyKey, I[]> = {};
  for (const item of items) {
    const key = getKey(item);
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key]!.push(item);
  }
  return groups;
}

function getScaledValue(value: string | undefined, exemplary: number, isLayoutDefined: boolean): string {
  const ratio = Number.parseFloat(value!);
  return !isLayoutDefined ? `${ratio * 100}vw` : `${ratio * exemplary}px`;
}

function getResolvedValue(value: string | undefined, name: string) {
  if (name !== 'COLOR' && name !== 'HIGHLIGHT') return value;
  return value ? CntrlColor.parse(value).toCss() : value;
}

function fitSymbols(content: string, start: number, end: number, segments: FitSegment[] | undefined): ReactNode {
  if (!segments) return sliceSymbols(content, start, end);
  const nodes: ReactNode[] = [];
  let offset = start;
  for (const segment of segments) {
    const from = Math.max(segment.start, start);
    const to = Math.min(segment.end, end);
    if (from >= to) continue;
    if (offset < from) nodes.push(sliceSymbols(content, offset, from));
    nodes.push(
      <span
        key={from}
        {...{ [FIT_LINE_ATTRIBUTE]: '' }}
        className={to !== segment.end ? undefined : segment.hyphen ? FIT_HYPHEN_CLASS : segment.wrap ? FIT_WRAP_CLASS : undefined}
        style={{
          whiteSpace: 'pre',
          ...(segment.letterSpacing !== undefined ? { letterSpacing: `${segment.letterSpacing}px` } : {}),
          ...(segment.wordSpacing !== undefined ? { wordSpacing: `${segment.wordSpacing}px` } : {})
        }}
      >
        {sliceSymbols(content, from, to)}
      </span>
    );
    offset = to;
  }
  if (offset < end) nodes.push(sliceSymbols(content, offset, end));
  return nodes;
}

function sliceSymbols(text: string, start: number, end: number = Number.NaN): string {
  let startOffset = Number.NaN;
  let endOffset = 0;
  let count = -1;
  for (const ch of text) {
    count += 1;
    if (count === start) {
      startOffset = endOffset;
    }
    if (count === end) break;
    endOffset += ch.length;
  }
  if (isNaN(startOffset)) return '';
  return text.slice(startOffset, endOffset);
}

function getSymbolsCount(input: string): number {
  let count = 0;
  let ch: string;
  for (ch of input) {
    count += 1;
  }
  return count;
}
