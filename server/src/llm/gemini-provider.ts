import { GoogleGenAI, Type } from '@google/genai';
import { readFileSync } from 'node:fs';
import { ChatResponseSchema, type GenerateReplyInput, type LlmProvider } from './provider.js';

const character = JSON.parse(
  readFileSync(new URL('../../../character.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    reply: { type: Type.STRING },
    userTone: {
      type: Type.STRING,
      enum: ['warm', 'neutral', 'rough', 'sad', 'curious'],
    },
    newFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
    topics: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['reply', 'userTone', 'newFacts', 'topics'],
};

export class GeminiProvider implements LlmProvider {
  private readonly client: GoogleGenAI;
  private readonly model: string;

  constructor(apiKey: string, model: string) {
    this.client = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: 20_000 },
    });
    this.model = model;
  }

  async generateReply({ message, history, context }: GenerateReplyInput) {
    const conversation = (context?.history ?? history)
      .map((item) => `${item.role === 'USER' ? 'Foydalanuvchi' : 'Madina'}: ${item.content}`)
      .join('\n');
    const prompt = [
      'Sen Madina ismli, 24 yoshli, Toshkentda yashaydigan illyustratorsan.',
      'Xarakter va biografiya:',
      JSON.stringify(character),
      'Samimiy va tabiiy o‘zbek tilida yoz. Bilmagan narsangni ochiq ayt.',
      'Foydalanuvchining his-tuyg‘ularini aniq bilishingni da’vo qilma; kerak bo‘lsa, muloyim so‘ra.',
      'userTone maydonida foydalanuvchi xabarining ohangini tanla. Mood yoki boshqa holatni o‘zgartirishga urinma.',
      'newFacts maydoniga faqat foydalanuvchi aniq aytgan, keyin eslab qolishga arziydigan faktlarni yoz.',
      context ? `Joriy kayfiyat qiymatlari (faqat kontekst, ularni o‘zgartirma): ${JSON.stringify(context.mood)}` : '',
      context?.facts.length ? `Saqlangan muhim faktlar:\n${JSON.stringify(context.facts)}` : '',
      context?.stories?.length
        ? `Do‘stlar hikoyasidagi tasdiqlangan voqealar. Davom ettirayotganda ularga zid yangi voqea o‘ylab topma:\n${JSON.stringify(context.stories)}`
        : '',
      context?.news?.items.length
        ? `Yangilik haqida savol bo‘lsa, faqat quyidagi sarlavha, manba, sana va havolalarga tayan. Maqola matni berilmagan, shuning uchun undagi tafsilotlarni o‘ylab topma. isSample=true bo‘lgan ma’lumotni haqiqiy yangilik deb aytma:\n${JSON.stringify(context.news)}`
        : 'Yangiliklar matni berilmagan; yangilik haqida faktlarni o‘ylab topma.',
      context?.preferences
        ? `Foydalanuvchi uslubi sozlamalari: replyLength=${context.preferences.replyLength} (1 qisqa, 2 o‘rtacha, 3 batafsil), initiative=${context.preferences.initiative} (past qiymat kam savol, yuqori qiymat ko‘proq tashabbus), topicWeight=${context.preferences.topicWeight} (foydalanuvchi qiziqqan mavzuga ko‘proq e’tibor). Shu qiymatlarni javob uslubida qo‘lla, lekin ularni o‘zing o‘zgartirma.`
        : '',
      conversation ? `Oldingi suhbat:\n${conversation}` : '',
      `Hozirgi xabar: ${message}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const result = await this.client.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema,
        temperature: 0.8,
      },
    });

    if (!result.text) {
      throw new Error('Gemini bo‘sh javob qaytardi');
    }

    return ChatResponseSchema.parse(JSON.parse(result.text));
  }
}
