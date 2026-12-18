import { MessageStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import type { ChatHistoryItem } from '../llm/provider.js';
import { MemoryService, type StoredFact } from './memory-service.js';
import { MoodService } from './mood-service.js';
import { StoryService } from './story-service.js';
import { NewsService } from './news-service.js';
import { PreferenceService } from './preference-service.js';

export type ConversationContext = {
  mood: { joy: number; energy: number; worry: number };
  facts: Array<Pick<StoredFact, 'category' | 'subject' | 'detail'>>;
  history: ChatHistoryItem[];
  stories: Array<{ friendName: string; title: string; description: string; happenedAt: string }>;
  news: {
    sourceStatus: 'live' | 'cache' | 'sample';
    items: Array<{ title: string; source: string; url: string; publishedAt: string | null; isSample: boolean }>;
  };
  preferences: { replyLength: number; initiative: number; topicWeight: number };
};

export class ContextBuilder {
  constructor(
    private readonly moodService = new MoodService(),
    private readonly memoryService = new MemoryService(),
    private readonly storyService = new StoryService(moodService),
    private readonly newsService = new NewsService(),
    private readonly preferenceService = new PreferenceService(),
  ) {}

  async build(currentMessage: string, currentMessageId: string): Promise<ConversationContext> {
    const [mood, facts, historyRows, storyEvents, news, preferences] = await Promise.all([
      this.moodService.getCurrentState(),
      this.memoryService.getRelevantFacts(currentMessage),
      prisma.message.findMany({
        where: {
          id: { not: currentMessageId },
          status: MessageStatus.COMPLETE,
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.storyService.getRecentEvents(),
      this.newsService.getNews(),
      this.preferenceService.getValues(),
    ]);

    return {
      mood: { joy: mood.joy, energy: mood.energy, worry: mood.worry },
      facts: facts.map(({ category, subject, detail }) => ({ category, subject, detail })),
      history: historyRows.reverse().map(({ role, content }) => ({ role, content })),
      stories: storyEvents.map((event) => ({
        friendName: event.friend?.name ?? 'Do‘st',
        title: event.title,
        description: event.description,
        happenedAt: event.happenedAt.toISOString(),
      })),
      news: {
        sourceStatus: news.sourceStatus,
        items: news.items.map(({ title, source, url, publishedAt, isSample }) => ({
          title,
          source,
          url,
          publishedAt: publishedAt?.toISOString() ?? null,
          isSample,
        })),
      },
      preferences,
    };
  }
}
