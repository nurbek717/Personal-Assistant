# Живой собеседник — Madina

Веб-приложение для общения с виртуальным персонажем Мадиной. AI генерирует ответы, запоминает важные факты из диалогов и адаптирует стиль общения.

<<<<<<< HEAD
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
=======
## Возможности

- Чат с виртуальным персонажем.

- Сохранение истории переписки.
>>>>>>> 327d552477e936ceb362fd79028b60cb39b88a12

- Память о важных фактах из диалогов.

- Система настроения персонажа.

- Настройка длины и стиля ответов.

- Оценка ответов (Like / Dislike).

- Сюжетные события и персонажи.

- Новости из RSS-лент.

## Технологии

- **Frontend:** React, Vite, TypeScript.

- **Backend:** Node.js, Express, TypeScript.

- **База данных:** PostgreSQL, Prisma ORM.

- **AI:** Google Gemini (`@google/genai`).

- **Валидация:** Zod.

## Требования

- Node.js 20.19+ или 22.12+.

- npm.

- Docker Desktop с Docker Compose.

- Ключ Gemini — необязательно.

## Локальный запуск

### 1. Клонирование репозитория

```bash

git clone <repository-url>

cd <project-folder>

```

### 2. Настройка переменных окружения

В корне проекта создайте `.env` из примера:

```bash

cp .env.example .env

```

Создайте файл окружения для сервера:

```bash

cp .env server/.env

```

При необходимости добавьте в `.env` переменную `GEMINI_API_KEY`. Не публикуйте файл `.env` и секретные ключи.

### 3. Установка зависимостей

Из корневой папки проекта выполните:

```bash

cd client

npm install

cd ../server

npm install

cd ..

```

### 4. Запуск PostgreSQL

Из корневой папки проекта выполните:

```bash

docker compose up -d db

```

Локальная база данных по умолчанию доступна на `localhost:5433`.

### 5. Подготовка базы данных

Перейдите в папку `server`:

```bash

cd server

npm run db:generate

npm run db:migrate:deploy

npm run db:seed

```

### 6. Запуск Backend

В папке `server` запустите API:

```bash

npm run dev

```

API будет доступен по адресу `http://localhost:3001`.

### 7. Запуск Frontend

Откройте второй терминал, перейдите в корневую папку проекта и выполните:

```bash

cd client

npm run dev

```

Откройте `http://localhost:5173` в браузере. Запросы `/api` автоматически перенаправляются на Backend.

## Режимы AI

- **Google Gemini** — генерация ответов с помощью AI при наличии `GEMINI_API_KEY`.

- **MockProvider** — демонстрационный режим, который используется без API-ключа.

## Проверка

Проверка доступности API:

```bash

curl http://localhost:3001/api/health

```

Сборка Backend:

```bash

cd server

npm run build

```

Запуск тестов Backend:

```bash

npm run test:unit

```

Сборка Frontend:

```bash

cd ../client

npm run build

```

## Структура проекта

```text

project/

├── client/       # React-приложение

├── server/       # Express API

│   └── prisma/   # Схема и миграции базы данных

├── docker-compose.yml

├── .env.example

└── README.md

```

## Ограничения

В текущей версии нет пользовательской авторизации и разделения данных между несколькими пользователями. `MockProvider` предназначен для демонстрации и не заменяет полноценную AI-модель.
