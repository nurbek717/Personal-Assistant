import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeFact, selectRelevantFacts } from './memory-service.js';

test('ism haqidagi savolda ism fakti yuqoriga chiqadi', () => {
  const facts = [
    { subject: 'reja', detail: 'Foydalanuvchi ertaga imtihonim bor deb aytdi', updatedAt: new Date('2026-12-17T08:00:00Z') },
    { subject: 'ism', detail: 'Sa', updatedAt: new Date('2026-12-17T07:00:00Z') },
  ];

  const selected = selectRelevantFacts('Ismim nima edi?', facts);
  assert.equal(selected[0]?.subject, 'ism');
});

test('mos kalit so‘z bo‘lmasa ham eng yangi faktlar kontekstga kiradi', () => {
  const facts = [
    { subject: 'ism', detail: 'Sa', updatedAt: new Date('2026-12-17T07:00:00Z') },
    { subject: 'qiziqish', detail: 'Rasm chizishni yoqtiradi', updatedAt: new Date('2026-12-17T08:00:00Z') },
  ];

  const selected = selectRelevantFacts('Bugun havo qanday?', facts, 1);
  assert.equal(selected[0]?.subject, 'qiziqish');
});

test('savoldagi “ismim nima” jumlasi foydalanuvchi fakti bo‘lib saqlanmaydi', () => {
  assert.equal(normalizeFact('Foydalanuvchining ismi nima'), null);
});
