Живой собеседник — Madina

Веб-приложение для общения с виртуальным персонажем Мадиной. Приложение сохраняет историю диалога, запоминает важные факты о пользователе, отслеживает настроение персонажа и адаптирует стиль ответов.

Возможности

* Чат с виртуальным персонажем Madina.
* Сохранение истории сообщений в PostgreSQL.
* Память о важных фактах из диалога.
* Система настроения персонажа.
* Изменение стиля и длины ответов.
* Оценка ответов (Like / Dislike).
* Сюжетные события и персонажи.
* Отображение новостей из RSS/Atom.
* Поддержка Google Gemini и локального MockProvider.

Технологии

* Frontend: React, Vite, TypeScript.
* Backend: Node.js, Express, TypeScript.
* Database: PostgreSQL, Prisma ORM.
* AI: Google Gemini (@google/genai).
* Validation: Zod.
* News: RSS/Atom.

Требования

* Node.js 20.19+ или 22.12+.
* npm.
* Docker Desktop и Docker Compose.
* Gemini API Key (необязательно).

Локальный запуск

1. Клонирование проекта

git clone <repository-url>
cd <project-folder>

2. Настройка окружения

Скопируйте .env.example в .env в корне проекта:

cp .env.example .env

При необходимости настройте параметры PostgreSQL и добавьте GEMINI_API_KEY.

Для локального запуска сервер также должен иметь файл server/.env:

cp .env server/.env

3. Установка зависимостей

cd client
npm install
cd ../server
npm install

4. Запуск PostgreSQL

Из корневой папки проекта выполните:

docker compose up -d db

5. Настройка базы данных

Перейдите в папку server:

npm run db:generate
npm run db:migrate:deploy
npm run db:seed

6. Запуск Backend

В папке server:

npm run dev

API будет доступен по адресу:

http://localhost:3001

7. Запуск Frontend

Откройте второй терминал:

cd client
npm run dev

Frontend будет доступен по адресу:

http://localhost:5173

Vite автоматически перенаправляет запросы /api на Backend.

Проверка работы

Проверка состояния API:

curl http://localhost:3001/api/health

Ожидаемый ответ:

{
  "status": "ok",
  "service": "suhbatdosh-api"
}

Проверка сборки и тестов:

cd server
npm run build
npm run test:unit
cd ../client
npm run build

Структура проекта

project/
├── client/          # React frontend
├── server/          # Express backend
│   └── prisma/      # Prisma schema и миграции
├── docker-compose.yml
├── .env.example
└── README.md

AI Provider

Приложение поддерживает два режима:

* Google Gemini — генерация ответов с помощью AI.
* MockProvider — демонстрационный режим без API-ключа.

Если GEMINI_API_KEY не указан, автоматически используется MockProvider.

Примечание

Проект предназначен для демонстрации персонализированного AI-общения. В текущей версии отсутствуют пользовательская авторизация и разделение данных между несколькими пользователями.
