import { MoodDimension as PrismaMoodDimension, type Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { calculateMoodUpdate, calculateStoryMoodUpdate, MOOD_BASELINE, type MoodDimension } from './mood-rules.js';

function getTashkentHour(date: Date): number {
  const hour = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tashkent',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return Number(hour);
}

function toPrismaDimension(dimension: MoodDimension): PrismaMoodDimension {
  return dimension.toUpperCase() as PrismaMoodDimension;
}

export class MoodService {
  async getCurrentState() {
    const state = await prisma.moodState.findUnique({ where: { id: 'default' } });
    return state ?? { id: 'default', ...MOOD_BASELINE, updatedAt: new Date(0) };
  }

  async applyUserMessage(message: string, at = new Date()) {
    return prisma.$transaction(async (transaction) => {
      const current = await transaction.moodState.upsert({
        where: { id: 'default' },
        update: {},
        create: { id: 'default', ...MOOD_BASELINE },
      });
      const elapsedHours = Math.max(0, (at.getTime() - current.updatedAt.getTime()) / 3_600_000);
      const update = calculateMoodUpdate(current, message, elapsedHours, getTashkentHour(at));

      if (update.changes.length > 0) {
        await transaction.moodState.update({
          where: { id: 'default' },
          data: update.state,
        });
        await transaction.moodLog.createMany({
          data: update.changes.map((change) => ({
            dimension: toPrismaDimension(change.dimension),
            previousValue: change.previousValue,
            newValue: change.newValue,
            reason: change.reason,
          })),
        });
      }

      return update;
    });
  }

  async applyStoryProgressInTransaction(transaction: Prisma.TransactionClient, at = new Date()) {
    const current = await transaction.moodState.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default', ...MOOD_BASELINE },
    });
    const elapsedHours = Math.max(0, (at.getTime() - current.updatedAt.getTime()) / 3_600_000);
    const update = calculateStoryMoodUpdate(current, elapsedHours);

    if (update.changes.length > 0) {
      await transaction.moodState.update({
        where: { id: 'default' },
        data: update.state,
      });
      await transaction.moodLog.createMany({
        data: update.changes.map((change) => ({
          dimension: toPrismaDimension(change.dimension),
          previousValue: change.previousValue,
          newValue: change.newValue,
          reason: change.reason,
        })),
      });
    }

    return update;
  }
}
