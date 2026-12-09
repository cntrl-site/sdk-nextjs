import { act, fireEvent, render } from '@testing-library/react';
import { Layout, Section, StructuredBlockType } from '@cntrl-site/sdk';
import { CntrlContext } from '../../provider/CntrlContext';
import { CntrlSdkContext } from '../../provider/CntrlSdkContext';
import { CustomItemRegistry } from '../../provider/CustomItemRegistry';
import { CustomSectionRegistry } from '../../provider/CustomSectionRegistry';
import { LayoutContext } from '../../provider/LayoutContext';
import { StructuredContent } from './StructuredContent';

// the styles each component writes, drawn where it is for the test to read them
jest.mock('styled-jsx/style', () => ({ __esModule: true, default: ({ children }: { children: string | string[] }) => <style>{children}</style> }));
jest.mock('../ImageLightbox/ImageLightbox', () => ({
  ImageLightbox: ({ images, initialIndex, onClose }: any) => (
    <div data-testid="lightbox" data-index={initialIndex} data-images={images.map((image: any) => image.src).join(' ')} data-alt={images.map((image: any) => image.alt).join(' | ')}>
      <button type="button" onClick={onClose}>close</button>
    </div>
  )
}));
jest.mock('@vimeo/player', () => jest.fn().mockImplementation(() => ({ on: jest.fn(), off: jest.fn(), play: jest.fn(), pause: jest.fn() })));

const layouts: Layout[] = [
  { id: 'desktop', title: 'Desktop', startsWith: 800, exemplary: 1440 },
  { id: 'mobile', title: 'Mobile', startsWith: 0, exemplary: 375 }
];

const textStyles = {
  typeFace: 'Arial',
  fontSize: 0.02,
  lineHeight: 0.03,
  letterSpacing: 0,
  wordSpacing: 0,
  fontWeight: 400,
  fontStyle: 'normal',
  fontVariant: 'normal',
  textTransform: 'none',
  verticalAlign: 'unset',
  textAlign: 'center',
  color: '#000000'
};

const onGrid = { zIndex: 1, paddingTop: 0.01, left: 0.35, width: 0.3, innerPaddingTop: 0.005, innerPaddingBottom: 0.006 };

function block(type: StructuredBlockType, id: string, commonParams: object, layoutParams: object, area: object = onGrid) {
  return {
    id,
    type,
    hidden: {},
    state: {},
    area: { desktop: area, mobile: area },
    layoutParams: { desktop: layoutParams, mobile: layoutParams },
    commonParams
  };
}

const paragraph = (text: string) => ({ text: `${text}\n`, blocks: [{ start: 0, end: text.length, type: 'unstyled', entities: [] }] });

const title = block(StructuredBlockType.RichText, 'title', paragraph('The title'), { ...textStyles, rangeStyles: [] });
const headerImage = block(StructuredBlockType.HeaderImage, 'key-image', { url: 'https://cdn.cntrl.site/key.jpg', altText: 'Key', caption: 'Under the key image' }, { opacity: 1 });
const text = block(StructuredBlockType.RichText, 'text', paragraph('Read the post'), {
  ...textStyles,
  columns: 2,
  columnGap: 0.01,
  hyphens: 'auto',
  rangeStyles: [{ start: 0, end: 4, style: 'FONTSIZE', value: '0.04' }]
});
const quote = block(StructuredBlockType.Quote, 'quote', { ...paragraph('A quote'), kind: 'boxed' }, {
  ...textStyles,
  rangeStyles: [],
  boxBackground: '#EEEEEE',
  boxPaddingTop: 0.02,
  boxPaddingRight: 0.03,
  boxPaddingBottom: 0.02,
  boxPaddingLeft: 0.01,
  boxRadius: 0.01,
  boxRotation: -4
});
const date = block(StructuredBlockType.Date, 'date', { ...paragraph('23 Sep 2026'), date: '2026-09-23', format: 'D MMM YYYY' }, {
  ...textStyles,
  rangeStyles: [{ start: 3, end: 6, style: 'FONTWEIGHT', value: '700' }]
});
const pictures = (urls: string[], altText = '') => urls.map(url => ({ url, altText }));
const gallery = block(StructuredBlockType.Image, 'gallery', {
  images: pictures(['https://cdn.cntrl.site/a.jpg', 'https://cdn.cntrl.site/b.jpg'], 'Two views'),
  caption: 'Seen from the hill'
}, { opacity: 0.8, captionStyles: { ...textStyles, fontSize: 0.01, maxWidth: 0.45, innerPaddingTop: 0.02, innerPaddingBottom: 0.01 } });
const video = block(StructuredBlockType.Video, 'video', { url: 'https://cdn.cntrl.site/clip.mp4', coverUrl: 'https://cdn.cntrl.site/cover.jpg' }, {
  play: 'on-click',
  muted: true,
  controls: false
});
const code = block(StructuredBlockType.Code, 'code', {
  code: 'const a = 1;',
  language: 'typescript',
  theme: 'dracula',
  lines: [[{ content: 'const', color: '#FF79C6', fontStyle: 2 }, { content: ' a = 1;', color: '#F8F8F2' }, { content: ' // gone', color: '#6272A4', fontStyle: 12 }]],
  colors: { background: '#282A36', foreground: '#F8F8F2' }
}, {});
const divider = block(StructuredBlockType.Divider, 'divider', {}, { color: '#C0C0C0' }, { ...onGrid, height: 0.001 });
const tableCells = {
  ...textStyles,
  cellPaddingTop: 0.005,
  cellPaddingBottom: 0.005,
  columns: [{ width: 0.6, paddingLeft: 0.01, paddingRight: 0.01 }, { width: 0.4, paddingLeft: 0.02, paddingRight: 0 }],
  borderColor: '#C0C0C0',
  headingBackground: '#EEEEEE',
  bodyBackground: '#F8F8F8'
};
const cell = (id: string, text: string, styles: object = {}) => ({ id, ...paragraph(text), styles: { desktop: [], mobile: [], ...styles } });
const bold = [{ start: 0, end: 4, style: 'FONTWEIGHT', value: '700' }];
function tableContent(ids: string) {
  return {
    header: [cell(`${ids}-h0`, 'Name', { desktop: bold, mobile: bold }), cell(`${ids}-h1`, 'Price')],
    rows: [[cell(`${ids}-r00`, 'Tea'), cell(`${ids}-r01`, '3')], [cell(`${ids}-r10`, 'Coffee'), cell(`${ids}-r11`, '4')]]
  };
}
const table = block(StructuredBlockType.Table, 'table', { kind: 'cells', ...tableContent('t') }, tableCells);
const vimeo = block(StructuredBlockType.VimeoEmbed, 'vimeo', {
  url: 'https://player.vimeo.com/video/1',
  coverUrl: null,
  ratioLock: true
}, { play: 'auto', controls: true, loop: true, muted: true, pictureInPicture: false, radius: 0.01, blur: 0, opacity: 1 });
const component = block(StructuredBlockType.Component, 'component', { componentId: 'unknown', content: [] }, { parameters: {}, opacity: 1, blur: 0 }, { zIndex: 1, alignment: 'left' });

