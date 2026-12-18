import assert from 'node:assert/strict';
import test from 'node:test';
import { MockProvider } from './mock-provider.js';

test('MockProvider saqlangan ismni eslaydi va savolni yangi fakt deb qabul qilmaydi', async () => {
  const provider = new MockProvider();
  const result = await provider.generateReply({
    message: 'Ismim nima edi?',
    history: [],
    context: {
      mood: { joy: 60, energy: 70, worry: 20 },
      facts: [{ category: 'PERSONAL', subject: 'ism', detail: 'Sa' }],
      history: [],
    },
  });

  assert.equal(result.reply, 'Isming Sa deb aytganding.');
  assert.deepEqual(result.newFacts, []);
});

test('MockProvider sodda ism va ertangi voqea faktlarini ajratadi', async () => {
  const provider = new MockProvider();
  const result = await provider.generateReply({
    message: 'Mening ismim Sa, ertaga imtihonim bor.',
    history: [],
  });

  assert.deepEqual(result.newFacts, [
    'Foydalanuvchining ismi Sa',
    'Foydalanuvchi ertaga imtihonim bor deb aytdi',
  ]);
});
