import { MessageFeedback, MessageRole, MessageStatus, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export const PREFERENCE_DEFAULTS = {
  replyLength: { value: 2, minValue: 1, maxValue: 3 },
  initiative: { value: 0.5, minValue: 0.2, maxValue: 0.8 },
  topicWeight: { value: 1, minValue: 0.3, maxValue: 2 },
} as const;

export type PreferenceKey = keyof typeof PREFERENCE_DEFAULTS;
export type PreferenceStyle = 'SHORTER' | 'DETAILED' | 'FEWER_QUESTIONS';
export type PreferenceRows = Record<PreferenceKey, {
  key: PreferenceKey;
  value: number;
  minValue: number;
  maxValue: number;
}>;
export type PreferenceValues = Record<PreferenceKey, number>;

const STYLE_ADJUSTMENTS: Record<PreferenceStyle, { key: PreferenceKey; delta: number }> = {
  SHORTER: { key: 'replyLength', delta: -1 },
  DETAILED: { key: 'replyLength', delta: 1 },
  FEWER_QUESTIONS: { key: 'initiative', delta: -0.1 },
};

function feedbackWeight(feedback: MessageFeedback | null): number {
  if (feedback === MessageFeedback.LIKE) return 0.2;
  if (feedback === MessageFeedback.DISLIKE) return -0.2;
  return 0;
}

export function clampPreference(value: number, minValue: number, maxValue: number): number {
  const bounded = Math.max(minValue, Math.min(maxValue, value));
  return Number.isInteger(minValue) && Number.isInteger(maxValue)
    ? Math.round(bounded)
    : Math.round(bounded * 100) / 100;
}

export function feedbackPreferenceDelta(
  current: MessageFeedback | null,
  next: MessageFeedback,
): number {
  return feedbackWeight(next) - feedbackWeight(current);
}

async function ensurePreferences(transaction: Prisma.TransactionClient): Promise<PreferenceRows> {
  for (const [key, defaults] of Object.entries(PREFERENCE_DEFAULTS) as [PreferenceKey, typeof PREFERENCE_DEFAULTS[PreferenceKey]][]) {
    await transaction.preference.upsert({
      where: { key },
      update: {},
      create: { key, ...defaults },
    });
  }

  const rows = await transaction.preference.findMany({
    where: { key: { in: Object.keys(PREFERENCE_DEFAULTS) } },
  });
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
  return {
    replyLength: byKey.replyLength as PreferenceRows['replyLength'],
    initiative: byKey.initiative as PreferenceRows['initiative'],
    topicWeight: byKey.topicWeight as PreferenceRows['topicWeight'],
  };
}

async function changePreference(
  transaction: Prisma.TransactionClient,
  key: PreferenceKey,
  delta: number,
) {
  const defaults = PREFERENCE_DEFAULTS[key];
  const current = await transaction.preference.upsert({
    where: { key },
    update: {},
    create: { key, ...defaults },
  });
  const value = clampPreference(current.value + delta, current.minValue, current.maxValue);
  return transaction.preference.update({ where: { id: current.id }, data: { value } });
}

export class PreferenceService {
  async getRows(): Promise<PreferenceRows> {
    return prisma.$transaction((transaction) => ensurePreferences(transaction));
  }

  async getValues(): Promise<PreferenceValues> {
    const rows = await this.getRows();
    return {
      replyLength: rows.replyLength.value,
      initiative: rows.initiative.value,
      topicWeight: rows.topicWeight.value,
    };
  }

  async applyStyle(style: PreferenceStyle): Promise<PreferenceRows> {
    const adjustment = STYLE_ADJUSTMENTS[style];
    await prisma.$transaction((transaction) => changePreference(transaction, adjustment.key, adjustment.delta));
    return this.getRows();
  }

  async recordFeedback(messageId: string, feedback: MessageFeedback) {
    return prisma.$transaction(async (transaction) => {
      const message = await transaction.message.findUnique({ where: { id: messageId } });
      if (!message || message.role !== MessageRole.ASSISTANT || message.status !== MessageStatus.COMPLETE) {
        throw new Error('Baholash uchun javob topilmadi');
      }

      const delta = feedbackPreferenceDelta(message.feedback, feedback);
      const updatedMessage = await transaction.message.update({
        where: { id: messageId },
        data: { feedback },
      });
      if (delta !== 0) await changePreference(transaction, 'topicWeight', delta);
      const preferences = await ensurePreferences(transaction);
      return { message: updatedMessage, preferences };
    });
  }

  async reset(): Promise<PreferenceRows> {
    await prisma.$transaction(async (transaction) => {
      for (const [key, defaults] of Object.entries(PREFERENCE_DEFAULTS) as [PreferenceKey, typeof PREFERENCE_DEFAULTS[PreferenceKey]][]) {
        await transaction.preference.upsert({
          where: { key },
          update: defaults,
          create: { key, ...defaults },
        });
      }
    });
    return this.getRows();
  }
}
