# Живой собеседник — Madina

## Vercel + Supabase deploy

Vercel Services frontend (`client`) va Express API (`server`) ni bitta project va domen ostida deploy qiladi. PostgreSQL uchun Supabase kerak; `vercel.json` frontend/API yo‘nalishini belgilaydi, backend build’ida Prisma Client yaratiladi va server TypeScript kodi yig‘iladi. Migratsiya va seed esa bazaga bir marta (yoki schema o‘zgarganda) qo‘lda qo‘llanadi — bu build’ning Supabase ulanish xatolari sabab yiqilishini va Preview deploy’lar production bazani o‘zgartirishini oldini oladi.

1. GitHub’da private repository yarating va loyiha fayllarini yuboring. `.env`, parollar va API kalitlarini Git’ga qo‘shmang.
2. Supabase’da project yarating. **Connect → ORM → Prisma** bo‘limidan **Transaction pooler** (`6543`) va **Session pooler** (`5432`) ulanish satrlarini oling. `[YOUR-PASSWORD]` ni database parolingizga almashtiring; maxsus belgilar bo‘lsa, faqat parol qismini URL-encode qiling.
3. Ulanish satrlarini tayyorlang:
   - `DATABASE_URL` (Transaction pooler, `6543`): oxiriga `pgbouncer=true&schema=public&sslmode=require` qo‘shing (`?` bo‘lsa `&` bilan). Misol: `postgresql://postgres.<ref>:<password>@<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&schema=public&sslmode=require`.
   - `DIRECT_URL` (Session pooler, `5432`): oxiriga `schema=public&sslmode=require` qo‘shing (`pgbouncer=true` **qo‘shmang**).
4. Bir marta bazaga migratsiya va boshlang‘ich ma’lumotlarni (`seed`) qo‘llang (`server` papkasida):
   ```bash
   cd server
   DATABASE_URL="<transaction-pooler-url>" DIRECT_URL="<session-pooler-url>" npm run db:migrate:deploy
   DATABASE_URL="<transaction-pooler-url>" DIRECT_URL="<session-pooler-url>" npm run db:seed
   ```
5. Vercel’da **Add New → Project** ni tanlab repository’ni import qiling. Root Directory `./` bo‘lsin, `vercel.json` dagi multi-service sozlamalarini o‘qitish uchun **Import multi-service project** / `Services` ni tanlang.
6. Environment Variables qismiga `DATABASE_URL` va `DIRECT_URL` ni kiriting. Ixtiyoriy `GEMINI_API_KEY`, `GEMINI_MODEL` (`gemini-3.5-flash-lite`) va `NEWS_RSS_URL` (`https://kun.uz/news/rss`) ni ham qo‘shing. (`GEMINI_API_KEY` bo‘lmasa `MockProvider` ishlaydi.)
7. Deploy qiling. Build tugagach, `https://<vercel-domain>/api/health` manzilida `{"status":"ok","service":"suhbatdosh-api"}` javobini tekshiring. Keyin bosh sahifadan chatga xabar yuboring.

Schema o‘zgarganda yangi Prisma migration commit qilib, 4-bosqichdagi `npm run db:migrate:deploy` buyrug‘ini yana bajaring.

## O‘zbekcha tarjima

Bu hujjatning ruscha qismi yuqorida, uning o‘zbekcha tarjimasi shu bo‘limdan boshlanadi.

## О проекте

«Живой собеседник» — веб-чат с персонажем Мадиной: ей 24 года, она живёт в Ташкенте и работает иллюстратором. Приложение хранит сообщения, важные факты о собеседнике, состояние настроения, сюжетные события друзей, новости RSS и параметры стиля ответа.

Состояние и правила изменения настроения и настроек контролирует серверный код. LLM формирует текст ответа и предлагает тон, темы и факты; перед сохранением результат проверяется схемой Zod. Без ключа Gemini приложение использует MockProvider.

## Технологии

- Клиент: React, Vite и TypeScript.
- Сервер: Express и TypeScript.
- База данных: PostgreSQL, доступ через Prisma.
- LLM: Google Gemini через `@google/genai`, либо локальный MockProvider.
- Новости: RSS/Atom с кэшем в памяти и PostgreSQL.

## Требования

