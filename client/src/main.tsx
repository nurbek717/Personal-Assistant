import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const apiUrl = (path: string) => `${API_BASE_URL}${path}`;

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'complete' | 'failed';
  replyToId: string | null;
  createdAt: string;
  feedback?: 'like' | 'dislike' | null;
  metadata?: {
    kind?: string;
    storyEventIds?: string[];
    mood?: { joy: number; energy: number; worry: number };
    facts?: Array<{ category: string; subject: string; detail: string }>;
    preferences?: { replyLength: number; initiative: number; topicWeight: number };
  } | null;
};

type PreferenceRow = { key: string; value: number; minValue: number; maxValue: number };
type PreferenceRows = Record<'replyLength' | 'initiative' | 'topicWeight', PreferenceRow>;
type ProfilePayload = {
  character: { name: string; age: number; location: string; occupation: string; personality: string[]; interests: string[] };
  mood: { joy: number; energy: number; worry: number };
  stories: Array<{ friendName: string; title: string; status: string }>;
};

type MessageResult = { user: ChatMessage; assistant: ChatMessage; failed?: boolean };
type NewsItem = {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string | null;
  isSample: boolean;
};
type NewsPayload = {
  items: NewsItem[];
  sourceStatus: 'live' | 'cache' | 'sample';
  source: string | null;
};

type Language = 'uz' | 'ru' | 'en';