const header = {
  id: 'header',
  type: StructuredBlockType.Header,
  hidden: {},
  state: {},
  area: { desktop: { zIndex: 2, paddingTop: 0.02 }, mobile: { zIndex: 2 } },
  commonParams: { title: 'title', subtitle: 'subtitle', date: 'header-date', image: 'key-image' },
  layoutParams: {
    desktop: { variant: 'A', order: ['image', 'title', 'subtitle', 'date'], hiddenElements: [], imageFit: 'cover', coverHeight: 0.8 },
    mobile: { variant: 'B', order: ['title', 'image', 'subtitle', 'date'], hiddenElements: ['image'], imageFit: 'original', coverHeight: 1 }
  }
};

const stack = [text, quote, date, gallery, video, code, table, divider, vimeo, component];

function section(withHeader: boolean, type: Section['type'] = 'content-based') {
  return {
    id: 'content',
    items: [],
    position: {},
    minHeight: {},
    color: {},
    hidden: {},
    type,
    structuredContent: [title, headerImage, ...stack],
    structuredContentSettings: { paddingBottom: { desktop: 0.02, mobile: 0.02 }, defaultWidth: { desktop: 0.3, mobile: 0.8 } },
    ...(withHeader && { header })
  } as unknown as Section;
}

function draw(section: Section) {
  const sdk = new CntrlSdkContext(new CustomItemRegistry(), new CustomSectionRegistry());
  sdk.setLayouts(layouts);
  return render(
    <CntrlContext.Provider value={sdk}>
      <LayoutContext.Provider value="desktop">
        <StructuredContent section={section} />
      </LayoutContext.Provider>
    </CntrlContext.Provider>
  );
}

const css = () => [...document.body.querySelectorAll('style')].map(style => style.textContent).join('\n');

