import { render } from '@testing-library/react';
import { Layout, TextAlign } from '@cntrl-site/sdk';
import { RICH_TEXT_LAYOUT_PENDING_CLASS, RichTextConverter, RichTextSource } from './RichTextConverter';

const layouts: Layout[] = [{ id: 'desktop', title: 'Desktop', startsWith: 800, exemplary: 1440 }];

function text(blocks: { text: string; type?: string }[], rangeStyles = [{ start: 0, end: 4, style: 'FONTSIZE', value: '0.02' }]): RichTextSource {
  let offset = 0;
  const richTextBlocks = blocks.map(({ text, type = 'unstyled' }) => {
    const block = { start: offset, end: offset + text.length, type, entities: [] };
    offset += text.length + 1;
    return block;
  });
  return {
    id: 'text',
    commonParams: { text: blocks.map(block => `${block.text}\n`).join(''), blocks: richTextBlocks },
    layoutParams: { desktop: { rangeStyles, textAlign: TextAlign.Left } }
  };
}

describe('RichTextConverter', () => {
  const converter = new RichTextConverter();

  it('sizes an item\'s ranges in pixels of the exemplary, in viewport units while the layout is not known', () => {
    const [, styles] = converter.toHtml(text([{ text: 'Read on' }]), layouts);
    expect(styles).toContain('font-size: 28.8px');
    expect(styles).toContain(`.${RICH_TEXT_LAYOUT_PENDING_CLASS}`);
  });

  it('sizes the ranges of text in the page\'s flow in viewport units throughout', () => {
    const [, styles] = converter.toHtml(text([{ text: 'Read on' }]), layouts, { isScaledToViewport: false });
    expect(styles).toContain('font-size: 2vw');
    expect(styles).not.toMatch(/font-size: [\d.]+px/);
    expect(styles).not.toContain(RICH_TEXT_LAYOUT_PENDING_CLASS);
  });

  it('draws list items with their markers, a numbered run restarting after anything else, the list styles apart for the page to hold once', () => {
    const [content, styles, listStyles] = converter.toHtml(text([
      { text: 'Intro' },
      { text: 'One', type: 'ordered-list-item' },
      { text: 'Two', type: 'ordered-list-item' },
      { text: 'Dot', type: 'unordered-list-item' }
    ], []), layouts, { isScaledToViewport: false });
    const { container } = render(<>{content}</>);
    expect([...container.children].map(child => child.className.split(' ')[1])).toEqual([
      'rt-paragraph',
      'rt-ordered-list-item',
      'rt-ordered-list-item',
      'rt-unordered-list-item'
    ]);
    expect(listStyles).toContain('counter-increment: cntrl-list');
    expect(listStyles).toContain('content: \'•\'');
    expect(styles).not.toContain('cntrl-list');
    expect(converter.toHtml(text([{ text: 'Plain' }]), layouts)[2]).toBeUndefined();
  });

  it('draws a highlighted range on its colour, with an rgba fallback where oklch is not supported', () => {
    const [, styles] = converter.toHtml(text([{ text: 'Read on' }], [{ start: 0, end: 4, style: 'HIGHLIGHT', value: '#FFFF00' }]), layouts);
    expect(styles).toMatch(/\.s-0-4 \{\s*background-color: [^;]+;/);
    expect(styles).toContain('background-color: rgba(255, 255, 0, 1)');
  });

  it('keeps an empty line a line tall, in a text never typed into as well, and a one-letter last line its letter', () => {
    const untyped: RichTextSource = {
      id: 'text',
      commonParams: { text: '', blocks: [{ start: 0, end: 0, type: 'unstyled', entities: [] }] },
      layoutParams: { desktop: { rangeStyles: [], textAlign: TextAlign.Left } }
    };
    const emptied = text([{ text: '' }], []);
    for (const source of [untyped, emptied]) {
      const { container } = render(<>{converter.toHtml(source, layouts)[0]}</>);
      expect(container.innerHTML).toBe('<div class="rt_text_br_0"><br></div>');
    }
    const unterminated: RichTextSource = {
      id: 'text',
      commonParams: { text: 'a', blocks: [{ start: 0, end: 1, type: 'unstyled', entities: [] }] },
      layoutParams: { desktop: { rangeStyles: [], textAlign: TextAlign.Left } }
    };
    const { container } = render(<>{converter.toHtml(unterminated, layouts)[0]}</>);
    expect(container.textContent).toBe('a');
  });

  it('draws each paragraph in the element asked for, without its margins, a span as a block; a div unless asked', () => {
    const source = text([{ text: 'Read on' }, { text: '' }]);
    const [paragraphs, paragraphStyles] = converter.toHtml(source, layouts, { paragraphTag: 'p' });
    const { container } = render(<>{paragraphs}</>);
    expect([...container.children].map(child => child.tagName)).toEqual(['P', 'P']);
    expect(paragraphStyles).toMatch(/\.rt_text-b0_1 \{ margin: 0; \}/);
    expect(paragraphStyles).toMatch(/\.rt_text_br_1 \{ display: block; margin: 0; \}/);

    const [lines, lineStyles] = converter.toHtml(source, layouts, { paragraphTag: 'span' });
    expect([...render(<>{lines}</>).container.children].map(child => child.tagName)).toEqual(['SPAN', 'SPAN']);
    expect(lineStyles).toMatch(/\.rt_text_br_1 \{ display: block; margin: 0; \}/);

    const [divs, divStyles] = converter.toHtml(source, layouts);
    expect([...render(<>{divs}</>).container.children].map(child => child.tagName)).toEqual(['DIV', 'DIV']);
    expect(divStyles).not.toContain('margin: 0');
  });

  it('draws fitted lines each on one row with their own spacing, across the text\'s ranges, the space between lines left as it is', () => {
    const source = text([{ text: 'Read on 😀 hyphenation' }, { text: 'Next' }]);
    const [unfitted] = converter.toHtml(source, layouts);
    expect(render(<>{unfitted}</>).container.querySelector('[data-rt-block]')).toBeNull();

    const [content] = converter.toHtml(source, layouts, {
      fit: {
        0: [
          { start: 0, end: 4, letterSpacing: 1.5 },
          { start: 4, end: 9, letterSpacing: 1.5, wordSpacing: 2 },
          { start: 10, end: 16, hyphen: true },
          { start: 16, end: 21 }
        ]
      }
    });
    const { container } = render(<>{content}</>);
    const [first, second] = [...container.children] as HTMLElement[];
    expect(first.getAttribute('data-rt-block')).toBe('0');
    expect(second.getAttribute('data-rt-block')).toBe('1');
    expect(second.querySelector('[data-rt-line]')).toBeNull();
    const lines = [...first.querySelectorAll<HTMLElement>('[data-rt-line]')];
    expect(lines.map(line => line.textContent)).toEqual(['Read', ' on 😀', 'hyphen', 'ation']);
    expect(lines.every(line => line.style.whiteSpace === 'pre')).toBe(true);
    expect(lines[0].style.letterSpacing).toBe('1.5px');
    expect(lines[1].style.wordSpacing).toBe('2px');
    expect(lines[0].parentElement!.className).toBe('s-0-4');
    expect(lines.map(line => line.className)).toEqual(['', '', 'rt-hyphen', '']);
    expect(first.textContent).toBe('Read on 😀 hyphenation\n');
  });

  it('lets lines wrap after a segment marked to wrap, inside a word or at a non-breaking space', () => {
    const source = text([{ text: '12345 a\u00A0b' }]);
    const [content] = converter.toHtml(source, layouts, {
      fit: {
        0: [
          { start: 0, end: 3, wrap: true },
          { start: 3, end: 5 },
          { start: 6, end: 7 },
          { start: 7, end: 8, wrap: true },
          { start: 8, end: 9 }
        ]
      }
    });
    const { container } = render(<>{content}</>);
    const wrapped = [...container.querySelectorAll<HTMLElement>('[data-rt-line].rt-wrap')];
    expect(wrapped.map(line => line.textContent)).toEqual(['123', '\u00A0']);
    expect(container.textContent).toBe('12345 a\u00A0b\n');
  });

  it('leaves text without lists as it was', () => {
    const [content, styles] = converter.toHtml(text([{ text: 'Plain' }]), layouts);
    const { container } = render(<>{content}</>);
    expect(container.firstElementChild!.className).not.toContain('rt-paragraph');
    expect(styles).not.toContain('cntrl-list');
  });
  it('renders rich text links to pages with a trailing slash and leaves external ones alone', () => {
    const source: RichTextSource = {
      id: 'text',
      commonParams: {
        text: 'About Shop\n',
        blocks: [{
          start: 0,
          end: 10,
          type: 'unstyled',
          entities: [
            { start: 0, end: 5, type: 'LINK', data: { url: '/about', target: '_self' } },
            { start: 6, end: 10, type: 'LINK', data: { url: 'https://example.com/shop', target: '_blank' } }
          ]
        }]
      },
      layoutParams: { desktop: { rangeStyles: [], textAlign: TextAlign.Left } }
    } as unknown as RichTextSource;
    const [content] = converter.toHtml(source, layouts);
    const { container } = render(<>{content}</>);
    const hrefs = [...container.querySelectorAll('a')].map(anchor => anchor.getAttribute('href'));
    expect(hrefs).toEqual(['/about/', 'https://example.com/shop']);
  });
});