const translations = {
  uz: {
    brand: 'Madina bilan suhbat', online: 'Online', active: 'Hozir faol', styleSettings: 'Uslub sozlamalari', advance: 'Vaqtni +6 soat', advancing: 'Vaqt surilmoqda…',
    navChat: 'Suhbat', navMemories: 'Xotiralar', navFriends: 'Do‘stlar', navSettings: 'Sozlamalar', profileLabel: 'Madina profili va kayfiyati', openProfile: 'Personaj va kayfiyat panelini ochish', close: 'Yopish',
    location: 'Toshkent, O‘zbekiston', occupation: 'illyustrator', bio: 'Rasm chizishni, musiqa tinglashni va yangi joylarni kashf qilishni yaxshi ko‘raman.', currentState: 'Hozirgi holati', joy: 'Kayfiyat', energy: 'Energiya', worry: 'Xavotir',
    styleTitle: 'Javob uslubi', styleHint: 'Tanlov keyingi javoblarga ta’sir qiladi.', shorter: 'Qisqaroq', detailed: 'Batafsil', fewerQuestions: 'Kamroq savol', reset: 'Moslashuvni tiklash', replyLength: 'Javob uzunligi', initiative: 'Tashabbus', topicWeight: 'Mavzu e’tibori',
    memoryNotice: 'Xotiralar suhbat davomida saqlanadi.', timePassed: (count: number) => `6 soat o‘tdi — ${count} ta yangi hikoya voqeasi.`, noStory: '6 soat o‘tdi, hozircha hikoyada yangi bosqich yo‘q.',
    news: 'O‘zbekiston yangiliklari', loading: 'Yuklanmoqda', items: (count: number) => `${count} ta yangilik`, view: 'Ko‘rish', fromSource: 'HAQIQIY MANBADAN', fresh: 'Yangi', cache: 'Kesh', sample: 'NAMUNA', rssLoading: 'RSS manbasidan yangiliklar olinmoqda…', sampleNote: 'Bu namuna, haqiqiy yangilik emas.', cached: 'Saqlangan nusxa', rss: 'RSS manbasi', sampleInfo: 'Namuna ma’lumoti', noNews: 'Yangiliklar topilmadi.', newsError: 'Yangiliklar xizmatiga ulanib bo‘lmadi.',
    messagesLoading: 'Xabarlar yuklanmoqda…', greeting: 'Salom! Bugun nimalar haqida gaplashamiz?', storyFiction: 'Uydirma do‘stlar hikoyasi', retry: 'Qayta yuborish', retrying: 'Yuborilmoqda…', why: 'Nega shunday javob?', moodExplain: 'Kayfiyat', joyExplain: 'quvonch', energyExplain: 'energiya', worryExplain: 'xavotir', preferencesExplain: 'Sozlamalar', usedFacts: 'Ishlatilgan faktlar', noFacts: 'bu javobda saqlangan fakt ishlatilmadi', rate: 'Javobni baholash', like: 'Yoqdi', dislike: 'Yoqmadi', typing: 'Madina yozyapti',
    placeholder: 'Xabar yozing…', send: 'Yuborish', shortcut: 'Enter — yuborish · Shift + Enter — yangi qator',
    serverError: 'Serverga ulanib bo‘lmadi. Server ishga tushganini tekshiring.', profileError: 'Personaj profilini yuklab bo‘lmadi.', preferencesError: 'Sozlamalarni serverdan yuklab bo‘lmadi.', messagesError: 'Xabarlarni yuklab bo‘lmadi.', newsLoadError: 'Yangiliklar yuklanmadi.',
    responseError: 'Javob olinmadi. Xabar saqlandi, qayta urinib ko‘ring.', disconnected: 'Ulanish uzildi. Xabar saqlangan bo‘lishi mumkin; tarixni yangilayapman.', retryError: 'Javob olinmadi. Yana urinib ko‘ring.', disconnectedRetry: 'Serverga ulanish uzildi. Xabaringiz tarixda saqlanadi.',
    advanceError: 'Hikoya vaqtini oldinga surib bo‘lmadi.', styleError: 'Sozlamani saqlab bo‘lmadi.', resetError: 'Sozlamalarni tiklab bo‘lmadi.', feedbackError: 'Bahoni saqlab bo‘lmadi.',
    language: 'Til', languageLabel: 'Interfeys tili',
  },
  ru: {
    brand: 'Чат с Мадиной', online: 'В сети', active: 'Сейчас активна', styleSettings: 'Настройки стиля', advance: 'Время +6 часов', advancing: 'Перематываем…',
    navChat: 'Чат', navMemories: 'Воспоминания', navFriends: 'Друзья', navSettings: 'Настройки', profileLabel: 'Профиль и настроение Мадины', openProfile: 'Открыть профиль и настроение', close: 'Закрыть',
    location: 'Ташкент, Узбекистан', occupation: 'иллюстратор', bio: 'Люблю рисовать, слушать музыку и открывать новые места.', currentState: 'Состояние сейчас', joy: 'Настроение', energy: 'Энергия', worry: 'Тревога',
    styleTitle: 'Стиль ответа', styleHint: 'Выбор повлияет на следующие ответы.', shorter: 'Короче', detailed: 'Подробнее', fewerQuestions: 'Меньше вопросов', reset: 'Сбросить адаптацию', replyLength: 'Длина ответа', initiative: 'Инициативность', topicWeight: 'Интерес к темам',
    memoryNotice: 'Воспоминания сохраняются во время беседы.', timePassed: (count: number) => `Прошло 6 часов — новых событий в истории: ${count}.`, noStory: 'Прошло 6 часов, пока новых этапов истории нет.',
    news: 'Новости Узбекистана', loading: 'Загрузка', items: (count: number) => `Новостей: ${count}`, view: 'Открыть', fromSource: 'ИЗ НАСТОЯЩЕГО ИСТОЧНИКА', fresh: 'Новое', cache: 'Кэш', sample: 'ОБРАЗЕЦ', rssLoading: 'Загружаем новости из RSS…', sampleNote: 'Это образец, не настоящая новость.', cached: 'Сохранённая копия', rss: 'Источник RSS', sampleInfo: 'Демонстрационные данные', noNews: 'Новости не найдены.', newsError: 'Не удалось подключиться к новостному сервису.',
    messagesLoading: 'Загружаем сообщения…', greeting: 'Привет! О чём поговорим сегодня?', storyFiction: 'Вымышленная история друзей', retry: 'Повторить', retrying: 'Отправляем…', why: 'Почему такой ответ?', moodExplain: 'Настроение', joyExplain: 'радость', energyExplain: 'энергия', worryExplain: 'тревога', preferencesExplain: 'Настройки', usedFacts: 'Использованные факты', noFacts: 'в этом ответе сохранённые факты не использовались', rate: 'Оценить ответ', like: 'Понравилось', dislike: 'Не понравилось', typing: 'Мадина печатает',
    placeholder: 'Напишите сообщение…', send: 'Отправить', shortcut: 'Enter — отправить · Shift + Enter — новая строка',
    serverError: 'Не удалось подключиться к серверу. Проверьте, запущен ли он.', profileError: 'Не удалось загрузить профиль персонажа.', preferencesError: 'Не удалось загрузить настройки с сервера.', messagesError: 'Не удалось загрузить сообщения.', newsLoadError: 'Не удалось загрузить новости.',
    responseError: 'Не удалось получить ответ. Сообщение сохранено, попробуйте ещё раз.', disconnected: 'Соединение прервано. Обновляем историю сообщений…', retryError: 'Не удалось получить ответ. Попробуйте ещё раз.', disconnectedRetry: 'Соединение с сервером прервано. Сообщение сохранится в истории.',
    advanceError: 'Не удалось перемотать историю.', styleError: 'Не удалось сохранить настройку.', resetError: 'Не удалось сбросить настройки.', feedbackError: 'Не удалось сохранить оценку.',
    language: 'Язык', languageLabel: 'Язык интерфейса',
  },
  en: {
    brand: 'Chat with Madina', online: 'Online', active: 'Active now', styleSettings: 'Reply style', advance: 'Advance 6 hours', advancing: 'Advancing time…',
    navChat: 'Chat', navMemories: 'Memories', navFriends: 'Friends', navSettings: 'Settings', profileLabel: 'Madina’s profile and mood', openProfile: 'Open character profile and mood', close: 'Close',
    location: 'Tashkent, Uzbekistan', occupation: 'illustrator', bio: 'I love drawing, listening to music, and discovering new places.', currentState: 'Current state', joy: 'Mood', energy: 'Energy', worry: 'Worry',
    styleTitle: 'Reply style', styleHint: 'Your choice will affect future replies.', shorter: 'Shorter', detailed: 'More detail', fewerQuestions: 'Fewer questions', reset: 'Reset adaptation', replyLength: 'Reply length', initiative: 'Initiative', topicWeight: 'Topic interest',
    memoryNotice: 'Memories are saved during the conversation.', timePassed: (count: number) => `6 hours passed — ${count} new story event${count === 1 ? '' : 's'}.`, noStory: '6 hours passed, but the story has no new step yet.',
    news: 'Uzbekistan news', loading: 'Loading', items: (count: number) => `${count} news item${count === 1 ? '' : 's'}`, view: 'View', fromSource: 'FROM A LIVE SOURCE', fresh: 'Live', cache: 'Cached', sample: 'SAMPLE', rssLoading: 'Loading news from RSS…', sampleNote: 'This is a sample, not a real news story.', cached: 'Saved copy', rss: 'RSS source', sampleInfo: 'Sample information', noNews: 'No news found.', newsError: 'Could not connect to the news service.',
    messagesLoading: 'Loading messages…', greeting: 'Hi! What would you like to talk about today?', storyFiction: 'Fictional friends’ story', retry: 'Try again', retrying: 'Sending…', why: 'Why this reply?', moodExplain: 'Mood', joyExplain: 'joy', energyExplain: 'energy', worryExplain: 'worry', preferencesExplain: 'Preferences', usedFacts: 'Facts used', noFacts: 'no saved facts were used in this reply', rate: 'Rate this reply', like: 'Like', dislike: 'Dislike', typing: 'Madina is typing',
    placeholder: 'Write a message…', send: 'Send', shortcut: 'Enter to send · Shift + Enter for a new line',
    serverError: 'Could not connect to the server. Check that it is running.', profileError: 'Could not load the character profile.', preferencesError: 'Could not load preferences from the server.', messagesError: 'Could not load messages.', newsLoadError: 'Could not load news.',
    responseError: 'No reply received. Your message was saved; please try again.', disconnected: 'Connection lost. Refreshing conversation history…', retryError: 'No reply received. Please try again.', disconnectedRetry: 'Connection to the server was lost. Your message remains in history.',
    advanceError: 'Could not advance the story time.', styleError: 'Could not save the preference.', resetError: 'Could not reset preferences.', feedbackError: 'Could not save your rating.',
    language: 'Language', languageLabel: 'Interface language',
  },
} as const;

