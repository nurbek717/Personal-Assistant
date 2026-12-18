import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { prisma } from '../lib/prisma.js';

const CACHE_TTL_MS = 30 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_FEED_LENGTH = 2_000_000;
const MAX_ITEMS = 20;

type NewsRecord = {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: Date | null;
  isSample: boolean;
  fetchedAt: Date;
};

type NewsItemInput = Omit<NewsRecord, 'id' | 'fetchedAt' | 'isSample'>;
type SourceStatus = 'live' | 'cache' | 'sample';

type NewsResult = {
  items: NewsRecord[];
  sourceStatus: SourceStatus;
  source: string | null;
  fetchedAt: Date | null;
};

type FeedItem = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  trimValues: true,
});

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function asList(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function readText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  const record = asRecord(value);
  if (!record) return '';
  return readText(record['#text'] ?? record['__cdata'] ?? record['#cdata-section']);
}

function readLink(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  const links = asList(value).map(asRecord).filter((item): item is Record<string, unknown> => item !== null);
  const preferred = links.find((item) => item['@_rel'] === 'alternate') ?? links[0];
  return readText(preferred?.['@_href'] ?? preferred?.href ?? preferred?.['#text']);
}

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function parsePublishedAt(value: unknown): Date | null {
  const text = readText(value);
  if (!text) return null;
  const timestamp = Date.parse(text);
  return Number.isNaN(timestamp) ? null : new Date(timestamp);
}

function cleanTitle(value: unknown): string {
  return readText(value)
    .replace(/<[^>]*>/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
    .slice(0, 500);
}

function parseFeed(xml: string, feedUrl: string, fetchedAt: Date): { source: string; items: NewsItemInput[] } {
  const validation = XMLValidator.validate(xml);
  if (validation !== true) throw new Error('RSS XML formati noto‘g‘ri');

  const parsed = asRecord(parser.parse(xml));
  if (!parsed) throw new Error('RSS ichidan ma’lumot o‘qilmadi');

  const rss = asRecord(parsed.rss);
  const channel = asRecord(rss?.channel);
  const atom = asRecord(parsed.feed);
  const source = cleanTitle(channel?.title ?? atom?.title) || new URL(feedUrl).hostname;
  const rawItems = asList(channel?.item ?? atom?.entry).map(asRecord)
    .filter((item): item is FeedItem => item !== null);
  const unique = new Map<string, NewsItemInput>();

  for (const item of rawItems) {
    const title = cleanTitle(item.title);
    const url = safeHttpUrl(readLink(item.link) || readText(item.guid));
    if (!title || !url || unique.has(url)) continue;

    unique.set(url, {
      title,
      source: cleanTitle(item.source) || source,
      url,
      publishedAt: parsePublishedAt(item.pubDate ?? item.published ?? item.updated ?? item.date),
    });
    if (unique.size >= MAX_ITEMS) break;
  }

  if (unique.size === 0) throw new Error('RSS’da ko‘rsatish mumkin bo‘lgan yangilik topilmadi');
  return { source, items: [...unique.values()].map((item) => ({ ...item, publishedAt: item.publishedAt })) };
}

function sampleResult(now: Date): NewsResult {
  return {
    sourceStatus: 'sample',
    source: null,
    fetchedAt: null,
    items: [
      {
        id: 'sample-news-1',
        title: 'Namuna: haqiqiy yangiliklar RSS manbasi sozlanganda shu yerda chiqadi.',
        source: 'Namuna ma’lumoti',
        url: 'https://example.invalid/sample-news',
        publishedAt: null,
        isSample: true,
        fetchedAt: now,
      },
    ],
  };
}

export class NewsService {
  private memoryCache: { result: NewsResult; expiresAt: number } | null = null;

  async getNews(now = new Date()): Promise<NewsResult> {
    if (this.memoryCache && this.memoryCache.expiresAt > now.getTime()) {
      return { ...this.memoryCache.result, sourceStatus: 'cache' };
    }

    const feedUrl = process.env.NEWS_RSS_URL?.trim();
    if (feedUrl) {
      try {
        const fresh = await this.fetchNews(feedUrl, now);
        this.memoryCache = { result: fresh, expiresAt: now.getTime() + CACHE_TTL_MS };
        return fresh;
      } catch (error) {
        console.warn('RSS yangiliklarini olib bo‘lmadi:', error instanceof Error ? error.message : error);
      }
    }

    try {
      const cachedRows = await prisma.newsItem.findMany({
        where: { isSample: false },
        orderBy: [{ fetchedAt: 'desc' }, { publishedAt: 'desc' }],
        take: MAX_ITEMS,
      });
      if (cachedRows.length > 0) {
        const result: NewsResult = {
          items: cachedRows,
          sourceStatus: 'cache',
          source: cachedRows[0]?.source ?? null,
          fetchedAt: cachedRows[0]?.fetchedAt ?? null,
        };
        this.memoryCache = { result, expiresAt: now.getTime() + CACHE_TTL_MS };
        return result;
      }
    } catch (error) {
      console.warn('Yangiliklar keshini o‘qib bo‘lmadi:', error instanceof Error ? error.message : error);
    }

    const sample = sampleResult(now);
    this.memoryCache = { result: sample, expiresAt: now.getTime() + CACHE_TTL_MS };
    return sample;
  }

  private async fetchNews(feedUrl: string, fetchedAt: Date): Promise<NewsResult> {
    const safeFeedUrl = safeHttpUrl(feedUrl);
    if (!safeFeedUrl) throw new Error('NEWS_RSS_URL http yoki https manzili bo‘lishi kerak');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let xml: string;
    try {
      const response = await fetch(safeFeedUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
      });
      if (!response.ok) throw new Error(`RSS serveri ${response.status} qaytardi`);
      xml = await response.text();
    } finally {
      clearTimeout(timeout);
    }

    if (xml.length > MAX_FEED_LENGTH) throw new Error('RSS fayli belgilangan hajmdan katta');
    const parsed = parseFeed(xml, safeFeedUrl, fetchedAt);
    const records: NewsRecord[] = [];

    try {
      for (const item of parsed.items) {
        records.push(await prisma.newsItem.upsert({
          where: { url: item.url },
          update: {
            title: item.title,
            source: item.source,
            publishedAt: item.publishedAt,
            fetchedAt,
            isSample: false,
          },
          create: { ...item, fetchedAt, isSample: false },
        }));
      }
    } catch (error) {
      console.warn('Yangiliklar bazaga yozilmadi; yangi RSS javobidan foydalanaman:', error);
      return {
        items: parsed.items.map((item, index) => ({
          ...item,
          id: `feed-${index}`,
          fetchedAt,
          isSample: false,
        })),
        sourceStatus: 'live',
        source: parsed.source,
        fetchedAt,
      };
    }

    return {
      items: records,
      sourceStatus: 'live',
      source: parsed.source,
      fetchedAt,
    };
  }
}
