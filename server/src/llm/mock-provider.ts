import type { ChatResponse, GenerateReplyInput, LlmProvider } from './provider.js';

export class MockProvider implements LlmProvider {
  async generateReply({ message, context }: GenerateReplyInput): Promise<ChatResponse> {
    const cleanMessage = message.trim();
    const normalized = cleanMessage.toLocaleLowerCase('uz-UZ');
    const asksName = /(ismim nima|ismimni eslaysan|mening ismim)/u.test(normalized);
    const rememberedName = context?.facts.find((fact) => fact.subject === 'ism')?.detail;
    const asksAboutExam = /(imtihon|ertaga nima|nima qilishim kerak)/u.test(normalized);
    const rememberedExam = context?.facts.find((fact) => /(imtihon|reja)/u.test(`${fact.subject} ${fact.detail}`));

    let reply = asksName && rememberedName
      ? `Isming ${rememberedName} deb aytganding.`
      : asksAboutExam && rememberedExam
        ? 'Ha, ertaga imtihoning borligini aytganding. Tayyorgarlik qanday ketyapti?'
        : cleanMessage.endsWith('?')
      ? 'Qiziq savol ekan. Menimcha, bunga bir necha tomondan qarash mumkin. Sen bu haqda nima deb o‘ylaysan?'
      : 'Seni eshitdim. Bu haqda yana aytib berasanmi?';

    const replyLength = context?.preferences?.replyLength ?? 2;
    const initiative = context?.preferences?.initiative ?? 0.5;
    if (replyLength === 1) {
      reply = asksName && rememberedName
        ? `Isming ${rememberedName}.`
        : asksAboutExam && rememberedExam
          ? 'Ertaga imtihoning borligini aytganding.'
          : 'Tushundim. Davom et.';
    } else if (replyLength === 3 && !asksName) {
      reply = `${reply} Buni shoshmasdan, o‘zingga qulay tarzda ko‘rib chiqamiz.`;
    }
    if (initiative <= 0.35) {
      reply = reply.replace(/\s*[^.!?]*\?\s*$/u, '.');
    } else if (initiative >= 0.65 && !reply.includes('?') && !asksName) {
      reply = `${reply} Sen bunga qanday qaraysan?`;
    }

    const newFacts: string[] = [];
    const isNameQuestion = /ismim\s+(?:nima|kim)|ismimni\s+eslaysan/u.test(normalized);
    const nameMatch = isNameQuestion
      ? null
      : cleanMessage.match(/\bismim\s+([\p{L}\p{M}-]+)/iu);
    if (nameMatch) newFacts.push(`Foydalanuvchining ismi ${nameMatch[1]}`);
    const upcomingEvent = cleanMessage.match(/\b(?:ertaga|bugun)\b[^.!?\n]*/iu)?.[0]?.trim();
    if (upcomingEvent) newFacts.push(`Foydalanuvchi ${upcomingEvent} deb aytdi`);

    return {
      reply,
      userTone: 'neutral',
      newFacts,
      topics: [],
    };
  }
}