- Node.js 20.19+ или 22.12+ (текущий Vite 7 этого требует).
- npm.
- Docker Desktop с Docker Compose либо установленный PostgreSQL.
- Ключ Gemini необязателен: без него работает MockProvider.

## Быстрый запуск

1. Скопируйте `.env.example` в `.env` в корне проекта. При необходимости измените параметры PostgreSQL и добавьте `GEMINI_API_KEY`.
2. Установите зависимости отдельно для клиента и сервера:

```bash
cd client && npm install
cd ../server && npm install
```

3. Из корня проекта запустите PostgreSQL и скопируйте настройки окружения для сервера:

```bash
docker compose up -d db
cp .env server/.env
```

По умолчанию база доступна на `localhost:5433`. Порт выбран так, потому что стандартный порт PostgreSQL на компьютере может быть занят. Пароль из `.env.example` предназначен только для локального примера; задайте собственный пароль перед публикацией или сетевым доступом.

4. В папке `server` примените миграции, создайте Prisma Client и добавьте исходные данные:

```bash
npm run db:migrate:deploy
npm run db:generate
npm run db:seed
```

5. В первом терминале запустите API из папки `server`:

```bash
npm run dev
```

6. Во втором терминале запустите клиент из папки `client`:

```bash
npm run dev
```

Откройте адрес Vite, который появится в терминале (обычно `http://localhost:5173`). Vite перенаправляет запросы `/api` на API-сервер `http://localhost:3001`.

Для подключения к уже работающему PostgreSQL задайте корректный `DATABASE_URL` в `.env`. Prisma schema находится в `server/prisma/schema.prisma`.

## Переменные окружения

| Переменная | Назначение |
| --- | --- |
| `PORT` | Порт Express API; по умолчанию `3001`. |
| `POSTGRES_USER` | Пользователь контейнера PostgreSQL. |
| `POSTGRES_PASSWORD` | Пароль контейнера PostgreSQL. Замените примерный пароль для своей среды. |
| `POSTGRES_DB` | Имя базы данных контейнера. |
| `DATABASE_URL` | Строка подключения Prisma к PostgreSQL; для Supabase используйте Transaction pooler. |
| `DIRECT_URL` | Прямое подключение Prisma CLI; для Supabase используйте Session pooler для миграций. |
| `GEMINI_API_KEY` | Необязательный ключ Gemini. Пустое значение включает MockProvider. |
| `GEMINI_MODEL` | Имя модели; значение по умолчанию — `gemini-3.5-flash-lite`. |
| `NEWS_RSS_URL` | URL RSS/Atom-ленты; в примере используется лента Kun.uz. |

Корневой `.env` используется Docker Compose. Сервер загружает `.env` из своей рабочей папки (`server/.env`), поэтому перед запуском API скопируйте туда корневой `.env` либо создайте `server/.env` с теми же переменными. Не публикуйте реальные ключи и пароли.

## Что хранится в PostgreSQL

- `Message` — сообщения пользователя и Мадины, статус, JSON-метаданные и оценка ответа.
- `UserFact` — нормализованные факты, извлечённые из сообщений.
- `MoodState` и `MoodLog` — текущие значения настроения и журнал изменений с причинами.
- `Friend`, `StoryArc`, `StoryStep`, `Event` — друзья персонажа, этапы сюжетов и произошедшие события.
- `Preference` — параметры длины ответа, инициативности и веса интересующих тем.
- `NewsItem` — сохранённые элементы ленты RSS/Atom.

Seed создаёт исходное состояние настроения, три параметра, трёх друзей и сюжетные этапы. Повторный запуск seed обновляет/добавляет эти исходные записи через upsert.

## Логика приложения

### Сообщения и память

`POST /api/messages` сначала сохраняет сообщение пользователя, затем собирает контекст и запрашивает ответ. При ошибке сообщение остаётся в базе со статусом ошибки; его можно отправить повторно. Повторная отправка ссылается на исходное сообщение и не создаёт ещё одно пользовательское сообщение.

`MemoryService` извлекает из ответа предложенные факты, нормализует и сохраняет их без точных повторов. `ContextBuilder` передаёт модели наиболее релевантные факты, последние 20 сообщений, настроение, текущие параметры, недавние сюжетные события и новости. История сообщений не очищается автоматически.