describe('StructuredContent', () => {
  it('draws every block of the stack in order', () => {
    const { container } = draw(section(false));
    const items = [...container.querySelectorAll('[class^="structured-block-item-"]')].map(item => item.className.replace('structured-block-item-', ''));
    expect(items).toEqual(['title', 'key-image', ...stack.map(block => block.id)]);
  });

  it('places a block drawn from a preset on the content grid with its inner paddings, and no gap above it whatever its area holds', () => {
    draw(section(false));
    expect(css()).toMatch(/\.structured-block-item-text \{[^}]*margin-top: 0;[^}]*left: 35vw;[^}]*width: 30vw;[^}]*padding-top: 0\.5vw;[^}]*padding-bottom: 0\.6vw;/);
    expect(css()).not.toMatch(/\.structured-block-item-[\w-]+ \{[^}]*margin-top: [1-9]/);
  });

  it('keeps a divider\'s inner paddings around its height, whatever box sizing the site sets', () => {
    draw(section(false));
    expect(css()).toMatch(/\.structured-block-item-divider \{[^}]*height: 0\.1vw;[^}]*padding-top: 0\.5vw;[^}]*padding-bottom: 0\.6vw;[^}]*box-sizing: content-box;/);
  });

  it('keeps the gap above a block of a default section', () => {
    draw(section(false, 'default'));
    expect(css()).toMatch(/\.structured-block-item-text \{[^}]*margin-top: 1vw;/);
    expect(css()).toMatch(/\.structured-block-item-component \{[^}]*align-self: flex-start;/);
  });

  it('draws a text block served as a heading in its tag, without the tag\'s own margins, and other text plainly', () => {
    const heading = block(StructuredBlockType.RichText, 'heading', { ...paragraph('The page'), heading: 'h1' }, { ...textStyles, rangeStyles: [] });
    const { container } = draw({ ...section(false), structuredContent: [heading, text] } as Section);
    expect(container.querySelector('.structured-text-heading')!.tagName).toBe('H1');
    expect(container.querySelector('.structured-text-text')!.tagName).toBe('DIV');
    expect(css()).toMatch(/\.structured-text-heading \{\s*margin: 0;/);
    // a heading takes no paragraphs: its lines are spans drawn as blocks; other text's are paragraphs
    expect([...container.querySelector('.structured-text-heading')!.children].map(line => line.tagName)).toEqual(['SPAN']);
    expect([...container.querySelector('.structured-text-text')!.children].map(line => line.tagName)).toEqual(['P']);
  });

  it('sets text in its styles, its ranges in viewport units', () => {
    const { container } = draw(section(false));
    expect(container.querySelector('.structured-text-text')!.textContent!.trim()).toBe('Read the post');
    expect(css()).toMatch(/\.structured-text-text \{[^}]*font-size: 2vw;[^}]*line-height: 3vw;/);
    expect(css()).toContain('font-size: 4vw');
  });

  it('flows a text block in its columns, the gap between them in viewport units, hyphenating as set; a quote keeps to its box', () => {
    draw(section(false));
    expect(css()).toMatch(/\.structured-text-text \{[^}]*hyphens: auto;[^}]*column-count: 2; column-gap: 1vw; column-fill: balance;/);
    expect(css()).not.toMatch(/\.structured-text-quote \{[^}]*column-count/);
    expect(css()).not.toMatch(/\.structured-text-quote \{[^}]*hyphens/);
  });

  it('draws a quote in its box and a date as the text it reads as', () => {
    const { container } = draw(section(false));
    expect(container.querySelector('.structured-quote-box-quote')!.textContent!.trim()).toBe('A quote');
    expect(css()).toMatch(/\.structured-quote-box-quote \{[^}]*padding: 2vw 3vw 2vw 1vw;[^}]*margin: 0 -3vw 0 -1vw;[^}]*border-radius: 1vw;/);
    expect(css()).toMatch(/\.structured-quote-box-quote \{[^}]*rotate: -4deg;/);
    expect(css()).toMatch(/\.structured-quote-box-quote \{\s*background-color: oklch/);
    expect(container.querySelector('.structured-text-date')!.textContent!.trim()).toBe('23 Sep 2026');
    expect(container.querySelector('.structured-text-quote')!.tagName).toBe('BLOCKQUOTE');
    expect(container.querySelector('.structured-quote-box-quote > p')!.textContent!.trim()).toBe('A quote');
    expect(css()).toMatch(/\.structured-text-quote \{\s*margin: 0;/);
    expect(container.querySelector('.structured-text-date > p')!.textContent!.trim()).toBe('23 Sep 2026');
  });

  it('keeps a text or a quote whose lines a layout fits hidden on that layout until they are, and never a date or a layout that does not fit them', () => {
    const fitted = <B extends { layoutParams: { desktop: object; mobile: object } }>(served: B) => ({
      ...served,
      layoutParams: { desktop: { ...served.layoutParams.desktop, beautify: 'typography' }, mobile: { ...served.layoutParams.mobile, beautify: 'orthography' } }
    });
    draw({ ...section(false), structuredContent: [fitted(text), fitted(quote), fitted(date)] } as unknown as Section);
    const hidden = (id: string) => new RegExp(`\\.structured-text-${id}:not\\(\\[data-rt-fitted\\]\\) \\{\\s*visibility: hidden;`, 'g');
    const desktop = css().split('@media').filter(rule => rule.includes('min-width: 800px')).join('\n');
    for (const id of ['text', 'quote']) {
      expect(desktop).toMatch(hidden(id));
      expect(css().match(hidden(id))).toHaveLength(1);
    }
    expect(css()).not.toMatch(hidden('date'));
    expect(css()).toMatch(/\.structured-text-text \.rt-hyphen::after \{\s*content: "-\\200B";/);
  });

  it('hyphenates a text where its clean up says so, as a text whose typography fitted its lines before always did', () => {
    const cleaned = <B extends { layoutParams: { desktop: object; mobile: object } }>(served: B, desktop: object) => ({
      ...served,
      layoutParams: { ...served.layoutParams, desktop: { ...served.layoutParams.desktop, ...desktop } }
    });
    draw({
      ...section(false),
      structuredContent: [
        cleaned(text, { hyphens: 'none', hyphenate: true }),
        cleaned(date, { beautify: 'typography' }),
        cleaned(quote, { beautify: 'all', hyphenate: false })
      ]
    } as unknown as Section);
    const hyphenated = (id: string) => new RegExp(`\\.structured-text-${id} \\{\\s*hyphens: auto;\\s*-webkit-hyphens: auto;`);
    expect(css()).toMatch(hyphenated('text'));
    expect(css()).toMatch(hyphenated('date'));
    expect(css()).not.toMatch(hyphenated('quote'));
  });

  it('draws a gallery\'s images side by side, its caption under them', () => {
    const { container } = draw(section(false));
    const images = [...container.querySelectorAll<HTMLImageElement>('.structured-gallery-image-gallery')];
    expect(images.map(image => image.alt)).toEqual(['Two views', 'Two views']);
    expect(images.map(image => image.style.flexGrow)).toEqual(['0.5', '0.5']);
    expect(container.querySelector('.structured-caption-gallery')!.textContent).toBe('Seen from the hill');
    expect(css()).toMatch(/\.structured-caption-gallery \{[^}]*width: min\(45vw, 100%\);[^}]*padding-top: 2vw;[^}]*padding-bottom: 1vw;/);
  });

  it('leaves a gallery\'s images as they are while its lightbox is off', () => {
    const { container } = draw(section(false));
    expect(container.querySelector('.structured-gallery-row-gallery button')).toBeNull();
    expect(css()).not.toMatch(/structured-gallery-open-/);
  });

  it('opens a gallery with its lightbox on at the image clicked, on its own images only', () => {
    const withLightbox = { ...gallery, id: 'open', layoutParams: { ...gallery.layoutParams, desktop: { ...gallery.layoutParams.desktop, lightbox: true } } };
    const { container, getByTestId, queryByTestId } = draw({ ...section(false), structuredContent: [gallery, withLightbox] } as Section);
    const buttons = [...container.querySelectorAll<HTMLButtonElement>('.structured-gallery-row-open > button')];
    expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual(['Open image 1 of 2', 'Open image 2 of 2']);
    expect(buttons.map(button => button.disabled)).toEqual([false, false]);
    expect(buttons.map(button => button.style.flexGrow)).toEqual(['0.5', '0.5']);
    expect(buttons.map(button => button.querySelector('img')!.style.flexGrow)).toEqual(['', '']);
    expect(queryByTestId('lightbox')).toBeNull();

    fireEvent.click(buttons[1]);
    const lightbox = getByTestId('lightbox');
    expect(lightbox.dataset).toMatchObject({
      index: '1',
      images: 'https://cdn.cntrl.site/a.jpg https://cdn.cntrl.site/b.jpg',
      alt: 'Two views | Two views'
    });

    fireEvent.click(lightbox.querySelector('button')!);
    expect(queryByTestId('lightbox')).toBeNull();
  });

  it('opens nothing on a layout where the gallery\'s size has no lightbox, its images kept as they are drawn', () => {
    const onMobileOnly = { ...gallery, id: 'open', layoutParams: { ...gallery.layoutParams, mobile: { ...gallery.layoutParams.mobile, lightbox: true } } };
    const { container, queryByTestId } = draw({ ...section(false), structuredContent: [onMobileOnly] } as Section);
    const buttons = [...container.querySelectorAll<HTMLButtonElement>('.structured-gallery-row-open > button')];
    expect(buttons.map(button => button.disabled)).toEqual([true, true]);
    fireEvent.click(buttons[0]);
    expect(queryByTestId('lightbox')).toBeNull();
    expect(css()).toMatch(/\.structured-gallery-open-open:disabled \{\s*cursor: default;/);
  });

  it('zooms an image of a lightbox gallery under the pointer, within its place in the row', () => {
    const withLightbox = { ...gallery, id: 'open', layoutParams: { ...gallery.layoutParams, desktop: { ...gallery.layoutParams.desktop, lightbox: true } } };
    draw({ ...section(false), structuredContent: [withLightbox] } as Section);
    expect(css()).toMatch(/\.structured-gallery-open-open \{[^}]*overflow: hidden;/);
    expect(css()).toMatch(/@media \(hover: hover\) \{\s*\.structured-gallery-open-open:not\(:disabled\):hover > \.structured-gallery-image-open \{\s*transform: scale\(1\.03\);/);
  });

  it('draws no caption an image has switched off, nor one that says nothing', () => {
    const switchedOff = block(StructuredBlockType.Image, 'off', { images: pictures(['https://cdn.cntrl.site/a.jpg']), caption: 'Kept for later', showCaption: false }, { opacity: 1 });
    const blank = block(StructuredBlockType.Image, 'blank', { images: pictures(['https://cdn.cntrl.site/b.jpg']), caption: '  ' }, { opacity: 1 });
    const keyImage = { ...headerImage, commonParams: { ...headerImage.commonParams, showCaption: false } };
    const { container } = draw({ ...section(false), structuredContent: [switchedOff, blank, keyImage] } as Section);
    expect(container.querySelector('.structured-caption-off')).toBeNull();
    expect(container.querySelector('.structured-caption-blank')).toBeNull();
    expect(container.querySelector(`.structured-caption-${keyImage.id}`)).toBeNull();
    expect(container.querySelector('.structured-gallery-image-off')).not.toBeNull();
    expect(container.querySelector(`.structured-header-picture-${keyImage.id}`)).not.toBeNull();
  });

  it('fills a gallery\'s row whatever its images\' proportions, a lone portrait image as wide as the block', () => {
    const portrait = block(StructuredBlockType.Image, 'portrait', { images: pictures(['https://cdn.cntrl.site/p.jpg']), caption: '' }, { opacity: 1 });
    const { container } = draw({ ...section(false), structuredContent: [portrait] } as Section);
    const image = container.querySelector<HTMLImageElement>('.structured-gallery-image-portrait')!;
    Object.defineProperties(image, { complete: { value: true }, naturalWidth: { value: 300 }, naturalHeight: { value: 400 } });
    fireEvent.load(image);
    expect(image.style.flexGrow).toBe('1');
  });

  it('draws code coloured as it comes, in its theme\'s box', () => {
    const { container } = draw(section(false));
    const tokens = [...container.querySelectorAll<HTMLSpanElement>('.structured-code-text-code span')];
    expect(tokens.map(token => [token.textContent, token.style.color, token.style.fontWeight, token.style.textDecoration])).toEqual([
      ['const', 'rgb(255, 121, 198)', 'bold', ''],
      [' a = 1;', 'rgb(248, 248, 242)', '', ''],
      [' // gone', 'rgb(98, 114, 164)', '', 'underline line-through']
    ]);
    expect(css()).toContain('background: #282A36');
  });

  it('draws a table of cells: the heading over its rows, the cells set in its text styles, each column its share of the width and its own paddings', () => {
    const { container } = draw(section(false));
    expect([...container.querySelectorAll('.structured-table-table th')].map(cell => cell.textContent!.trim())).toEqual(['Name', 'Price']);
    expect([...container.querySelectorAll('.structured-table-table td')].map(cell => cell.textContent!.trim())).toEqual(['Tea', '3', 'Coffee', '4']);
    expect(container.querySelectorAll('.structured-table-table col')).toHaveLength(2);
    expect(css()).toMatch(/\.structured-table-table \{[^}]*font-size: 2vw;[^}]*text-align: center;/);
    expect(css()).toMatch(/\.structured-table-table th, \.structured-table-table td \{[^}]*padding-top: 0\.5vw;[^}]*padding-bottom: 0\.5vw;[^}]*border-width: /);
    expect(css()).toMatch(/\.structured-table-table col:nth-child\(1\) \{\s*width: 60%;/);
    expect(css()).toMatch(/\.structured-table-table th:nth-child\(2\), \.structured-table-table td:nth-child\(2\) \{\s*padding-left: 2vw;\s*padding-right: 0vw;/);
    expect(css()).toMatch(/\.structured-table-table th, \.structured-table-table td \{\s*border-color: oklch/);
    expect(css()).toMatch(/\.structured-table-heading-table \{\s*background-color: oklch/);
    expect(css()).toMatch(/\.structured-table-body-table \{\s*background-color: oklch/);
  });

  it('draws a table filling its box on one layout and, on another, as wide as its columns and scrolling sideways inside its box, each column its share of that', () => {
    const scrolled = {
      ...block(StructuredBlockType.Table, 'scrolled', { kind: 'cells', ...tableContent('scrolled') }, tableCells),
      layoutParams: {
        desktop: tableCells,
        mobile: { ...tableCells, sizing: 'scroll', tableWidth: 1.5 }
      }
    };
    draw({ ...section(false), structuredContent: [scrolled] } as Section);
    expect(css()).toMatch(/\.structured-table-scroller-scrolled \{\s*overflow-x: visible;\s*\}\s*\.structured-table-scrolled \{\s*width: 100%;/);
    expect(css()).toMatch(/\.structured-table-scroller-scrolled \{\s*overflow-x: auto;\s*\}\s*\.structured-table-scrolled \{\s*width: 150vw;/);
    expect(css()).toMatch(/\.structured-table-scrolled col:nth-child\(1\) \{\s*width: 60%;/);
    expect(css()).toMatch(/\.structured-table-scrolled col:nth-child\(2\) \{\s*width: 40%;/);
    // set to scroll with no width of its own, it fills its box
    const unsized = { ...scrolled, id: 'unsized', layoutParams: { desktop: { ...tableCells, sizing: 'scroll' }, mobile: tableCells } };
    draw({ ...section(false), structuredContent: [unsized] } as Section);
    expect(css()).not.toMatch(/\.structured-table-scroller-unsized \{\s*overflow-x: auto;/);
  });

  it('draws a table in its box, its sides grown out past the columns the table stays on, filled and rounded', () => {
    const boxed = block(StructuredBlockType.Table, 'boxed', { kind: 'rows', ...tableContent('boxed') }, {
      ...tableCells,
      boxBackground: '#FAFAFA',
      boxPaddingTop: 0.01,
      boxPaddingRight: 0.02,
      boxPaddingBottom: 0.01,
      boxPaddingLeft: 0.02,
      boxRadius: 0.005
    });
    const { container } = draw({ ...section(false), structuredContent: [boxed] } as Section);
    expect(container.querySelector('.structured-table-box-boxed > .structured-table-scroller-boxed > .structured-table-boxed')).not.toBeNull();
    expect(css()).toMatch(/\.structured-table-box-boxed \{[^}]*padding: 1vw 2vw 1vw 2vw;[^}]*margin: 0 -2vw 0 -2vw;[^}]*border-radius: 0\.5vw;/);
    // a box with no turn of its own is drawn upright on every layout, whatever another layout turns it by
    expect(css()).toMatch(/\.structured-table-box-boxed \{[^}]*rotate: none;/);
    expect(css()).toMatch(/\.structured-table-box-boxed \{\s*background-color: oklch/);
  });

  it('sets a cell\'s ranges in their styles, as a text block\'s, and draws a list in a cell with the list styles once', () => {
    const listed = block(StructuredBlockType.Table, 'listed', {
      kind: 'cells',
      header: [cell('l-h0', 'Steps')],
      rows: [[{
        id: 'l-r00',
        text: 'Boil\nPour\n',
        blocks: [{ start: 0, end: 4, type: 'ordered-list-item', entities: [] }, { start: 5, end: 9, type: 'ordered-list-item', entities: [] }],
        styles: { desktop: [], mobile: [] }
      }]]
    }, tableCells);
    const { container } = draw({ ...section(false), structuredContent: [table, listed] } as Section);
    const heading = container.querySelector('.structured-table-table th')!;
    expect(heading.textContent!.trim()).toBe('Name');
    expect(heading.querySelector('[class*="rt_table-t-h0"]')).not.toBeNull();
    expect(css()).toMatch(/rt_table-t-h0[^{]*\{[^}]*font-weight: 700/);
    expect([...container.querySelectorAll('.structured-table-listed td .rt-ordered-list-item')].map(item => item.textContent!.trim())).toEqual(['Boil', 'Pour']);
    expect(css().match(/counter\(cntrl-list\) '\.'/g)).toHaveLength(1);
  });

  it('draws a table of rows with every row plain and the two fills alternating from the first, and one of lines with a line between the rows only', () => {
    const rows = block(StructuredBlockType.Table, 'zebra', { kind: 'rows', ...tableContent('z') }, tableCells);
    const lines = block(StructuredBlockType.Table, 'ruled', { kind: 'lines', ...tableContent('r') }, tableCells);
    const { container } = draw({ ...section(false), structuredContent: [rows, lines] } as Section);
    expect(container.querySelectorAll('.structured-table-zebra th')).toHaveLength(0);
    expect(container.querySelectorAll('.structured-table-zebra td')).toHaveLength(6);
    expect(css()).toMatch(/\.structured-table-zebra thead tr, \.structured-table-zebra tbody tr:nth-child\(even\) \{\s*background-color: oklch/);
    expect(css()).toMatch(/\.structured-table-zebra tbody tr:nth-child\(odd\) \{\s*background-color: oklch/);
    expect(css()).not.toMatch(/\.structured-table-heading-zebra \{/);

    expect(container.querySelectorAll('.structured-table-ruled th')).toHaveLength(2);
    expect(css()).toMatch(/\.structured-table-ruled th, \.structured-table-ruled td \{[^}]*border-width: 0;/);
    expect(css()).toMatch(/\.structured-table-ruled tbody > tr > th, \.structured-table-ruled tbody > tr > td \{\s*border-top-width: /);
    expect(css()).toMatch(/\.structured-table-heading-ruled \{\s*background-color: oklch/);
  });

  it('covers a video played on click until it plays, and fetches no more than its metadata until then', () => {
    const { container } = draw(section(false));
    expect(container.querySelector('video')!.getAttribute('src')).toBe('https://cdn.cntrl.site/clip.mp4');
    expect(container.querySelector('video')!.getAttribute('preload')).toBe('metadata');
    expect(container.querySelector('.structured-video-cover-video')).not.toBeNull();
    expect(container.querySelector('.structured-video-overlay-video')).not.toBeNull();
  });

  it('writes one column out too, so a smaller layout\'s columns stop at the layout set to one', () => {
    const plain = block(StructuredBlockType.RichText, 'plain', paragraph('Plain'), { ...textStyles, rangeStyles: [] });
    draw({ ...section(false), structuredContent: [plain] } as Section);
    expect(css()).toMatch(/\.structured-text-plain \{[^}]*column-count: auto; column-gap: normal;/);
  });

  it('gives each image of a gallery its own alt text, in the row and in the lightbox, an unresolved image\'s going with it', () => {
    const described = block(StructuredBlockType.Image, 'described', {
      images: [
        { url: 'https://cdn.cntrl.site/a.jpg', altText: 'A hand' },
        { url: '', altText: 'Never drawn' },
        { url: 'https://cdn.cntrl.site/c.jpg', altText: 'A vase' }
      ]
    }, { opacity: 1, lightbox: true });
    const { container, getByTestId } = draw({ ...section(false), structuredContent: [gallery, described] } as Section);
    const alts = (id: string) => [...container.querySelectorAll<HTMLImageElement>(`.structured-gallery-image-${id}`)].map(image => image.alt);
    expect(alts('described')).toEqual(['A hand', 'A vase']);
    expect(alts('gallery')).toEqual(['Two views', 'Two views']);

    fireEvent.click(container.querySelector('.structured-gallery-open-described')!);
    expect(getByTestId('lightbox').dataset.alt).toBe('A hand | A vase');
  });

  it('skips a block of a type it does not know, and an image the API could not resolve', () => {
    const later = { ...code, id: 'later', type: 'chart-block' };
    const missing = block(StructuredBlockType.Image, 'missing', { images: pictures(['https://cdn.cntrl.site/a.jpg', '']) }, { opacity: 1 });
    const { container } = draw({ ...section(false), structuredContent: [text, later, missing] } as Section);
    const skipped = container.querySelector('.structured-block-item-later')!;
    expect([...skipped.children].filter(child => child.tagName !== 'STYLE')).toHaveLength(0);
    expect(container.querySelectorAll('.structured-gallery-image-missing')).toHaveLength(1);
  });

  it('draws the header first, with its elements left out of the stack', () => {
    const { container } = draw(section(true));
    const content = container.firstElementChild!;
    expect(content.firstElementChild!.className).toBe('structured-header-header');
    expect(container.querySelectorAll('.structured-text-title')).toHaveLength(1);
    const items = [...container.querySelectorAll('[class^="structured-block-item-"]')].map(item => item.className.replace('structured-block-item-', ''));
    expect(items).toEqual(stack.map(block => block.id));
  });

  it('arranges the header by the variant of each layout', () => {
    draw(section(true));
    // desktop, variant A: the key image covers the header, the text on its bottom edge, no caption
    expect(css()).toMatch(/@media \(min-width: 800px\) \{[\s\S]*\.structured-header-header \{[^}]*height: 80svh;/);
    expect(css()).toMatch(/\.structured-header-stack-header \{[^}]*position: absolute;/);
    expect(css()).toMatch(/\.structured-header-element-key-image \.structured-caption-key-image \{\s*display: none;/);
    // mobile, variant B: the elements flow in its order, the image hidden there; the caption and the
    // cover sizing written back, so they end where the variant does
    expect(css()).toMatch(/\.structured-header-stack-header \{\s*display: contents;/);
    expect(css()).toMatch(/\.structured-header-element-key-image \{\s*display: none;/);
    expect(css()).toMatch(/\.structured-header-element-key-image \.structured-caption-key-image \{\s*display: block;/);
    expect(css()).toMatch(/\.structured-header-element-key-image \.structured-header-picture-key-image \{\s*object-fit: fill;/);
  });

  it('stacks the header\'s elements by their own z-indexes on each layout, so its text can go under its image', () => {
    const under = { ...title, area: { desktop: { ...onGrid, zIndex: 3 }, mobile: { ...onGrid, zIndex: 7 } } };
    const keyImage = { ...headerImage, area: { desktop: { ...onGrid, zIndex: 5 }, mobile: { ...onGrid, zIndex: 5 } } };
    draw({ ...section(true), structuredContent: [under, keyImage, ...stack] } as unknown as Section);
    expect(css()).toMatch(/@media \(min-width: 800px\) \{[\s\S]*\.structured-header-element-title \{[^}]*z-index: 3;/);
    expect(css()).toMatch(/\.structured-header-element-title \{[^}]*z-index: 7;/);
    expect(css()).toMatch(/\.structured-header-element-key-image \{[^}]*z-index: 5;/);
  });

  it('keeps a sticky key image still on the screen, as a fixed section background, on the layouts that stick it', () => {
    const sticky = { ...header, layoutParams: { ...header.layoutParams, desktop: { ...header.layoutParams.desktop, stickyImage: true } } };
    const { container } = draw({ ...section(true), header: sticky } as unknown as Section);
    const frame = container.querySelector<HTMLElement>('.structured-header-pin-frame-key-image');
    expect(frame?.style.backgroundImage).toContain('https://cdn.cntrl.site/key.jpg');
    expect(css()).toMatch(/\.structured-header-pin-frame-key-image \{[^}]*position: sticky;[^}]*top: 100vh;[^}]*height: 100vh;/);
    // desktop sticks its covering image, which only sizes the header now; mobile, in variant B, draws it as it is
    expect(css()).toMatch(/@media \(min-width: 800px\) \{[\s\S]*\.structured-header-pin-key-image \{\s*display: block;[\s\S]*background-size: cover;/);
    expect(css()).toMatch(/\.structured-header-picture-key-image \{[^}]*visibility: hidden;/);
    expect(css()).toMatch(/\.structured-header-pin-key-image \{\s*display: none;/);
  });

  describe('a key image fading on scroll', () => {
    const fading = { ...header, layoutParams: { ...header.layoutParams, desktop: { ...header.layoutParams.desktop, fadeOnScroll: true } } };
    let frames: FrameRequestCallback[];
    const { requestAnimationFrame, cancelAnimationFrame } = window;

    beforeEach(() => {
      frames = [];
      window.requestAnimationFrame = callback => frames.push(callback);
      window.cancelAnimationFrame = () => {};
      (window as { ResizeObserver?: unknown }).ResizeObserver = class { observe() {} disconnect() {} };
    });

    afterEach(() => {
      Object.assign(window, { requestAnimationFrame, cancelAnimationFrame });
      delete (window as { ResizeObserver?: unknown }).ResizeObserver;
    });

    const scrolled = (element: HTMLElement, top: number, bottom: number) => {
      element.getBoundingClientRect = () => ({ top, bottom }) as DOMRect;
      window.dispatchEvent(new Event('scroll'));
      frames.splice(0).forEach(frame => frame(0));
      return element.style.getPropertyValue('--cntrl-scroll-fade');
    };

    it('zooms it inside its box and fades it on the layouts that fade it, and draws it still on the others', () => {
      draw({ ...section(true), header: fading } as unknown as Section);
      // desktop, variant A: whichever picture shows, the image's own or its sticky copy
      expect(css()).toMatch(/@media \(min-width: 800px\) \{[\s\S]*\.structured-header-element-key-image \{[^}]*overflow: clip; opacity: calc\(1 - var\(--cntrl-scroll-fade, 0\)\);/);
      expect(css()).toMatch(/\.structured-header-element-key-image \.structured-header-image-key-image,\s*\.structured-header-pin-frame-key-image \{\s*transform: scale\(calc\(1 \+ 0\.15 \* var\(--cntrl-scroll-fade, 0\)\)\);/);
      // mobile, variant B: written back, so the fade ends where the layout does
      expect(css()).toMatch(/\.structured-header-element-key-image \{[^}]*overflow: visible; opacity: 1;/);
      expect(css()).toMatch(/\.structured-header-pin-frame-key-image \{\s*transform: none;/);
    });

    it('fills the header behind its key image on the layouts that fade it, and leaves it clear on the others', () => {
      const fill = 'oklch(0.9 0.02 80 / 1)';
      const layoutCss = (layoutParams: object) => {
        const { unmount } = draw({ ...section(true), header: { ...header, layoutParams } } as unknown as Section);
        // the header's own styles: the smallest layout's bare, each larger one's in a query of its own
        const headerCss = [...document.body.querySelectorAll('style')].map(style => style.textContent ?? '').find(text => text.includes('.structured-header-stack-header')) ?? '';
        const rules = headerCss.split('@media').filter(rule => rule.includes('.structured-header-header {'));
        unmount();
        return {
          desktop: rules.find(rule => rule.startsWith(' (min-width: 800px)')) ?? '',
          mobile: rules.find(rule => !rule.startsWith(' (min-width')) ?? ''
        };
      };
      // desktop fades its variant A image, mobile draws variant B: the fill is desktop's alone
      const fading = layoutCss({
        desktop: { ...header.layoutParams.desktop, fadeOnScroll: true, background: fill },
        mobile: { ...header.layoutParams.mobile, fadeOnScroll: true, background: fill }
      });
      expect(fading.desktop).toMatch(/\.structured-header-header \{\s*background-color: oklch\(/);
      expect(fading.mobile).toMatch(/\.structured-header-header \{[^}]*background-color: transparent;/);
      expect(fading.mobile).not.toMatch(/background-color: oklch/);
      // a fill kept from before the image stopped fading is not drawn
      const still = layoutCss({ ...header.layoutParams, desktop: { ...header.layoutParams.desktop, background: fill } });
      expect(still.desktop).not.toMatch(/background-color: oklch/);
    });

    it('fades it from the first pixel scrolled off the screen\'s top, all the way once it is gone, and back as the page scrolls back', () => {
      const { container } = draw({ ...section(true), header: fading } as unknown as Section);
      const element = container.querySelector<HTMLElement>('.structured-header-element-key-image')!;
      expect(scrolled(element, 0, 600)).toBe('0');
      expect(Number(scrolled(element, -300, 300))).toBeCloseTo(0.5);
      expect(scrolled(element, -700, -100)).toBe('1');
      expect(scrolled(element, 0, 600)).toBe('0');
    });

    it('leaves a key image no layout fades alone', () => {
      const { container } = draw(section(true));
      const element = container.querySelector<HTMLElement>('.structured-header-element-key-image')!;
      expect(scrolled(element, -500, 100)).toBe('');
      expect(css()).not.toMatch(/overflow: clip; opacity: calc/);
    });
  });

  it('draws a key image no layout sticks as it is', () => {
    draw(section(true));
    expect(css()).not.toMatch(/\.structured-header-pin-key-image \{\s*display: block;/);
    expect(css()).not.toMatch(/visibility: hidden;/);
  });

  it('keeps the gap above the header a block of the stack has, on the layout that sets one', () => {
    draw(section(true));
    expect(css()).toMatch(/@media \(min-width: 800px\) \{[\s\S]*\.structured-header-header \{[^}]*margin-top: 2vw;/);
    expect(css()).toMatch(/\.structured-header-header \{[^}]*margin-top: 0;/);
  });

  it('puts an element an older header never ordered last', () => {
    const unordered = { ...header, layoutParams: { ...header.layoutParams, mobile: { ...header.layoutParams.mobile, order: ['image', 'subtitle', 'date'] } } };
    draw({ ...section(true), header: unordered } as unknown as Section);
    expect(css()).toMatch(/\.structured-header-element-title \{[^}]*order: 3;/);
  });

  it('rounds a gallery\'s images by the radius of each layout, a lightbox\'s buttons with them', () => {
    const round = { ...gallery, id: 'round', layoutParams: { ...gallery.layoutParams, desktop: { ...gallery.layoutParams.desktop, radius: 0.01 } } };
    const opening = { ...round, id: 'opening', layoutParams: { ...round.layoutParams, desktop: { ...round.layoutParams.desktop, lightbox: true } } };
    draw({ ...section(false), structuredContent: [round, opening] } as Section);
    expect(css()).toMatch(/\.structured-gallery-image-round \{\s*border-radius: 1vw;/);
    expect(css()).toMatch(/\.structured-gallery-image-round \{\s*border-radius: 0vw;/);
    expect(css()).toMatch(/\.structured-gallery-image-opening, \.structured-gallery-open-opening \{\s*border-radius: 1vw;/);
  });

  describe('scroll animation', () => {
    const animated = block(StructuredBlockType.RichText, 'animated', paragraph('Comes in'), { ...textStyles, rangeStyles: [] }, { ...onGrid, animation: { fade: true, slide: true } });
    const fading = block(StructuredBlockType.RichText, 'fading', paragraph('Fades in'), { ...textStyles, rangeStyles: [] }, { ...onGrid, animation: { fade: true, slide: false } });
    const drawAnimated = () => draw({ ...section(false), structuredContent: [animated, fading, text] } as Section);
    const item = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.structured-block-item-${id}`)!;

    afterEach(() => {
      delete (window as any).IntersectionObserver;
    });

    it('starts an animated block hidden as its animation says, and leaves any other block as it is', () => {
      drawAnimated();
      const motionWelcome = /@media \(scripting: enabled\) and \(prefers-reduced-motion: no-preference\) \{\s*/;
      expect(css()).toMatch(new RegExp(motionWelcome.source + /\.structured-block-item-animated \{\s*opacity: 0;\s*transform: translateY\(20px\);/.source));
      expect(css()).toMatch(new RegExp(motionWelcome.source + /\.structured-block-item-fading \{\s*opacity: 0;\s*transform: none;/.source));
      expect(css()).not.toMatch(/\.structured-block-item-text \{[^}]*opacity/);
      expect(css()).not.toMatch(/\.structured-block-item-text\[data-block-animation/);
      expect(css()).toMatch(/\.structured-block-item-animated\[data-block-animation="shown"\] \{\s*transition: opacity 1000ms ease, transform 700ms ease;/);
    });

    it('shows an animated block still where the browser cannot tell when it comes into view', () => {
      const { container } = drawAnimated();
      expect(item(container, 'animated').dataset.blockAnimation).toBe('still');
      expect(item(container, 'text').dataset.blockAnimation).toBeUndefined();
    });

    it('plays a block coming up onto the screen, shows one coming down onto it still, and hides one gone below it to play again', () => {
      let onCrossing: IntersectionObserverCallback = () => {};
      (window as any).IntersectionObserver = jest.fn((callback: IntersectionObserverCallback) => {
        onCrossing = callback;
        return { observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() };
      });
      const { container } = drawAnimated();
      const element = item(container, 'animated');
      const cross = (isIntersecting: boolean, top: number) => act(() => {
        onCrossing([{ target: element, isIntersecting, boundingClientRect: { top } } as unknown as IntersectionObserverEntry], {} as IntersectionObserver);
      });
      expect(element.dataset.blockAnimation).toBeUndefined();
      cross(true, 400);
      expect(element.dataset.blockAnimation).toBe('shown');
      cross(false, 2000);
      expect(element.dataset.blockAnimation).toBeUndefined();
      cross(true, -50);
      expect(element.dataset.blockAnimation).toBe('still');
    });
  });
});
