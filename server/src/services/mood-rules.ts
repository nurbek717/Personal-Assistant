export type MoodValues = { joy: number; energy: number; worry: number };
export type MoodDimension = keyof MoodValues;

export const MOOD_BASELINE: Readonly<MoodValues> = {
  joy: 60,
  energy: 70,
  worry: 20,
};

export type MoodRule = {
  id: string;
  dimension: MoodDimension;
  delta: number;
  reason: string;
  keywords: readonly string[];
};

// Barcha xabar signallari va ularning ta’siri shu jadvalda boshqariladi.
export const MOOD_RULES: readonly MoodRule[] = [
  {
    id: 'warm-message',
    dimension: 'joy',
    delta: 8,
    reason: 'Iliq yoki ijobiy xabar',
    keywords: ['rahmat', 'zo‘r', 'yaxshi', 'xursand', 'barakalla', 'yoqtiraman'],
  },
  {
    id: 'rude-message',
    dimension: 'joy',
    delta: -10,
    reason: 'Qo‘pol yoki haqoratli xabar',
    keywords: ['ahmoq', 'tentak', 'yo‘qol', 'nafratlanaman'],
  },
  {
    id: 'shared-problem',
    dimension: 'worry',
    delta: 12,
    reason: 'Foydalanuvchi muammo yoki xavotirini aytdi',
    keywords: ['xavotir', 'muammo', 'kasal', 'qiyin', 'qo‘rqyapman', 'xafa'],
  },
  {
    id: 'upcoming-exam',
    dimension: 'worry',
    delta: 12,
    reason: 'Foydalanuvchi yaqin imtihonini aytdi',
    keywords: ['ertaga imtihon', 'imtihonim bor'],
  },
  {
    id: 'good-event',
    dimension: 'energy',
    delta: 10,
    reason: 'Yaxshi voqea yoki muvaffaqiyat',
    keywords: ['uddaladim', 'muvaffaqiyat', 'yutdim', 'bitirdim', 'qabul qilindim'],
  },
];

export type MoodChange = {
  dimension: MoodDimension;
  previousValue: number;
  newValue: number;
  reason: string;
};

export type MoodUpdate = { state: MoodValues; changes: MoodChange[] };

function normalizeForMatch(text: string): string {
  return text.toLocaleLowerCase('uz-UZ').replace(/[ʻʼ‘’`]/gu, '’');
}

function hasKeyword(text: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`, 'iu').test(text);
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function calculateMoodUpdate(
  current: MoodValues,
  message: string,
  elapsedHours: number,
  tashkentHour: number,
): MoodUpdate {
  const state = { ...current };
  const changes: MoodChange[] = [];

  const decayFactor = Math.pow(0.9, Math.max(0, elapsedHours));
  for (const dimension of Object.keys(MOOD_BASELINE) as MoodDimension[]) {
    const previousValue = state[dimension];
    const newValue = clamp(Math.round(MOOD_BASELINE[dimension] + (previousValue - MOOD_BASELINE[dimension]) * decayFactor));
    if (newValue !== previousValue) {
      state[dimension] = newValue;
      changes.push({
        dimension,
        previousValue,
        newValue,
        reason: 'Vaqt o‘tishi bilan boshlang‘ich kayfiyatga qaytish',
      });
    }
  }

  const normalized = normalizeForMatch(message);
  const messageDimensions = new Set<MoodDimension>();
  for (const rule of MOOD_RULES) {
    if (
      !messageDimensions.has(rule.dimension)
      && rule.keywords.some((keyword) => hasKeyword(normalized, normalizeForMatch(keyword)))
    ) {
      messageDimensions.add(rule.dimension);
      const previousValue = state[rule.dimension];
      const newValue = clamp(previousValue + rule.delta);
      if (newValue !== previousValue) {
        state[rule.dimension] = newValue;
        changes.push({ dimension: rule.dimension, previousValue, newValue, reason: rule.reason });
      }
    }
  }

  if (tashkentHour >= 22 || tashkentHour < 6) {
    const previousValue = state.energy;
    const newValue = clamp(previousValue - 20);
    if (newValue !== previousValue) {
      state.energy = newValue;
      changes.push({
        dimension: 'energy',
        previousValue,
        newValue,
        reason: 'Toshkent vaqti bilan kechki va tungi payt',
      });
    }
  }

  return { state, changes };
}

export function calculateStoryMoodUpdate(current: MoodValues, elapsedHours: number): MoodUpdate {
  const update = calculateMoodUpdate(current, '', elapsedHours, 12);
  const state = { ...update.state };
  const changes = [...update.changes];

  for (const dimension of ['joy', 'energy'] as const) {
    const previousValue = state[dimension];
    const newValue = clamp(previousValue + 5);
    if (newValue !== previousValue) {
      state[dimension] = newValue;
      changes.push({
        dimension,
        previousValue,
        newValue,
        reason: 'Do‘st hikoyasida yangi bosqich yuz berdi',
      });
    }
  }

  return { state, changes };
}
