/* eslint-disable @typescript-eslint/no-explicit-any */
vi.mock('open-graph-scraper');

import ogs from 'open-graph-scraper';

import { scrapeWebsite } from '~/utils/demo/posts.server';

describe('scrapeWebsite', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns scraped title, text, html, and cleanContent', async () => {
    vi.mocked(ogs).mockResolvedValue({
      result: { ogTitle: 'Test Page', ogDescription: 'A test description' },
      html: '<html><body><p>Test content</p></body></html>',
    } as any);

    const result = await scrapeWebsite('https://example.com');

    expect(result.title).toBe('Test Page');
    expect(result.text).toBe('A test description');
    expect(result.html).toBe('<html><body><p>Test content</p></body></html>');
    expect(result.cleanContent).toContain('Test content');
  });

  it('falls back to twitterTitle when ogTitle is absent', async () => {
    vi.mocked(ogs).mockResolvedValue({
      result: {
        twitterTitle: 'Twitter Title',
        twitterDescription: 'Twitter desc',
      },
      html: '',
    } as any);

    const result = await scrapeWebsite('https://example.com');

    expect(result.title).toBe('Twitter Title');
    expect(result.text).toBe('Twitter desc');
  });

  it('returns empty strings when no metadata or html', async () => {
    vi.mocked(ogs).mockResolvedValue({
      result: {},
      html: '',
    } as any);

    const result = await scrapeWebsite('https://example.com');

    expect(result.title).toBe('');
    expect(result.text).toBe('');
    expect(result.cleanContent).toBe('');
  });

  it('strips <script> and <style> tags from cleanContent', async () => {
    vi.mocked(ogs).mockResolvedValue({
      result: {},
      html: '<html><body><script>alert("xss")</script><p>Safe text</p><style>.x{}</style></body></html>',
    } as any);

    const result = await scrapeWebsite('https://example.com');

    expect(result.cleanContent).not.toContain('alert');
    expect(result.cleanContent).not.toContain('.x{}');
    expect(result.cleanContent).toContain('Safe text');
  });

  it('collapses whitespace in cleanContent', async () => {
    vi.mocked(ogs).mockResolvedValue({
      result: {},
      html: '<html><body><p>Hello    World</p></body></html>',
    } as any);

    const result = await scrapeWebsite('https://example.com');

    expect(result.cleanContent).toBe('Hello World');
  });

  it('throws a TRPCError with BAD_REQUEST when scraping fails', async () => {
    vi.mocked(ogs).mockRejectedValue(new Error('Network error'));

    await expect(scrapeWebsite('https://example.com')).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: expect.stringContaining('Failed to scrape URL'),
    });
  });
});
