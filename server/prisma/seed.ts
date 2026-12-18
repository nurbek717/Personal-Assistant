import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const initialFriends = [
  {
    name: 'Lola',
    description: 'Madina bilan san’at kursida tanishgan, fotografiyani yaxshi ko‘radi.',
    arcTitle: 'Lolaning foto loyihasi',
    steps: [
      { position: 1, title: 'Yangi g‘oya', content: 'Lola Toshkent ko‘chalarini suratga oladigan kichik loyiha boshlamoqchi.' },
      { position: 2, title: 'Birinchi suratlar', content: 'Lola dastlabki suratlarni oldi va Madinadan ranglar bo‘yicha fikr so‘radi.' },
      { position: 3, title: 'Suratlar tanlovi', content: 'Lola eng yoqqan suratlarini tanlab, ularni kichik turkumga ajratdi.' },
      { position: 4, title: 'Loyihani ulashish', content: 'Lola foto turkumini studiyadagi do‘stlariga ko‘rsatdi va yangi g‘oyalar oldi.' },
    ],
  },
  {
    name: 'Aziz',
    description: 'Madina bilan bolalikdan do‘st, hazilkash va musiqa ishqibozi.',
    arcTitle: 'Azizning musiqa kechasi',
    steps: [
      { position: 1, title: 'Reja', content: 'Aziz do‘stlari bilan kichik musiqa kechasini tashkil qilmoqchi.' },
      { position: 2, title: 'Tayyorgarlik', content: 'Aziz ijro etiladigan qo‘shiqlar ro‘yxatini tuzishni boshladi.' },
      { position: 3, title: 'Ro‘yxat tayyor', content: 'Aziz do‘stlaridan qo‘shiqlar taklifini olib, ijro ro‘yxatini yakunladi.' },
      { position: 4, title: 'Musiqa kechasi', content: 'Musiqa kechasi yaxshi o‘tdi, do‘stlar keyingi uchrashuvni ham rejalashtirishdi.' },
    ],
  },
  {
    name: 'Malika',
    description: 'Madina bilan bir ijodiy studiyada ishlaydigan dizayner.',
    arcTitle: 'Malikaning ko‘rgazma rejasi',
    steps: [
      { position: 1, title: 'Taklif', content: 'Malika studiyada yosh ijodkorlar ishlaridan ko‘rgazma qilish fikrini aytdi.' },
      { position: 2, title: 'Joy tanlash', content: 'Malika ko‘rgazma uchun qulay joylar ro‘yxatini yig‘moqda.' },
      { position: 3, title: 'Ishlar yig‘ildi', content: 'Malika ko‘rgazmada qatnashadigan ijodkorlardan ishlarini qabul qila boshladi.' },
      { position: 4, title: 'Ko‘rgazma ochildi', content: 'Yosh ijodkorlar ko‘rgazmasi ochildi va studiyaga ko‘plab mehmonlar keldi.' },
    ],
  },
];

async function main() {
  await prisma.moodState.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default', joy: 60, energy: 70, worry: 20 },
  });

  const preferences = [
    { key: 'replyLength', value: 2, minValue: 1, maxValue: 3 },
    { key: 'initiative', value: 0.5, minValue: 0.2, maxValue: 0.8 },
    { key: 'topicWeight', value: 1, minValue: 0.3, maxValue: 2 },
  ];

  for (const preference of preferences) {
    await prisma.preference.upsert({
      where: { key: preference.key },
      update: {},
      create: preference,
    });
  }

  for (const friendData of initialFriends) {
    const friend = await prisma.friend.upsert({
      where: { name: friendData.name },
      update: { description: friendData.description },
      create: { name: friendData.name, description: friendData.description },
    });
    const arc = await prisma.storyArc.upsert({
      where: { friendId: friend.id },
      update: { title: friendData.arcTitle },
      create: { friendId: friend.id, title: friendData.arcTitle },
    });

    for (const step of friendData.steps) {
      await prisma.storyStep.upsert({
        where: { arcId_position: { arcId: arc.id, position: step.position } },
        update: { title: step.title, content: step.content },
        create: { ...step, arcId: arc.id },
      });
    }
  }
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
