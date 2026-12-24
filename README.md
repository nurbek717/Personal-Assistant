from pathlib import Path

content = """# Живой собеседник — Madina

Веб-приложение для общения с виртуальным персонажем Мадиной. AI генерирует ответы, запоминает важные факты из диалогов и адаптирует стиль общения.

## Возможности

- Чат с виртуальным персонажем.

- Сохранение истории переписки.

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

"""

path = Path("/mnt/data/README.md")

path.write_text(content, encoding="utf-8")

print("README.md создан в корректном Markdown-формате.")
