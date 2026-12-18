import { MessageRole, MessageStatus, Prisma } from '@prisma/client';
import type { ChatResponse, LlmProvider } from '../llm/provider.js';
import { prisma } from '../lib/prisma.js';
import { ContextBuilder } from './context-builder.js';
import { MemoryService } from './memory-service.js';
import { MoodService } from './mood-service.js';
import { StoryService } from './story-service.js';
import { NewsService } from './news-service.js';
import { PreferenceService, type PreferenceStyle } from './preference-service.js';
import type { MessageFeedback } from '@prisma/client';
import { readFileSync } from 'node:fs';

const character = JSON.parse(readFileSync(new URL('../../../character.json', import.meta.url), 'utf8')) as {
  name: string; age: number; location: string; occupation: string; personality: string[]; interests: string[];
};

const RETRY_DELAY_MS = 400;

async function generateWithOneRetry(
  provider: LlmProvider,
  message: string,
  context: Awaited<ReturnType<ContextBuilder['build']>>,
): Promise<ChatResponse> {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await provider.generateReply({ message, history: context.history, context });
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Javob olish muvaffaqiyatsiz tugadi');
}

export class ChatService {
  private readonly moodService = new MoodService();
  private readonly memoryService = new MemoryService();
  private readonly storyService = new StoryService(this.moodService);
  private readonly contextBuilder: ContextBuilder;

  constructor(
    private readonly provider: LlmProvider,
    newsService = new NewsService(),
    private readonly preferenceService = new PreferenceService(),
  ) {
    this.contextBuilder = new ContextBuilder(
      this.moodService,
      this.memoryService,
      this.storyService,
      newsService,
      this.preferenceService,
    );
  }

  async getPreferences() {
    return this.preferenceService.getRows();
  }

  async getProfile() {
    const [mood, stories] = await Promise.all([this.moodService.getCurrentState(), this.storyService.listArcs()]);
    return {
      character,
      mood: { joy: mood.joy, energy: mood.energy, worry: mood.worry },
      stories: stories.map((arc) => ({ friendName: arc.friend.name, title: arc.title, status: arc.status.toLowerCase() })),
    };
  }

  async applyStyle(style: PreferenceStyle) {
    return this.preferenceService.applyStyle(style);
  }

  async resetPreferences() {
    return this.preferenceService.reset();
  }

  async recordFeedback(messageId: string, feedback: MessageFeedback) {
    const result = await this.preferenceService.recordFeedback(messageId, feedback);
    return {
      ...result,
      message: this.serializeMessage(result.message),
    };
  }

  async listMessages() {
    await this.storyService.checkVisit();
    const messages = await prisma.message.findMany({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 100,
    });
    return messages.map((message) => this.serializeMessage(message));
  }

  async listStories() {
    return this.storyService.listArcs();
  }

  async advanceDemoStories() {
    const advance = await this.storyService.advanceDemo();
    const [stories, messages] = await Promise.all([
      this.storyService.listArcs(),
      this.listMessages(),
    ]);
    return { ...advance, stories, messages };
  }

  async sendMessage(content: string) {
    const userMessage = await prisma.message.create({
      data: { role: MessageRole.USER, content, status: MessageStatus.COMPLETE },
    });
    await this.moodService.applyUserMessage(content);
    return this.generateForUserMessage(userMessage.id);
  }

  async retryMessage(userMessageId: string) {
    const userMessage = await prisma.message.findFirst({
      where: { id: userMessageId, role: MessageRole.USER },
    });
    if (!userMessage) {
      throw new Error('Qayta yuboriladigan foydalanuvchi xabari topilmadi');
    }
    return this.generateForUserMessage(userMessage.id);
  }

  private async generateForUserMessage(userMessageId: string) {
    const userMessage = await prisma.message.findUniqueOrThrow({ where: { id: userMessageId } });
    let assistantMessage = await prisma.message.findUnique({ where: { replyToId: userMessageId } });

    if (assistantMessage?.status === MessageStatus.COMPLETE) {
      return {
        user: this.serializeMessage(userMessage),
        assistant: this.serializeMessage(assistantMessage),
      };
    }

    if (!assistantMessage) {
      try {
        assistantMessage = await prisma.message.create({
          data: {
            role: MessageRole.ASSISTANT,
            content: 'Javob tayyorlanmoqda…',
            status: MessageStatus.FAILED,
            replyToId: userMessageId,
          },
        });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
          throw error;
        }
        assistantMessage = await prisma.message.findUniqueOrThrow({ where: { replyToId: userMessageId } });
      }
    }

    try {
      const context = await this.contextBuilder.build(userMessage.content, userMessage.id);
      const result = await generateWithOneRetry(this.provider, userMessage.content, context);
      await this.memoryService.saveFacts(result.newFacts);
      const completedMessage = await prisma.message.update({
        where: { id: assistantMessage.id },
        data: {
          content: result.reply,
          status: MessageStatus.COMPLETE,
          error: null,
          metadata: {
            userTone: result.userTone,
            newFacts: result.newFacts,
            topics: result.topics,
            mood: context.mood,
            facts: context.facts,
            preferences: context.preferences,
          },
        },
      });
      return {
        user: this.serializeMessage(userMessage),
        assistant: this.serializeMessage(completedMessage),
      };
    } catch (error) {
      const failedMessage = await prisma.message.update({
        where: { id: assistantMessage.id },
        data: {
          content: 'Javobni olishda xatolik yuz berdi. Qayta urinib ko‘ring.',
          status: MessageStatus.FAILED,
          error: error instanceof Error ? error.message : 'Noma’lum provider xatosi',
        },
      });
      return {
        user: this.serializeMessage(userMessage),
        assistant: this.serializeMessage(failedMessage),
        failed: true as const,
      };
    }
  }

  private serializeMessage(message: {
    id: string;
    role: MessageRole;
    content: string;
    status: MessageStatus;
    error: string | null;
    feedback: import('@prisma/client').MessageFeedback | null;
    metadata: Prisma.JsonValue | null;
    replyToId: string | null;
    createdAt: Date;
  }) {
    return {
      ...message,
      role: message.role.toLowerCase(),
      status: message.status.toLowerCase(),
      feedback: message.feedback?.toLowerCase() ?? null,
    };
  }
}