### Настроение

Начальные значения: радость — 60, энергия — 70, тревога — 20 (шкала 0–100). Правила находятся в `server/src/services/mood-rules.ts`:

- тёплые или позитивные слова: радость `+8`;
- грубые слова: радость `−10`;
- сообщение о проблеме или близком экзамене: тревога `+12`;
- сообщение об успехе: энергия `+10`;
- новый этап истории друга: радость и энергия по `+5`;
- в период с 22:00 до 06:00 по Ташкенту: энергия `−20`.

Значения ограничены диапазоном 0–100. После прошедшего времени настроение приближается к исходному значению на 10% за час. Изменения с причиной записываются в `MoodLog`. Это простые правила по ключевым словам, а не полноценное распознавание эмоций.

### Сюжеты и новости

Если с последнего продвижения сюжета прошло не менее шести часов, `StoryService` записывает следующий заранее заданный этап. Кнопка демонстрации времени позволяет проверить это вручную. Тексты этих сюжетов вымышлены и помечаются в интерфейсе.

`NewsService` читает RSS/Atom по `NEWS_RSS_URL`, ограничивает запрос по времени, сохраняет заголовок, источник, дату и ссылку. Результат кэшируется на 30 минут. При недоступной ленте используются сохранённые записи; если их нет, интерфейс показывает явно обозначенный образец. Образец не является реальной новостью. Модель получает только заголовки и метаданные, не полный текст статей.

### Адаптация и сброс

| Параметр | Начальное значение | Границы |
| --- | ---: | ---: |
| `replyLength` | 2 | 1–3 |
| `initiative` | 0.5 | 0.2–0.8 |
| `topicWeight` | 1.0 | 0.3–2.0 |

Кнопки «короче», «подробнее» и «меньше вопросов» меняют ограниченные сервером параметры. Like повышает `topicWeight` на 0.2, dislike понижает на 0.2; повторная смена оценки корректирует только разницу. Кнопка сброса возвращает эти три параметра к исходным значениям. Она не удаляет сообщения, факты, настроение, сюжеты или описание персонажа.

У завершённого ответа хранится снимок настроения, выбранных фактов и параметров, переданных в контекст. Панель «Почему такой ответ?» показывает этот снимок.

## API и проверка вручную

- `GET /api/health` — проверка доступности API.
- `GET /api/messages`, `POST /api/messages` — история и отправка/повтор сообщения.
- `GET /api/profile` — профиль персонажа, настроение и сводка сюжетов.
- `GET /api/preferences`, `POST /api/preferences/style`, `POST /api/preferences/reset` — параметры ответа.
- `POST /api/messages/:id/feedback` — оценка завершённого ответа (`LIKE` или `DISLIKE`).
- `GET /api/news` — новости и статус источника.
- `GET /api/stories`, `POST /api/stories/advance-demo` — сюжеты и демонстрационное продвижение времени.

Рекомендуемый сценарий:

1. Запустите приложение без `GEMINI_API_KEY` и убедитесь, что API работает в режиме Mock.
2. Напишите: «Mening ismim Sa, ertaga imtihonim bor». Затем спросите, как вас зовут или что у вас завтра.
3. Нажмите «короче», отправьте новый вопрос и сравните длину ответа. Нажмите сброс и проверьте исходные значения.
4. Оцените ответ лайком или дизлайком и проверьте сохранённую оценку.
5. Нажмите кнопку продвижения времени, проверьте новое событие истории и изменение настроения.
6. Откройте ссылку новости и убедитесь, что она ведёт к источнику.
7. Проверьте интерфейс на ширине 375 px и 1440 px, включая мобильное меню профиля.

Команды проверки сборки и модульных проверок:

```bash
cd server && npm run build && npm run test:unit
cd ../client && npm run build
```

## Ограничения

- MockProvider предназначен для локальной демонстрации; его ответы шаблонные.
- Gemini требует действующий ключ и доступность внешнего сервиса. При ошибке генерации сообщение пользователя сохраняется.
- Правила настроения основаны на ограниченном списке ключевых слов.
- RSS содержит заголовки и метаданные; приложение не извлекает и не проверяет содержание полной статьи.
- Демо-продвижение времени изменяет сюжетные события в базе.
- Интерфейс и сценарий рассчитаны на одного локального пользователя; аутентификация и разделение данных пользователей не реализованы.

