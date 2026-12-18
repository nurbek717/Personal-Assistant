import { EventKind, MessageRole, MessageStatus, StoryArcStatus, type Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { MoodService } from './mood-service.js';

const STORY_INTERVAL_MS = 6 * 60 * 60 * 1000;

const eventInclude = {
  friend: true,
  storyStep: true,
} satisfies Prisma.EventInclude;

export type StoryEvent = Prisma.EventGetPayload<{ include: typeof eventInclude }>;

export class StoryService {
  constructor(private readonly moodService = new MoodService()) {}

  async checkVisit(at = new Date()): Promise<StoryEvent[]> {
    return this.advanceEligibleStories(at);
  }

  async advanceDemo(): Promise<{ simulatedAt: Date; events: StoryEvent[] }> {
    const activeArcs = await prisma.storyArc.findMany({
      where: { status: StoryArcStatus.ACTIVE },
      select: { lastAdvancedAt: true },
    });
    const latestStoryTime = activeArcs.reduce(
      (latest, arc) => Math.max(latest, arc.lastAdvancedAt.getTime()),
      Date.now(),
    );
    const simulatedAt = new Date(latestStoryTime + STORY_INTERVAL_MS);
    const events = await this.advanceEligibleStories(simulatedAt);
    return { simulatedAt, events };
  }

  async listArcs() {
    return prisma.storyArc.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        friend: true,
        steps: {
          orderBy: { position: 'asc' },
          include: { event: true },
        },
      },
    });
  }

  async getRecentEvents(limit = 12) {
    return prisma.event.findMany({
      where: { kind: EventKind.FRIEND_STORY },
      orderBy: [{ happenedAt: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      include: { friend: true, storyStep: true },
    });
  }

  private async advanceEligibleStories(at: Date): Promise<StoryEvent[]> {
    return prisma.$transaction(async (transaction) => {
      const activeArcs = await transaction.storyArc.findMany({
        where: { status: StoryArcStatus.ACTIVE },
        orderBy: [{ lastAdvancedAt: 'asc' }, { createdAt: 'asc' }],
        include: {
          friend: true,
          steps: { orderBy: { position: 'asc' } },
        },
      });
      const events: StoryEvent[] = [];

      for (const arc of activeArcs) {
        const effectiveTime = new Date(Math.max(at.getTime(), arc.lastAdvancedAt.getTime()));
        const elapsed = effectiveTime.getTime() - arc.lastAdvancedAt.getTime();
        if (elapsed < STORY_INTERVAL_MS) {
          if (effectiveTime.getTime() !== arc.lastAdvancedAt.getTime()) {
            await transaction.storyArc.updateMany({
              where: { id: arc.id, lastAdvancedAt: arc.lastAdvancedAt, status: StoryArcStatus.ACTIVE },
              data: { lastAdvancedAt: effectiveTime },
            });
          }
          continue;
        }

        const nextStep = arc.steps.find((step) => step.position > arc.currentPosition);
        if (!nextStep) {
          await transaction.storyArc.updateMany({
            where: { id: arc.id, lastAdvancedAt: arc.lastAdvancedAt, status: StoryArcStatus.ACTIVE },
            data: { status: StoryArcStatus.COMPLETE, lastAdvancedAt: effectiveTime },
          });
          continue;
        }

        const claimed = await transaction.storyArc.updateMany({
          where: {
            id: arc.id,
            lastAdvancedAt: arc.lastAdvancedAt,
            currentPosition: arc.currentPosition,
            status: StoryArcStatus.ACTIVE,
          },
          data: { currentPosition: nextStep.position, lastAdvancedAt: effectiveTime },
        });
        if (claimed.count === 0) continue;

        const event = await transaction.event.create({
          data: {
            kind: EventKind.FRIEND_STORY,
            title: `${arc.friend.name}: ${nextStep.title}`,
            description: nextStep.content,
            happenedAt: effectiveTime,
            friendId: arc.friendId,
            storyStepId: nextStep.id,
          },
          include: eventInclude,
        });
        await this.moodService.applyStoryProgressInTransaction(transaction);
        events.push(event);
      }

      if (events.length > 0) {
        const updateText = events
          .map((event) => `${event.friend?.name}: ${event.description}`)
          .join(' ');
        await transaction.message.create({
          data: {
            role: MessageRole.ASSISTANT,
            status: MessageStatus.COMPLETE,
            content: `Aytgancha, do‘stlarimdan yangiliklar bor. ${updateText} Bu haqda sen nima deb o‘ylaysan?`,
            metadata: {
              kind: 'STORY_STARTER',
              storyEventIds: events.map((event) => event.id),
            },
          },
        });
      }

      return events;
    });
  }
}
