import { withTrailingSlash } from './withTrailingSlash';

describe('withTrailingSlash', () => {
  it.each([
    ['/about', '/about/'],
    ['/01k4earrr3my7ffxfb9d4yry2s', '/01k4earrr3my7ffxfb9d4yry2s/'],
    ['/work/project', '/work/project/'],
    ['/about?ref=nav', '/about/?ref=nav'],
    ['/about#team', '/about/#team'],
    ['/about?ref=nav#team', '/about/?ref=nav#team'],
    ['/caf%C3%A9', '/caf%C3%A9/'],
  ])('adds the slash to the internal path %s', (input, expected) => {
    expect(withTrailingSlash(input)).toBe(expected);
  });

  it.each([
    '/',
    '/about/',
    '/about/?ref=nav',
    '/about/#team',
    '/files/brochure.pdf',
    '/sitemap.xml?x=1',
    '#contact',
    '?page=2',
    'https://example.com/about',
    'http://example.com',
    '//example.com/about',
    '/\\example.com',
    'mailto:hi@example.com',
    'tel:+123456',
    './about',
    'about',
    '',
  ])('leaves %s unchanged', (input) => {
    expect(withTrailingSlash(input)).toBe(input);
  });
});
