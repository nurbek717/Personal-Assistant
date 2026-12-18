import { FactCategory } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export type StoredFact = {
  id: string;
  category: FactCategory;
  subject: string;
  detail: string;
  updatedAt: Date;
};

export type NormalizedFact = {
  category: FactCategory;
  subject: string;
  detail: string;
  normalizedKey: string;
};

function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLocaleLowerCase('uz-UZ')
    .replace(/[ʻʼ‘’`]/gu, '’')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function normalizeFact(rawFact: string): NormalizedFact | null {
  const fact = rawFact.trim();
  const nameMatch = fact.match(/(?:ismi|ismim)\s+([\p{L}\p{M}-]+)/iu);
  if (nameMatch) {
    const detail = nameMatch[1];
    if (['nima', 'kim', 'qanday', 'qayerda'].includes(normalize(detail))) return null;
    return {
      category: FactCategory.PERSONAL,
      subject: 'ism',
      detail,
      normalizedKey: `personal:ism:${normalize(detail)}`,
    };
  }

  const normalizedFact = normalize(fact);
  if (/(yoqtir|yaxshi ko[’']raman|sevimli)/u.test(normalizedFact)) {
    return {
      category: FactCategory.PREFERENCE,
      subject: 'qiziqish',
      detail: fact,
      normalizedKey: `preference:${normalize(fact)}`,
    };
  }

  if (/(ertaga|bugun|reja|maqsad|imtihon)/u.test(normalizedFact)) {
    return {
      category: FactCategory.GOAL,
      subject: 'reja',
      detail: fact,
      normalizedKey: `goal:${normalize(fact)}`,
    };
  }

  if (/(do‘stim|opam|ukam|akam|singlim|onam|otam|turmush o‘rtog‘im)/u.test(normalizedFact)) {
    return {
      category: FactCategory.RELATIONSHIP,
      subject: 'munosabat',
      detail: fact,
      normalizedKey: `relationship:${normalize(fact)}`,
    };
  }

  return {
    category: FactCategory.OTHER,
    subject: 'boshqa fakt',
    detail: fact,
    normalizedKey: `other:${normalize(fact)}`,
  };
}

export function selectRelevantFacts<T extends Pick<StoredFact, 'subject' | 'detail' | 'updatedAt'>>(
  message: string,
  facts: T[],
  limit = 8,
): T[] {
  const query = normalize(message);
  const queryTerms = new Set(query.split(' ').filter((term) => term.length > 2));
  const asksName = /(ismim|ism|kimman)/u.test(query);
  const asksExam = /(imtihon|ertaga|reja|maqsad)/u.test(query);

  return facts
    .map((fact) => {
      const factText = normalize(`${fact.subject} ${fact.detail}`);
      const terms = new Set(factText.split(' ').filter((term) => term.length > 2));
      let score = [...queryTerms].filter((term) => terms.has(term)).length;
      if (asksName && fact.subject === 'ism') score += 4;
      if (asksExam && /(imtihon|reja)/u.test(fact.subject + ' ' + fact.detail)) score += 3;
      return { fact, score };
    })
    .sort((a, b) => b.score - a.score || b.fact.updatedAt.getTime() - a.fact.updatedAt.getTime())
    .slice(0, limit)
    .map(({ fact }) => fact);
}

export class MemoryService {
  async saveFacts(rawFacts: string[]): Promise<StoredFact[]> {
    const deduplicated = new Map<string, NormalizedFact>();
    for (const rawFact of rawFacts) {
      if (rawFact.trim()) {
        const fact = normalizeFact(rawFact);
        if (fact) deduplicated.set(fact.normalizedKey, fact);
      }
    }

    const saved: StoredFact[] = [];
    for (const fact of deduplicated.values()) {
      const existingSubject = fact.subject === 'ism'
        ? await prisma.userFact.findFirst({ where: { subject: fact.subject } })
        : null;

      const record = existingSubject
        ? await prisma.userFact.update({
            where: { id: existingSubject.id },
            data: {
              ...fact,
              confidence: 0.9,
              lastConfirmed: new Date(),
            },
          })
        : await prisma.userFact.upsert({
            where: { normalizedKey: fact.normalizedKey },
            update: { lastConfirmed: new Date(), confidence: 0.9 },
            create: { ...fact, confidence: 0.8 },
          });
      saved.push(record);
    }
    return saved;
  }

  async getRelevantFacts(message: string, limit = 8): Promise<StoredFact[]> {
    const facts = await prisma.userFact.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    return selectRelevantFacts(message, facts, limit);
  }
}