---

## O‘zbekcha tarjima

### Loyiha haqida

«Живой собеседник» — Madina ismli personaj bilan veb-suhbat. Madina 24 yoshda, Toshkentda yashaydi va illyustrator. Dastur xabarlar, suhbatdosh haqidagi muhim faktlar, kayfiyat holati, do‘stlarning hikoya voqealari, RSS yangiliklari va javob uslubi sozlamalarini saqlaydi.

Kayfiyat va sozlamalarni o‘zgartirish qoidalarini server kodi boshqaradi. LLM javob matnini tuzadi va ohang, mavzular hamda yangi faktlarni taklif qiladi; saqlashdan oldin natija Zod sxemasi bilan tekshiriladi. Gemini kaliti bo‘lmasa, `MockProvider` ishlaydi.

### Texnologiyalar

- Client: React, Vite va TypeScript.
- Server: Express va TypeScript.
- Ma’lumotlar bazasi: PostgreSQL, Prisma orqali ulanadi.
- LLM: `@google/genai` orqali Google Gemini yoki mahalliy `MockProvider`.
- Yangiliklar: RSS/Atom; kesh xotirada va PostgreSQL’da saqlanadi.

### Talablar

- Node.js 20.19+ yoki 22.12+ (hozirgi Vite 7 shu versiyalarni talab qiladi).
- npm.
- Docker Desktop va Docker Compose yoki o‘rnatilgan PostgreSQL.
- Gemini kaliti shart emas; kalitsiz `MockProvider` ishlaydi.

### Tez ishga tushirish

1. Loyiha ildizidagi `.env.example` faylini `.env` ga nusxalang. Kerak bo‘lsa PostgreSQL sozlamalarini o‘zgartiring va `GEMINI_API_KEY` kiriting.
2. Client va server papkalarida alohida dependency’larni o‘rnating:

```bash
cd client && npm install
cd ../server && npm install
```

3. Loyiha ildizidan PostgreSQL’ni ishga tushirib, server uchun muhit sozlamalarini nusxalang:

```bash
docker compose up -d db
cp .env server/.env
```

Standart holatda baza `localhost:5433` da bo‘ladi. Kompyuteringizdagi odatiy PostgreSQL porti band bo‘lishi mumkinligi uchun 5433 tanlangan. `.env.example` dagi parol faqat mahalliy namuna uchun; loyihani tarqatishdan yoki tarmoqqa ochishdan oldin o‘zingiznikiga almashtiring.

4. `server` papkasida migratsiyalarni qo‘llang, Prisma Client yarating va boshlang‘ich ma’lumotlarni yuklang:

```bash
npm run db:migrate:deploy
npm run db:generate
npm run db:seed
```

5. Birinchi terminalda `server` papkasidan API’ni ishga tushiring:

```bash
npm run dev
```

6. Ikkinchi terminalda `client` papkasidan interfeysni ishga tushiring:

```bash
npm run dev
```

Terminalda chiqqan Vite manzilini oching (odatda `http://localhost:5173`). Vite `/api` so‘rovlarini `http://localhost:3001` dagi API serverga yo‘naltiradi.

Alohida ishlayotgan PostgreSQL’dan foydalanish uchun `.env` ichidagi `DATABASE_URL` ni moslang. Prisma sxemasi `server/prisma/schema.prisma` faylida.

### Muhit o‘zgaruvchilari

| O‘zgaruvchi | Vazifasi |
| --- | --- |
| `PORT` | Express API porti; odatda `3001`. |
| `POSTGRES_USER` | PostgreSQL konteyneri foydalanuvchisi. |
| `POSTGRES_PASSWORD` | PostgreSQL konteyneri paroli. Namuna parolini o‘z muhitingiz uchun almashtiring. |
| `POSTGRES_DB` | Konteynerdagi baza nomi. |
| `DATABASE_URL` | Prisma’ning PostgreSQL’ga ulanish manzili; Supabase uchun Transaction pooler ishlatiladi. |
| `DIRECT_URL` | Prisma CLI migratsiyalari uchun ulanish manzili; Supabase’da Session pooler ishlatiladi. |
| `GEMINI_API_KEY` | Gemini uchun ixtiyoriy kalit. Bo‘sh bo‘lsa, `MockProvider` ishlaydi. |
| `GEMINI_MODEL` | Model nomi; standart qiymati `gemini-3.5-flash-lite`. |
| `NEWS_RSS_URL` | RSS/Atom lenta manzili; namunada Kun.uz lentasi ishlatilgan. |

