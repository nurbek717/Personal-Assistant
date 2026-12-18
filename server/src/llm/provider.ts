import { z } from 'zod';

export const ChatResponseSchema = z.object({
  reply: z.string().trim().min(1).max(4000),
  userTone: z.enum(['warm', 'neutral', 'rough', 'sad', 'curious']),
  newFacts: z.array(z.string().trim().min(1).max(300)).max(10),
  topics: z.array(z.string().trim().min(1).max(100)).max(10),
});

export type ChatResponse = z.infer<typeof ChatResponseSchema>;

export type ChatHistoryItem = {
  role: 'USER' | 'ASSISTANT';
  content: string;
};

export type GenerateReplyInput = {
  message: string;
  history: ChatHistoryItem[];
  context?: {
    mood: { joy: number; energy: number; worry: number };
    facts: Array<{ category: string; subject: string; detail: string }>;
    history: ChatHistoryItem[];
    stories?: Array<{ friendName: string; title: string; description: string; happenedAt: string }>;
    news?: {
      sourceStatus: 'live' | 'cache' | 'sample';
      items: Array<{ title: string; source: string; url: string; publishedAt: string | null; isSample: boolean }>;
    };
    preferences?: { replyLength: number; initiative: number; topicWeight: number };
  };
};

export interface LlmProvider {
  generateReply(input: GenerateReplyInput): Promise<ChatResponse>;
}
