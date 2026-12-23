import { render } from '@testing-library/react';
import { LinkWrapper } from './LinkWrapper';

function hrefOf(url: string, download?: string): string | null {
  const { container } = render(<LinkWrapper url={url} download={download}><span>link</span></LinkWrapper>);
  return container.querySelector('a')!.getAttribute('href');
}

describe('LinkWrapper', () => {
  it('renders internal page links with a trailing slash', () => {
    expect(hrefOf('/about')).toBe('/about/');
    expect(hrefOf('/01k4earrr3my7ffxfb9d4yry2s')).toBe('/01k4earrr3my7ffxfb9d4yry2s/');
    expect(hrefOf('/about#team')).toBe('/about/#team');
    expect(hrefOf('/')).toBe('/');
  });

  it('leaves external, anchor, scheme and file links alone', () => {
    expect(hrefOf('https://example.com/about')).toBe('https://example.com/about');
    expect(hrefOf('example.com/about')).toBe('//example.com/about');
    expect(hrefOf('#team')).toBe('#team');
    expect(hrefOf('mailto:hi@example.com')).toBe('mailto:hi@example.com');
    expect(hrefOf('tel:+123456')).toBe('tel:+123456');
    expect(hrefOf('/files/brochure.pdf', 'brochure.pdf')).toBe('/files/brochure.pdf');
  });
});