Loyiha ildizidagi `.env` Docker Compose tomonidan ishlatiladi. Server esa o‘z ishchi papkasidagi (`server/.env`) faylni yuklaydi. Shuning uchun API’ni ishga tushirishdan oldin ildizdagi `.env` ni u yerga nusxalang yoki `server/.env` yarating. Haqiqiy kalit va parollarni oshkor qilmang.

### PostgreSQL’da nimalar saqlanadi

- `Message` — foydalanuvchi va Madinaning xabarlari, holati, JSON metadata va javob bahosi.
- `UserFact` — xabarlardan ajratilgan va takrorlanmaydigan faktlar.
- `MoodState` va `MoodLog` — joriy kayfiyat va sabab ko‘rsatilgan o‘zgarishlar tarixi.
- `Friend`, `StoryArc`, `StoryStep`, `Event` — personaj do‘stlari, hikoya bosqichlari va voqealar.
- `Preference` — javob uzunligi, tashabbus va qiziqtirgan mavzular og‘irligi parametrlari.
- `NewsItem` — RSS/Atom lentasidan olingan saqlangan yangiliklar.

Seed boshlang‘ich kayfiyat, uchta parametr, uchta do‘st va hikoya bosqichlarini yaratadi. Seed qayta ishga tushsa, upsert orqali shu boshlang‘ich yozuvlarni yangilaydi yoki qo‘shadi.

### Dastur mantig‘i

#### Xabarlar va xotira

`POST /api/messages` avval foydalanuvchi xabarini saqlaydi, so‘ng kontekst yig‘ib javob so‘raydi. Xatolik bo‘lsa, xabar xato holati bilan bazada qoladi va qayta yuborilishi mumkin. Qayta yuborish dastlabki xabarga ulanadi; yana bitta foydalanuvchi xabari yaratmaydi.

`MemoryService` javobda taklif qilingan faktlarni ajratib, normalizatsiya qilib, aniq takrorlarsiz saqlaydi. `ContextBuilder` modelga eng tegishli faktlar, so‘nggi 20 ta xabar, kayfiyat, joriy parametrlar, oxirgi hikoya voqealari va yangiliklarni beradi. Xabarlar tarixi avtomatik o‘chirilmaydi.

#### Kayfiyat

Boshlang‘ich qiymatlar: quvonch — 60, energiya — 70, xavotir — 20 (0–100 oralig‘i). Qoidalar `server/src/services/mood-rules.ts` faylida:

- iliq yoki ijobiy so‘zlar: quvonch `+8`;
- qo‘pol so‘zlar: quvonch `−10`;
- muammo yoki yaqin imtihon haqida xabar: xavotir `+12`;
- muvaffaqiyat haqida xabar: energiya `+10`;
- do‘st hikoyasining yangi bosqichi: quvonch va energiya `+5` dan;
- Toshkent vaqti bilan 22:00–06:00 oralig‘ida: energiya `−20`.

Qiymatlar 0–100 bilan cheklanadi. Vaqt o‘tishi bilan kayfiyat har soatda boshlang‘ich qiymatga 10% yaqinlashadi. Sababi bilan bo‘lgan o‘zgarishlar `MoodLog` ga yoziladi. Bular cheklangan kalit so‘zlarga asoslangan sodda qoidalar; to‘liq his-tuyg‘u aniqlash emas.

#### Hikoyalar va yangiliklar

Hikoya oxirgi marta siljiganidan beri kamida olti soat o‘tsa, `StoryService` oldindan belgilangan keyingi bosqichni yozadi. Vaqtni oldinga surish tugmasi buni qo‘lda tekshirishga yordam beradi. Hikoya matnlari uydirma, interfeysda shunday deb belgilanadi.

