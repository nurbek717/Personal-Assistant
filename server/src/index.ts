import 'dotenv/config';
import express from 'express';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { GeminiProvider } from './llm/gemini-provider.js';
import { MockProvider } from './llm/mock-provider.js';
import { ChatService } from './services/chat-service.js';
import { NewsService } from './services/news-service.js';
import { MessageFeedback } from '@prisma/client';

const app = express();
app.use(express.json({ limit: '32kb' }));

const apiKey = process.env.GEMINI_API_KEY?.trim();
const provider = apiKey
  ? new GeminiProvider(apiKey, process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite')
  : new MockProvider();
const newsService = new NewsService();
const chatService = new ChatService(provider, newsService);

const NewMessageSchema = z.object({
  content: z.string().trim().min(1).max(4000),
});
const RetrySchema = z.object({ retryMessageId: z.string().min(1) });
const RequestSchema = z.union([NewMessageSchema, RetrySchema]);
const PreferenceStyleSchema = z.object({ style: z.enum(['SHORTER', 'DETAILED', 'FEWER_QUESTIONS']) });
const FeedbackSchema = z.object({ feedback: z.nativeEnum(MessageFeedback) });

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'suhbatdosh-api' });
});

app.get('/api/messages', async (_request, response) => {
  try {
    response.json({ messages: await chatService.listMessages() });
  } catch (error) {
    console.error('Xabarlarni o‘qishda xato:', error);
    response.status(500).json({ error: 'Xabarlarni yuklab bo‘lmadi.' });
  }
});

app.get('/api/stories', async (_request, response) => {
  try {
    response.json({ stories: await chatService.listStories() });
  } catch (error) {
    console.error('Hikoyalarni o‘qishda xato:', error);
    response.status(500).json({ error: 'Hikoyalarni yuklab bo‘lmadi.' });
  }
});

app.get('/api/news', async (_request, response) => {
  try {
    response.json(await newsService.getNews());
  } catch (error) {
    console.error('Yangiliklarni olishda xato:', error);
    response.status(500).json({ error: 'Yangiliklarni yuklab bo‘lmadi.' });
  }
});

app.get('/api/preferences', async (_request, response) => {
  try {
    response.json({ preferences: await chatService.getPreferences() });
  } catch (error) {
    console.error('Sozlamalarni o‘qishda xato:', error);
    response.status(500).json({ error: 'Sozlamalarni yuklab bo‘lmadi.' });
  }
});

app.get('/api/profile', async (_request, response) => {
  try {
    response.json(await chatService.getProfile());
  } catch (error) {
    console.error('Profilni o‘qishda xato:', error);
    response.status(500).json({ error: 'Profilni yuklab bo‘lmadi.' });
  }
});

app.post('/api/preferences/style', async (request, response) => {
  const parsed = PreferenceStyleSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Uslub sozlamasi noto‘g‘ri.' });
    return;
  }
  try {
    response.json({ preferences: await chatService.applyStyle(parsed.data.style) });
  } catch (error) {
    console.error('Uslub sozlamasini saqlashda xato:', error);
    response.status(500).json({ error: 'Uslub sozlamasini saqlab bo‘lmadi.' });
  }
});

app.post('/api/preferences/reset', async (_request, response) => {
  try {
    response.json({ preferences: await chatService.resetPreferences() });
  } catch (error) {
    console.error('Sozlamalarni tiklashda xato:', error);
    response.status(500).json({ error: 'Sozlamalarni tiklab bo‘lmadi.' });
  }
});

app.post('/api/messages/:id/feedback', async (request, response) => {
  const parsed = FeedbackSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Baholash like yoki dislike bo‘lishi kerak.' });
    return;
  }
  try {
    response.json(await chatService.recordFeedback(request.params.id, parsed.data.feedback));
  } catch (error) {
    if (error instanceof Error && error.message === 'Baholash uchun javob topilmadi') {
      response.status(404).json({ error: error.message });
      return;
    }
    console.error('Javobni baholashda xato:', error);
    response.status(500).json({ error: 'Javobni baholab bo‘lmadi.' });
  }
});

app.post('/api/stories/advance-demo', async (_request, response) => {
  try {
    response.json(await chatService.advanceDemoStories());
  } catch (error) {
    console.error('Demo vaqtini oldinga surishda xato:', error);
    response.status(500).json({ error: 'Hikoya vaqtini oldinga surib bo‘lmadi.' });
  }
});

app.post('/api/messages', async (request, response) => {
  const parsed = RequestSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'So‘rov noto‘g‘ri. Xabar 1–4000 belgi bo‘lishi kerak.' });
    return;
  }

  try {
    const result = 'retryMessageId' in parsed.data
      ? await chatService.retryMessage(parsed.data.retryMessageId)
      : await chatService.sendMessage(parsed.data.content);
    response.status('failed' in result && result.failed ? 502 : 200).json(result);
  } catch (error) {
    if (error instanceof Error && error.message === 'Qayta yuboriladigan foydalanuvchi xabari topilmadi') {
      response.status(404).json({ error: error.message });
      return;
    }
    console.error('Xabarni yuborishda xato:', error);
    response.status(500).json({ error: 'Xabarni saqlab bo‘lmadi. Keyinroq qayta urinib ko‘ring.' });
  }
});

// In production, serve the Vite build from this same origin so /api requests
// do not need cross-origin configuration. In local development Vite serves UI.
const clientDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false }));
  app.get('/{*path}', (request, response, next) => {
    if (request.path.startsWith('/api/')) return next();
    response.sendFile(resolve(clientDist, 'index.html'));
  });
}

// Vercel imports the Express app as a serverless function. Keep the local
// development server available without binding a port in the serverless runtime.
if (process.env.VERCEL !== '1') {
  const port = Number(process.env.PORT ?? 3001);
  app.listen(port, () => {
    console.log(`Suhbatdosh API ${port}-portda ishga tushdi (${apiKey ? 'Gemini' : 'Mock'} rejim)`);
  });
}

export default app;
