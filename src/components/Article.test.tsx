import { render } from '@testing-library/react';
import { Article as TArticle, Layout, Section, SectionHeightMode } from '@cntrl-site/sdk';
import { CntrlContext } from '../provider/CntrlContext';
import { CntrlSdkContext } from '../provider/CntrlSdkContext';
import { CustomItemRegistry } from '../provider/CustomItemRegistry';
import { CustomSectionRegistry } from '../provider/CustomSectionRegistry';
import { Article } from './Article';

jest.mock('styled-jsx/style', () => ({ __esModule: true, default: ({ children }: { children: string | string[] }) => <style>{children}</style> }));
// jsdom measures nothing, so a section's height is never observed
global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const layouts: Layout[] = [
  { id: 'desktop', title: 'Desktop', startsWith: 800, exemplary: 1440 },
  { id: 'mobile', title: 'Mobile', startsWith: 0, exemplary: 375 }
];

function section(id: string, type: Section['type'], zIndex?: Record<string, number>): Section {
  return {
    id,
    type,
    ...(zIndex ? { zIndex } : {}),
    items: [],
    minHeight: Object.fromEntries(layouts.map(layout => [layout.id, { mode: SectionHeightMode.ControlUnits, units: 0.5 }])),
    color: {},
    hidden: {},
    structuredContent: [],
    structuredContentSettings: { paddingBottom: {}, defaultWidth: {} }
  } as unknown as Section;
}

function draw(sections: Section[]) {
  const sdk = new CntrlSdkContext(new CustomItemRegistry(), new CustomSectionRegistry());
  sdk.setLayouts(layouts);
  const article: TArticle = { id: 'article', sections, interactions: {} };
  return render(
    <CntrlContext.Provider value={sdk}>
      <Article article={article} sectionData={{}} />
    </CntrlContext.Provider>
  );
}

const tagOf = (container: HTMLElement, id: string) => container.querySelector(`.section-${id}`)?.tagName;

describe('Article', () => {
  it('draws its first content-based section as the page\'s main content, any other as a section, the rest as they were', () => {
    const { container } = draw([section('intro', 'default'), section('post', 'content-based'), section('more', 'content-based')]);
    expect(tagOf(container, 'intro')).toBe('DIV');
    expect(tagOf(container, 'post')).toBe('MAIN');
    expect(tagOf(container, 'more')).toBe('SECTION');
    expect(container.querySelectorAll('main')).toHaveLength(1);
  });

  it('stacks sections from the first one down when the API sends no z-indexes', () => {
    const { container } = draw([section('a', 'default'), section('b', 'default')]);
    expect((container.querySelector('.section-a') as HTMLElement).style.zIndex).toBe('2');
    expect((container.querySelector('.section-b') as HTMLElement).style.zIndex).toBe('1');
  });

  it('stacks sections by the z-index the API sends for each layout', () => {
    const { container } = draw([section('a', 'default', { desktop: 1, mobile: 2 }), section('b', 'default', { desktop: 2, mobile: 1 })]);
    expect((container.querySelector('.section-a') as HTMLElement).style.zIndex).toBe('');
    const css = [...document.querySelectorAll('style')].map(style => style.textContent).join('\n');
    expect(css).toMatch(/@media \(min-width: 800px\) \{\s*\.section-a \{[^}]*z-index: 1;/);
    expect(css).toMatch(/^\s*\.section-a \{[^}]*z-index: 2;/m);
  });
});