`NewsService` `NEWS_RSS_URL` orqali RSS/Atom o‘qiydi, so‘rov vaqtini cheklaydi, sarlavha, manba, sana va havolani saqlaydi. Natija 30 daqiqa keshda turadi. Lenta ishlamasa, saqlangan yozuvlar ko‘rsatiladi; ular ham bo‘lmasa, interfeys namuna ekanini aniq ko‘rsatadi. Namuna haqiqiy yangilik emas. Modelga faqat sarlavha va metadata beriladi, maqolaning to‘liq matni emas.

#### Moslashuv va reset

| Parametr | Boshlang‘ich qiymat | Chegara |
| --- | ---: | ---: |
| `replyLength` | 2 | 1–3 |
| `initiative` | 0.5 | 0.2–0.8 |
| `topicWeight` | 1.0 | 0.3–2.0 |

“Qisqaroq”, “batafsil” va “kamroq savol” tugmalari server chegaralagan parametrlarni o‘zgartiradi. Like `topicWeight` ni 0.2 oshiradi, dislike 0.2 kamaytiradi; bahoni qayta almashtirish faqat farq miqdorini tuzatadi. Reset uchta parametrni boshlang‘ich qiymatlariga qaytaradi. U xabarlar, faktlar, kayfiyat, hikoyalar yoki personaj tavsifini o‘chirmaydi.

Yakunlangan javobda kontekstga yuborilgan kayfiyat, tanlangan faktlar va parametrlar nusxasi saqlanadi. “Nega shunday javob?” paneli aynan shu nusxani ko‘rsatadi.

### API va qo‘lda tekshirish

- `GET /api/health` — API ishlayotganini tekshiradi.
- `GET /api/messages`, `POST /api/messages` — suhbat tarixi, xabar yuborish va qayta yuborish.
- `GET /api/profile` — personaj profili, kayfiyati va hikoyalar haqida qisqa ma’lumot.
- `GET /api/preferences`, `POST /api/preferences/style`, `POST /api/preferences/reset` — javob parametrlari.
- `POST /api/messages/:id/feedback` — yakunlangan javobni baholash (`LIKE` yoki `DISLIKE`).
- `GET /api/news` — yangiliklar va manba holati.
- `GET /api/stories`, `POST /api/stories/advance-demo` — hikoyalar va vaqtni namoyish uchun surish.

Tavsiya etilgan tekshirish ketma-ketligi:

1. `GEMINI_API_KEY` siz ishga tushiring va API `Mock` rejimida ekanini ko‘ring.
2. “Mening ismim Sa, ertaga imtihonim bor” deb yozing. Keyin ismingizni yoki ertaga nima borligini so‘rang.
3. “Qisqaroq” ni bosing, yangi savol yuboring va javob uzunligini solishtiring. Reset bosing va boshlang‘ich qiymatlar qaytganini tekshiring.
4. Javobni like yoki dislike bilan baholab, baho saqlanganini tekshiring.
5. Vaqtni oldinga surish tugmasini bosib, yangi hikoya voqeasi va kayfiyat o‘zgarishini ko‘ring.
6. Yangilik havolasini ochib, asl manbaga olib borishini tekshiring.
7. Interfeysni 375px va 1440px kenglikda, mobil profil menyusi bilan ko‘ring.

Build va modul tekshiruvlari uchun buyruqlar:

```bash
cd server && npm run build && npm run test:unit
cd ../client && npm run build
```

### Cheklovlar

- `MockProvider` mahalliy namoyish uchun; javoblari shablon asosida.
- Gemini ishlashi uchun haqiqiy kalit va tashqi servisga ulanish kerak. Javob yaratish xatosida foydalanuvchi xabari bazada qoladi.
- Kayfiyat qoidalari cheklangan kalit so‘zlarga asoslanadi.
- RSS sarlavha va metadata beradi; dastur maqolaning to‘liq mazmunini yuklab, tekshirmaydi.
- Demo vaqtini surish bazadagi hikoya voqealarini o‘zgartiradi.
- Interfeys bitta mahalliy foydalanuvchi ssenariysiga mo‘ljallangan; autentifikatsiya va foydalanuvchilar ma’lumotini ajratish amalga oshirilmagan.