function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('madina-language');
    return saved === 'ru' || saved === 'en' ? saved : 'uz';
  });
  const t = translations[language];
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [newsStatus, setNewsStatus] = useState<NewsPayload['sourceStatus']>('sample');
  const [newsSource, setNewsSource] = useState<string | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [error, setError] = useState('');
  const [newsError, setNewsError] = useState('');
  const [storyNotice, setStoryNotice] = useState('');
  const [preferences, setPreferences] = useState<PreferenceRows | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preferenceBusy, setPreferenceBusy] = useState(false);
  const [profile, setProfile] = useState<ProfilePayload | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('madina-language', language);
    document.documentElement.lang = language;
    document.title = translations[language].brand;
  }, [language]);

  useEffect(() => {
    if (!languageMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLanguageMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [languageMenuOpen]);

  async function loadMessages() {
    const response = await fetch(apiUrl('/api/messages'));
    if (!response.ok) throw new Error(t.messagesError);
    const data = (await response.json()) as { messages: ChatMessage[] };
    setMessages(data.messages);
  }

  async function loadNews() {
    setNewsError('');
    const response = await fetch(apiUrl('/api/news'));
    if (!response.ok) throw new Error(t.newsLoadError);
    const data = (await response.json()) as NewsPayload;
    setNewsItems(data.items);
    setNewsStatus(data.sourceStatus);
    setNewsSource(data.source);
  }

  useEffect(() => {
    loadMessages()
      .catch(() => setError(t.serverError))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    fetch(apiUrl('/api/profile'))
      .then(async (response) => {
        if (!response.ok) throw new Error(t.profileError);
        setProfile(await response.json() as ProfilePayload);
      })
      .catch(() => setError(t.profileError));
  }, []);

  useEffect(() => {
    fetch(apiUrl('/api/preferences'))
      .then(async (response) => {
        if (!response.ok) throw new Error(t.preferencesError);
        const data = (await response.json()) as { preferences: PreferenceRows };
        setPreferences(data.preferences);
      })
      .catch(() => setError(t.preferencesError));
  }, []);

  useEffect(() => {
    loadNews()
      .catch(() => setNewsError(t.newsError))
      .finally(() => setNewsLoading(false));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busyId]);

  function mergeResult(result: MessageResult) {
    setMessages((current) => {
      const byId = new Map(current.map((message) => [message.id, message]));
      byId.set(result.user.id, result.user);
      byId.set(result.assistant.id, result.assistant);
      return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  }

  async function send(content: string) {
    const cleanContent = content.trim();
    if (!cleanContent || busyId || isAdvancing) return;
    setBusyId('new-message');
    setError('');
    setDraft('');
    try {
      const response = await fetch(apiUrl('/api/messages'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: cleanContent }),
      });
      const data = (await response.json()) as MessageResult & { error?: string };
      if (data.user && data.assistant) mergeResult(data);
      if (!response.ok) setError(data.error ?? t.responseError);
    } catch {
      setError(t.disconnected);
      try {
        await loadMessages();
      } catch {
        // Existing messages remain visible while the server is unavailable.
      }
    } finally {
      setBusyId(null);
    }
  }

  async function retry(userMessageId: string) {
    if (busyId) return;
    setBusyId(userMessageId);
    setError('');
    try {
      const response = await fetch(apiUrl('/api/messages'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retryMessageId: userMessageId }),
      });
      const data = (await response.json()) as MessageResult & { error?: string };
      if (data.user && data.assistant) mergeResult(data);
      if (!response.ok) setError(data.error ?? t.retryError);
    } catch {
      setError(t.disconnectedRetry);
      try {
        await loadMessages();
      } catch {
        // Keep the current conversation visible while the server is offline.
      }
    } finally {
      setBusyId(null);
    }
  }

  async function advanceStoryTime() {
    if (isAdvancing || busyId) return;
    setIsAdvancing(true);
    setError('');
    setStoryNotice('');
    try {
      const response = await fetch(apiUrl('/api/stories/advance-demo'), { method: 'POST' });
      const data = (await response.json()) as { events?: unknown[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? t.advanceError);
      await loadMessages();
      const count = data.events?.length ?? 0;
      setStoryNotice(count > 0
        ? t.timePassed(count)
        : t.noStory);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.advanceError);
    } finally {
      setIsAdvancing(false);
    }
  }

  async function changeStyle(style: 'SHORTER' | 'DETAILED' | 'FEWER_QUESTIONS') {
    if (preferenceBusy) return;
    setPreferenceBusy(true);
    try {
      const response = await fetch(apiUrl('/api/preferences/style'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ style }),
      });
      const data = (await response.json()) as { preferences?: PreferenceRows; error?: string };
      if (!response.ok || !data.preferences) throw new Error(data.error ?? t.styleError);
      setPreferences(data.preferences);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.styleError);
    } finally { setPreferenceBusy(false); }
  }

  async function resetPreferences() {
    if (preferenceBusy) return;
    setPreferenceBusy(true);
    try {
      const response = await fetch(apiUrl('/api/preferences/reset'), { method: 'POST' });
      const data = (await response.json()) as { preferences?: PreferenceRows; error?: string };
      if (!response.ok || !data.preferences) throw new Error(data.error ?? t.resetError);
      setPreferences(data.preferences);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.resetError);
    } finally { setPreferenceBusy(false); }
  }

  async function rateMessage(message: ChatMessage, feedback: 'LIKE' | 'DISLIKE') {
    if (preferenceBusy) return;
    setPreferenceBusy(true);
    try {
      const response = await fetch(apiUrl(`/api/messages/${message.id}/feedback`), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ feedback }),
      });
      const data = (await response.json()) as { message?: ChatMessage; preferences?: PreferenceRows; error?: string };
      if (!response.ok || !data.message) throw new Error(data.error ?? t.feedbackError);
      setMessages((current) => current.map((item) => item.id === message.id ? data.message! : item));
      if (data.preferences) setPreferences(data.preferences);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.feedbackError);
    } finally { setPreferenceBusy(false); }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  return (
    <main className="chat-shell">
      <div className="app-layout">
      <nav className="side-nav" aria-label="Asosiy bo‘limlar">
        <div className="brand-mark" aria-label="Madina">M</div>
        <button className="nav-item active" type="button" aria-current="page"><span>◌</span><b>{t.navChat}</b></button>
        <button className="nav-item" type="button" onClick={() => setStoryNotice(t.memoryNotice)}><span>▱</span><b>{t.navMemories}</b></button>
        <button className="nav-item" type="button" onClick={() => document.querySelector('.profile-stories')?.scrollIntoView({ behavior: 'smooth' })}><span>♧</span><b>{t.navFriends}</b></button>
        <button className={`nav-item ${settingsOpen ? 'active' : ''}`} type="button" onClick={() => setSettingsOpen((open) => !open)} aria-expanded={settingsOpen}><span>⚙</span><b>{t.navSettings}</b></button>
      </nav>

      <header className="topbar">
        <button className="drawer-toggle" onClick={() => setDrawerOpen(true)} type="button" aria-label={t.openProfile}>☰</button>
        <div className="avatar" aria-hidden="true">М</div>
        <div className="chat-heading">
          <h1>{t.brand}</h1>
          <div className="online-status"><span className="online-dot" /> {t.online} <span className="status-divider">·</span> {t.active}</div>
        </div>
        <div className="topbar-actions">
          <button className="demo-button settings-trigger" onClick={() => setSettingsOpen((open) => !open)} type="button" aria-expanded={settingsOpen}>
            <span aria-hidden="true">☷</span> {t.styleSettings}
          </button>
          <button className="demo-button time-trigger" disabled={isAdvancing || busyId !== null} onClick={() => void advanceStoryTime()} type="button">
            <span aria-hidden="true">◷</span> {isAdvancing ? t.advancing : t.advance}
          </button>
          <div className="language-picker" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setLanguageMenuOpen(false); }}>
            <button className="language-control" type="button" title={t.languageLabel} aria-label={t.languageLabel} aria-expanded={languageMenuOpen} onClick={() => setLanguageMenuOpen((open) => !open)}>
              <svg className="language-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.3 2.4 3.4 5.4 3.4 9S14.3 18.6 12 21c-2.3-2.4-3.4-5.4-3.4-9S9.7 5.4 12 3Z"/></svg>
            </button>
            {languageMenuOpen && <div className="language-menu" role="menu" aria-label={t.languageLabel}>
              {([
                ['uz', '🇺🇿', 'O‘zbekcha'],
                ['ru', '🇷🇺', 'Русский'],
                ['en', '🇬🇧', 'English'],
              ] as const).map(([code, flag, name]) => <button className="language-option" type="button" role="menuitemradio" aria-checked={language === code} key={code} onClick={() => { setLanguage(code); setLanguageMenuOpen(false); }}><span className="language-flag" aria-hidden="true">{flag}</span><span>{name}</span>{language === code && <span className="language-check" aria-hidden="true">✓</span>}</button>)}
            </div>}
          </div>
        </div>
      </header>

      {settingsOpen && <section className="settings-panel" aria-label={t.styleSettings}>
        <div><strong>{t.styleTitle}</strong><span>{t.styleHint}</span></div>
        <div className="settings-buttons">
          <button disabled={preferenceBusy} onClick={() => void changeStyle('SHORTER')} type="button">{t.shorter}</button>
          <button disabled={preferenceBusy} onClick={() => void changeStyle('DETAILED')} type="button">{t.detailed}</button>
          <button disabled={preferenceBusy} onClick={() => void changeStyle('FEWER_QUESTIONS')} type="button">{t.fewerQuestions}</button>
          <button className="reset-button" disabled={preferenceBusy} onClick={() => void resetPreferences()} type="button">{t.reset}</button>
        </div>
        {preferences && <p className="preference-values">{t.replyLength}: {preferences.replyLength.value}/3 · {t.initiative}: {preferences.initiative.value.toFixed(1)} · {t.topicWeight}: {preferences.topicWeight.value.toFixed(1)}</p>}
      </section>}

      {storyNotice && <div className="story-notice" role="status">{storyNotice}</div>}
      <div className="workspace">
      {drawerOpen && <button className="drawer-backdrop" aria-label="Panelni yopish" onClick={() => setDrawerOpen(false)} type="button" />}
      <aside className={`profile-panel ${drawerOpen ? 'drawer-open' : ''}`} aria-label={t.profileLabel}>
        <button className="drawer-close" onClick={() => setDrawerOpen(false)} type="button" aria-label={t.close}>×</button>
        <div className="profile-portrait" role="img" aria-label={`${t.profileLabel}: Madina`}><div className="portrait-status"><i /> {t.online}</div></div>
        <h2>{profile?.character.name ?? 'Madina'}, {profile?.character.age ?? 24} <span className="verified-badge" title="Tasdiqlangan profil">✦</span></h2>
        <p className="profile-bio"><span>⌖</span> {t.location}</p>
        <p className="profile-bio"><span>▣</span> {t.occupation}</p>
        <p className="profile-description">{t.bio}</p>
        <div className="interest-chips">{(profile?.character.interests.length ? profile.character.interests : ['Rasm', 'Musiqa', 'Sayohat', 'Kitob']).map((interest, index) => <span key={interest}><i>{['◉', '♫', '✈', '▤'][index % 4]}</i>{interest}</span>)}</div>
        <div className="mood-card">
          <h3>{t.currentState}</h3>
          {(['joy', 'energy', 'worry'] as const).map((key) => {
            const value = profile?.mood[key] ?? ({ joy: 60, energy: 70, worry: 20 }[key]);
            const label = { joy: t.joy, energy: t.energy, worry: t.worry }[key];
            return <div className="mood-meter" key={key}>
              <div><span>{label}</span><span>{value}%</span></div>
              <progress aria-label={`${label}: ${value}%`} max={100} value={value} />
            </div>;
          })}
        </div>
        {profile?.stories.length ? <div className="profile-stories"><h3>{t.navFriends}</h3>{profile.stories.map((story) => <p key={story.friendName}><strong>{story.friendName}</strong><span>{story.title}</span></p>)}</div> : null}
      </aside>
      <section className="conversation" aria-label="Suhbat xabarlari" aria-live="polite" onClick={() => drawerOpen && setDrawerOpen(false)}>
        <div className="date-chip">▣　{new Intl.DateTimeFormat(language === 'uz' ? 'uz-UZ' : language === 'ru' ? 'ru-RU' : 'en-US', { dateStyle: 'full' }).format(new Date())}</div>
        <details className="news-details" open={messages.length === 0}>
        <summary className="news-summary">{t.news} <span>{newsLoading ? t.loading : newsItems.length ? t.items(newsItems.length) : t.view}</span></summary>
        <aside className="news-panel" aria-labelledby="news-title">
          <div className="news-header">
            <div>
              <p className="news-kicker">{t.fromSource}</p>
              <h2 id="news-title">{t.news}</h2>
            </div>
            <span className={`news-state ${newsItems.some((item) => item.isSample) ? 'sample' : newsStatus}`}>
              {newsLoading
                ? t.loading.toLocaleUpperCase(language === 'uz' ? 'uz-UZ' : language === 'ru' ? 'ru-RU' : 'en-US')
                : newsItems.some((item) => item.isSample)
                ? t.sample
                : newsStatus === 'live' ? t.fresh : t.cache}
            </span>
          </div>
          <p className="news-source-note">
            {newsLoading
              ? t.rssLoading
              : newsItems.some((item) => item.isSample)
              ? t.sampleNote
              : newsStatus === 'cache'
                ? `${t.cached}${newsSource ? ` · ${newsSource}` : ''}`
                : newsSource ?? t.rss}
          </p>
          {newsError && <p className="news-error">{newsError}</p>}
          {!newsError && newsItems.length === 0 && <p className="news-empty">{t.noNews}</p>}
          <div className="news-list">
            {newsItems.slice(0, 5).map((item) => (
              <article className={`news-item ${item.isSample ? 'is-sample' : ''}`} key={item.id}>
                {item.isSample ? <p className="news-item-title">{item.title}</p> : (
                  <a className="news-item-title" href={item.url} target="_blank" rel="noreferrer">
                    {item.title}
                  </a>
                )}
                <p className="news-item-meta">
                  {item.isSample ? t.sampleInfo : item.source}
                  {item.publishedAt && ` · ${new Intl.DateTimeFormat(language === 'uz' ? 'uz-UZ' : language === 'ru' ? 'ru-RU' : 'en-US', { dateStyle: 'medium' }).format(new Date(item.publishedAt))}`}
                </p>
              </article>
            ))}
          </div>
        </aside>
        </details>
        {isLoading && <p className="empty-state">{t.messagesLoading}</p>}
        {!isLoading && messages.length === 0 && (
          <div className="empty-state">
            <span className="wave">☕</span>
            <p>{t.greeting}</p>
          </div>
        )}
        {messages.map((message) => (
          <article className={`message-row ${message.role}`} key={message.id}>
            {message.role === 'assistant' && <div className="mini-avatar" aria-hidden="true">М</div>}
            <div className={`bubble ${message.status === 'failed' ? 'failed' : ''}`}>
              {message.metadata?.kind === 'STORY_STARTER' && <span className="story-label">{t.storyFiction}</span>}
              <p>{message.content}</p>
              <time dateTime={message.createdAt}>
                {new Intl.DateTimeFormat(language === 'uz' ? 'uz-UZ' : language === 'ru' ? 'ru-RU' : 'en-US', { hour: '2-digit', minute: '2-digit' }).format(new Date(message.createdAt))}
              </time>
              {message.status === 'failed' && message.replyToId && (
                <button
                  className="retry-button"
                  disabled={busyId !== null}
                  onClick={() => void retry(message.replyToId!)}
                  type="button"
                >
                  {busyId === message.replyToId ? t.retrying : t.retry}
                </button>
              )}
              {message.role === 'assistant' && message.status === 'complete' && message.metadata?.mood && message.metadata.preferences && <>
                <details className="why-details">
                  <summary>{t.why}</summary>
                  <p>{t.moodExplain}: {t.joyExplain} {message.metadata.mood.joy}, {t.energyExplain} {message.metadata.mood.energy}, {t.worryExplain} {message.metadata.mood.worry}.</p>
                  <p>{t.preferencesExplain}: {t.replyLength.toLocaleLowerCase()} {message.metadata.preferences.replyLength}/3, {t.initiative.toLocaleLowerCase()} {message.metadata.preferences.initiative.toFixed(1)}, {t.topicWeight.toLocaleLowerCase()} {message.metadata.preferences.topicWeight.toFixed(1)}.</p>
                  <p>{t.usedFacts}: {message.metadata.facts?.length ? message.metadata.facts.map((fact) => `${fact.subject}: ${fact.detail}`).join('; ') : t.noFacts}.</p>
                </details>
                <div className="feedback-actions" aria-label={t.rate}>
                  <button aria-label={t.like} aria-pressed={message.feedback === 'like'} disabled={preferenceBusy} onClick={() => void rateMessage(message, 'LIKE')} type="button">👍</button>
                  <button aria-label={t.dislike} aria-pressed={message.feedback === 'dislike'} disabled={preferenceBusy} onClick={() => void rateMessage(message, 'DISLIKE')} type="button">👎</button>
                </div>
              </>}
            </div>
          </article>
        ))}
        {busyId && <div className="typing"><span /><span /><span /> {t.typing}</div>}
        <div ref={bottomRef} />
      </section>
      </div>

      {error && <div className="error-banner" role="alert">{error}</div>}
      <form className="composer" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="message-input">{t.placeholder}</label>
        <textarea
          id="message-input"
          maxLength={4000}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void send(draft);
            }
          }}
          placeholder={t.placeholder}
          rows={1}
          value={draft}
        />
        <button className="send-button" disabled={!draft.trim() || busyId !== null || isAdvancing} type="submit" aria-label={t.send}>
          <span aria-hidden="true">↑</span>
        </button>
      </form>
      <p className="footnote">{t.shortcut}</p>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
