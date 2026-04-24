import { TRPCError } from '@trpc/server';
import ogs from 'open-graph-scraper';
import * as cheerio from 'cheerio';

function cleanHtmlContent(html: string): string {
  const $ = cheerio.load(html);

  // Remove script and style elements
  $('script, style').remove();

  // Get text content from body
  const content = $('body').text();

  // Clean up the text
  return content
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .replace(/\n+/g, '\n') // Replace multiple newlines with single newline
    .trim(); // Remove leading/trailing whitespace
}

export async function scrapeWebsite(url: string) {
  try {
    const { result, html } = await ogs({ url });
    const cleanContent = html ? cleanHtmlContent(html) : '';

    return {
      title: result.ogTitle ?? result.twitterTitle ?? '',
      text: result.ogDescription ?? result.twitterDescription ?? '',
      html: html ?? '',
      cleanContent,
    };
  } catch (_error) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Failed to scrape URL. Please make sure the URL is accessible.',
    });
  }
}
