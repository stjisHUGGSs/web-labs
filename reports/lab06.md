<div align="center">

**МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РОССИЙСКОЙ ФЕДЕРАЦИИ**<br>
Омский государственный технический университет<br>
Факультет информационных технологий и компьютерных систем

&nbsp;

**ОТЧЁТ**<br>
по лабораторной работе № 6<br>
по дисциплине «Разработка web-приложений»<br>
**Поиск фильмов (React + OMDb API)**

&nbsp;

</div>

Направление 09.03.02 «Информационные системы и технологии»,<br>
профиль «Цифровые медиатехнологии, виртуальная и дополненная реальность»

Выполнил: студент группы ИСТ-251 Ковалёв М. А.<br>
Проверил: ______________________

<div align="center">

Омск, 2026

</div>

---


## 1. Цель работы

Создать приложение «Поиск фильмов»: получать данные из внешнего API (OMDb) с помощью `fetch`,
обрабатывать состояния загрузки, ошибки и результата, реализовать автопоиск с задержкой
(debounce), отмену устаревших запросов (`AbortController`), пагинацию, историю поиска в
`localStorage` и фильтр по году.

## 2. Краткие теоретические сведения

**OMDb API.** Бесплатный сервис данных о фильмах. Запрос списка — `?s=<название>&page=<N>`
(10 результатов на страницу, в ответе `Search` и `totalResults`), запрос одного фильма —
`?i=<imdbID>&plot=short|full`. Доступ по ключу (`apikey`), в бесплатном режиме — 1000 запросов
в сутки. Ошибки сервис возвращает в теле ответа: `{ "Response": "False", "Error": "..." }`
(например, «Movie not found!», «Invalid API key!», «Request limit reached!»).

**Переменные окружения Vite.** Значения из файла `.env` с префиксом `VITE_` доступны в коде как
`import.meta.env.VITE_...` и подставляются при сборке. Ключ не хранят в репозитории: `.env`
добавлен в `.gitignore`, в git лежит только образец `.env.example`.

**`fetch` и обработка ошибок.** Промис `fetch` отклоняется только при сетевом сбое; ответ 4xx/5xx
считается успешным, поэтому статус проверяют вручную (`res.ok`). Ошибки самого OMDb приходят со
статусом 200 в поле `Error` — их проверяют отдельно. Параметр запроса кодируют через
`encodeURIComponent`.

**Состояния интерфейса.** Состояние запроса описывают одним значением: `idle` (ничего не
искали), `loading`, `error`, `success`. Интерфейс выбирает, что показать, условным рендерингом;
так не бывает противоречивых сочетаний («загрузка» и «ошибка» одновременно).

**`useEffect` и очистка.** Эффект выполняется после отрисовки, а возвращаемая из него функция —
очистка — вызывается перед следующим запуском эффекта и при размонтировании. Она нужна, чтобы
отменить таймер или запрос.

**Debounce.** Запрос отправляется не на каждый символ, а после паузы в наборе: эффект запускает
`setTimeout` на 500 мс, а очистка эффекта сбрасывает таймер при следующем символе.

**`AbortController`.** Позволяет отменить `fetch` (`controller.abort()`; промис завершается
ошибкой `AbortError`). Новый запрос отменяет предыдущий, поэтому медленный старый ответ не
перезапишет результаты нового.

**`localStorage`.** Хранилище «ключ — строка» в браузере; объекты сохраняют через
`JSON.stringify` и читают через `JSON.parse`. Используется для истории запросов.

## 3. Формулировка задания

Создать проект `movie-search` (Vite + React). Реализовать поиск фильмов по названию через OMDb
API: форма, состояния загрузки / ошибки / результата, карточки (постер, название, год, краткое
описание), валидация пустого ввода, автопоиск с debounce 500 мс от 3 символов,
запрет повторных запросов во время загрузки, отмена предыдущего запроса, пагинация, история
поиска (5 запросов) в `localStorage`, фильтр по году. Ключ API хранить в `.env`
(`VITE_OMDB_API_KEY`).

## 4. Листинг программы

Структура проекта:

```text
lab06/
├── .env.example
├── index.html
├── package.json
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── omdb.js
    ├── history.js
    ├── MovieCard.jsx
    ├── Pagination.jsx
    ├── YearFilter.jsx
    ├── SearchHistory.jsx
    └── index.css
```

**src/omdb.js** — запросы к API

```js
// Работа с OMDb API: список по названию (?s=) и подробности фильма (?i=).
// Ключ берётся из переменной окружения VITE_OMDB_API_KEY (файл .env, см. .env.example):
// так он не попадает в репозиторий.
const API_KEY = import.meta.env.VITE_OMDB_API_KEY;
const BASE_URL = 'https://www.omdbapi.com/';

// Нужен интерфейсу, чтобы заранее предупредить, что ключ не задан
export const hasApiKey = Boolean(API_KEY);

// OMDb отвечает по-английски — самые частые сообщения переводим
const ERROR_TEXTS = {
  'Invalid API key!': 'Неверный ключ OMDb API',
  'Too many results.': 'Слишком много результатов — уточните запрос',
  'Request limit reached!': 'Исчерпан дневной лимит запросов OMDb',
  'Incorrect IMDb ID.': 'Фильм с таким ID не найден',
};

// Общий запрос: проверяет ключ и res.ok, возвращает разобранный JSON.
// fetch не считает ответы 404/500 ошибкой, поэтому статус проверяем вручную.
async function request(queryString, signal) {
  if (!API_KEY) {
    throw new Error('Не задан ключ OMDb: добавьте VITE_OMDB_API_KEY в файл .env');
  }
  const res = await fetch(`${BASE_URL}?${queryString}&apikey=${API_KEY}`, { signal });
  if (!res.ok) {
    throw new Error(`Ошибка сети: ${res.status}`);
  }
  return res.json();
}

// Поиск списка фильмов. OMDb отдаёт по 10 штук на страницу.
// Возвращает { movies, total }. «Ничего не найдено» — не ошибка, а пустой список;
// остальные ответы с полем Error (неверный ключ, лимит) — настоящие ошибки.
export async function searchMovies(query, page = 1, signal) {
  // encodeURIComponent кодирует пробелы и спецсимволы названия
  const data = await request(`s=${encodeURIComponent(query)}&page=${page}`, signal);

  if (data.Error) {
    if (data.Error === 'Movie not found!') {
      return { movies: [], total: 0 };
    }
    throw new Error(ERROR_TEXTS[data.Error] ?? data.Error);
  }
  return { movies: data.Search || [], total: Number(data.totalResults) || 0 };
}

// ---- Список только с постерами ----
// У части фильмов OMDb не отдаёт постер (Poster: 'N/A'), а у части ссылка на постер есть,
// но по ней ничего не загружается (картинку удалили). Такие фильмы мы не показываем,
// а страницу добираем следующими результатами, чтобы на ней по-прежнему было 10 карточек.
// Для этого иногда приходится запрашивать несколько страниц OMDb подряд.
const PAGE_SIZE = 10; // и OMDb, и наш список — по 10 штук на страницу
const MAX_OMDB_PAGES = 100; // больше 100 страниц OMDb не отдаёт
const MAX_REQUESTS_PER_CALL = 5; // защита: не больше 5 запросов за одно открытие страницы

const hasPosterUrl = (movie) => Boolean(movie.Poster) && movie.Poster !== 'N/A';

// Проверка, что картинка по ссылке действительно загружается: создаём невидимый Image
// и ждём onload / onerror. Браузер кэширует картинку, поэтому потом карточка покажет её
// мгновенно. Если картинка не ответила за 6 секунд — считаем её недоступной.
// Результат запоминаем по адресу, чтобы не проверять один и тот же постер дважды.
const POSTER_TIMEOUT_MS = 6000;
const posterChecks = new Map();

function posterLoads(url) {
  if (!posterChecks.has(url)) {
    posterChecks.set(
      url,
      new Promise((resolve) => {
        const img = new Image();
        const finish = (ok) => {
          clearTimeout(timer);
          img.onload = null;
          img.onerror = null;
          resolve(ok);
        };
        const timer = setTimeout(() => finish(false), POSTER_TIMEOUT_MS);
        img.onload = () => finish(true);
        img.onerror = () => finish(false);
        img.src = url;
      }),
    );
  }
  return posterChecks.get(url);
}

// Уже загруженные фильмы с постерами для текущего поиска — чтобы при переходе
// на следующую страницу не запрашивать всё заново. Ключ — запрос в нижнем регистре.
const listCache = new Map();

// Возвращает { movies, hasNext, totalPages }. totalPages — null, пока неизвестно,
// сколько всего страниц (мы дошли ещё не до конца результатов OMDb).
export async function searchMoviesWithPosters(query, page = 1, signal) {
  const key = query.trim().toLowerCase();
  let entry = listCache.get(key);
  // Первая страница — это новый поиск: начинаем с чистого листа (данные могли измениться)
  if (!entry || page === 1) {
    entry = { items: [], seen: new Set(), nextPage: 1, done: false };
    listCache.set(key, entry);
  }

  // Берём на один фильм больше, чем помещается на странице: так видно, есть ли следующая
  const needed = page * PAGE_SIZE + 1;
  let requests = 0;

  while (entry.items.length < needed && !entry.done && requests < MAX_REQUESTS_PER_CALL) {
    const omdbPage = entry.nextPage;
    const result = await searchMovies(query, omdbPage, signal);
    requests += 1;
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (entry.nextPage !== omdbPage) continue; // эту страницу уже добавил другой вызов

    // Оставляем фильмы, у которых есть ссылка на постер, и проверяем все постеры страницы сразу
    const candidates = result.movies.filter((m) => hasPosterUrl(m) && !entry.seen.has(m.imdbID));
    const loaded = await Promise.all(candidates.map((m) => posterLoads(m.Poster)));
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (entry.nextPage !== omdbPage) continue;

    candidates.forEach((movie, i) => {
      if (loaded[i] && !entry.seen.has(movie.imdbID)) {
        entry.seen.add(movie.imdbID);
        entry.items.push(movie);
      }
    });
    entry.nextPage = omdbPage + 1;

    const lastPage = Math.min(Math.ceil(result.total / PAGE_SIZE), MAX_OMDB_PAGES);
    if (result.movies.length === 0 || omdbPage >= lastPage) {
      entry.done = true; // результаты OMDb закончились
    }
  }

  const start = (page - 1) * PAGE_SIZE;
  return {
    movies: entry.items.slice(start, start + PAGE_SIZE),
    hasNext: entry.items.length > page * PAGE_SIZE || !entry.done,
    totalPages: entry.done ? Math.max(1, Math.ceil(entry.items.length / PAGE_SIZE)) : null,
  };
}

// Кэш подробностей: ключ «id:plot». Один и тот же фильм не запрашивается дважды
// (карточки при перелистывании страниц и возврате к поиску).
const detailsCache = new Map();

// Подробности фильма по imdbID. plot = 'short' | 'full'.
export async function getMovie(id, plot = 'short', signal) {
  const key = `${id}:${plot}`;
  if (detailsCache.has(key)) {
    return detailsCache.get(key);
  }

  const data = await request(`i=${encodeURIComponent(id)}&plot=${plot}`, signal);
  if (data.Error) {
    throw new Error(ERROR_TEXTS[data.Error] ?? data.Error);
  }
  detailsCache.set(key, data);
  return data;
}
```

**src/history.js** — история поиска

```js
// История поиска: последние 5 запросов хранятся в localStorage браузера
// и переживают перезагрузку страницы.
const STORAGE_KEY = 'movie-search-history';
const MAX_ITEMS = 5;

// Читаем историю. localStorage может быть недоступен или содержать мусор — тогда пусто.
export function loadHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(list)
      ? list.filter((item) => typeof item === 'string').slice(0, MAX_ITEMS)
      : [];
  } catch {
    return [];
  }
}

export function saveHistory(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // например, приватный режим — история просто не сохранится
  }
}

// Новый запрос ставится в начало; такой же старый (без учёта регистра) удаляется.
export function addToHistory(list, query) {
  const lower = query.toLowerCase();
  return [query, ...list.filter((item) => item.toLowerCase() !== lower)].slice(0, MAX_ITEMS);
}
```

**src/App.jsx**

```jsx
import { useState, useEffect, useRef, useCallback } from 'react';
import MovieCard from './MovieCard';
import Pagination from './Pagination';
import YearFilter from './YearFilter';
import SearchHistory from './SearchHistory';
import { searchMoviesWithPosters, hasApiKey } from './omdb';
import { loadHistory, saveHistory, addToHistory } from './history';

const MIN_QUERY_LENGTH = 3; // автопоиск стартует от трёх символов
const DEBOUNCE_MS = 500; // пауза после последнего нажатия клавиши

// В поле Year у сериалов бывает «2008–2013» — берём первые четыре цифры
function parseYear(value) {
  const match = String(value).match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

function App() {
  // Состояния из задания
  const [query, setQuery] = useState(''); // текст в поле ввода
  const [movies, setMovies] = useState([]); // результаты текущей страницы
  const [status, setStatus] = useState('idle'); // idle | loading | error | success
  const [error, setError] = useState(null); // текст ошибки или null

  // Дополнительные задания
  const [page, setPage] = useState(1); // пагинация
  const [hasNext, setHasNext] = useState(false); // есть ли следующая страница
  const [totalPages, setTotalPages] = useState(null); // null — пока неизвестно
  const [searchedQuery, setSearchedQuery] = useState(''); // запрос, давший текущие результаты
  const [yearFrom, setYearFrom] = useState(''); // фильтр по году
  const [yearTo, setYearTo] = useState('');
  const [history, setHistory] = useState(loadHistory); // история из localStorage

  // Ссылки (ref) переживают перерисовки и не вызывают их при изменении
  const controllerRef = useRef(null); // сигнал отмены текущего запроса
  const lastQueryRef = useRef(''); // последний запрошенный текст — чтобы не искать дважды

  // Запрос списка фильмов. Новый запрос отменяет предыдущий (AbortController),
  // поэтому «старый» ответ не перезапишет результаты нового.
  // saveToHistory: true только для осознанного поиска (кнопка, Enter, клик по истории);
  // промежуточные запросы автопоиска («ter», «termin»…) в историю не попадают.
  const fetchMovies = useCallback(async (searchQuery, pageNumber = 1, saveToHistory = false) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    lastQueryRef.current = searchQuery;

    setStatus('loading');
    setError(null);

    try {
      const result = await searchMoviesWithPosters(searchQuery, pageNumber, controller.signal);
      setMovies(result.movies);
      setHasNext(result.hasNext);
      setTotalPages(result.totalPages);
      setPage(pageNumber);
      setSearchedQuery(searchQuery);
      setStatus('success');
      // В историю попадают только осознанные удачные поиски с результатами (первая страница)
      if (saveToHistory && pageNumber === 1 && result.movies.length > 0) {
        setHistory((prev) => addToHistory(prev, searchQuery));
      }
    } catch (err) {
      // Запрос отменён новым — состояние уже ведёт новый запрос, ничего не трогаем
      if (err.name === 'AbortError') return;
      setMovies([]);
      setHasNext(false);
      setTotalPages(null);
      setStatus('error');
      setError(err.message);
    }
  }, []);

  // Автопоиск с debounce (шаг 7): ищем не на каждую букву, а через 500 мс после паузы.
  // Если за это время набрали ещё символ, функция очистки сбрасывает таймер.
  useEffect(() => {
    const trimmed = query.trim();

    const timer = setTimeout(() => {
      if (trimmed.length >= MIN_QUERY_LENGTH) {
        // Запрос уже выполнен (нажали Enter раньше таймера) — повторять не нужно
        if (trimmed !== lastQueryRef.current) {
          fetchMovies(trimmed);
        }
      } else if (trimmed.length === 0) {
        // Поле очистили — возвращаемся в исходное состояние
        controllerRef.current?.abort();
        lastQueryRef.current = '';
        setMovies([]);
        setHasNext(false);
        setTotalPages(null);
        setSearchedQuery('');
        setStatus('idle');
        setError(null);
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query, fetchMovies]);

  // История сохраняется в localStorage при каждом изменении
  useEffect(() => {
    saveHistory(history);
  }, [history]);

  // При уходе со страницы отменяем висящий запрос
  useEffect(() => () => controllerRef.current?.abort(), []);

  // Поиск по кнопке «Найти» или Enter в поле (элемент form)
  const handleSubmit = (e) => {
    e.preventDefault();
    // Запрет повторных запросов во время загрузки
    if (status === 'loading') return;

    const trimmed = query.trim();
    if (!trimmed) {
      setStatus('error');
      setError('Введите название фильма');
      return;
    }
    fetchMovies(trimmed, 1, true);
  };

  // Клик по запросу из истории
  const handleHistorySelect = (item) => {
    if (status === 'loading') return;
    setQuery(item);
    fetchMovies(item, 1, true);
  };

  // Фильтр по годам работает на клиенте — по уже загруженной странице.
  // Пока год введён не полностью (меньше 4 цифр), граница не учитывается.
  const from = yearFrom.length === 4 ? Number(yearFrom) : null;
  const to = yearTo.length === 4 ? Number(yearTo) : null;
  const yearError = from !== null && to !== null && from > to
    ? 'Год «от» не может быть больше года «до»'
    : null;

  const visibleMovies = movies.filter((movie) => {
    if (yearError || (from === null && to === null)) return true;
    const year = parseYear(movie.Year);
    if (year === null) return false;
    return (from === null || year >= from) && (to === null || year <= to);
  });

  return (
    <main className="app">
      <h1>Поиск фильмов</h1>

      {!hasApiKey && (
        <p className="notice">
          Не задан ключ OMDb API. Создайте файл <code>.env</code> (образец — <code>.env.example</code>)
          и впишите <code>VITE_OMDB_API_KEY</code>, затем перезапустите <code>npm run dev</code>.
        </p>
      )}

      <form className="search-form" onSubmit={handleSubmit}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Название фильма, например Matrix"
          aria-label="Название фильма"
        />
        <button type="submit" disabled={status === 'loading'}>
          Найти
        </button>
      </form>

      <YearFilter
        from={yearFrom}
        to={yearTo}
        error={yearError}
        onChange={(newFrom, newTo) => {
          setYearFrom(newFrom);
          setYearTo(newTo);
        }}
      />

      <SearchHistory
        items={history}
        disabled={status === 'loading'}
        onSelect={handleHistorySelect}
        onClear={() => setHistory([])}
      />

      {/* UI выбирается по состоянию (шаг 5) */}
      {status === 'idle' && <p className="message">Введите название фильма и нажмите «Найти».</p>}

      {status === 'loading' && (
        <p className="message">
          <span className="spinner" aria-hidden="true" /> Загрузка...
        </p>
      )}

      {status === 'error' && (
        <div className="error">
          <p>Ошибка: {error}</p>
        </div>
      )}

      {status === 'success' && movies.length === 0 && (
        <p className="message">Ничего не найдено по вашему запросу.</p>
      )}

      {status === 'success' && movies.length > 0 && (
        <>
          {visibleMovies.length === 0 ? (
            <p className="message">На этой странице нет фильмов из выбранного диапазона лет.</p>
          ) : (
            <div className="movie-list">
              {/* key — уникальный imdbID, а не индекс */}
              {visibleMovies.map((movie) => (
                <MovieCard key={movie.imdbID} movie={movie} />
              ))}
            </div>
          )}
          <Pagination
            page={page}
            totalPages={totalPages}
            hasNext={hasNext}
            onPageChange={(newPage) => fetchMovies(searchedQuery, newPage)}
          />
        </>
      )}
    </main>
  );
}

export default App;
```

**src/MovieCard.jsx**

```jsx
import { useState, useEffect } from 'react';
import { getMovie } from './omdb';

// Карточка фильма: постер, название, год и краткое описание.
// Поиск (?s=) описание не возвращает, поэтому карточка сама запрашивает его
// по imdbID (?i=) и пока ждёт — показывает маленький спиннер.
function MovieCard({ movie }) {
  const [posterFailed, setPosterFailed] = useState(false);
  const [plot, setPlot] = useState(null);
  const [plotStatus, setPlotStatus] = useState('loading'); // loading | done | error

  useEffect(() => {
    const controller = new AbortController();

    const loadPlot = async () => {
      try {
        const data = await getMovie(movie.imdbID, 'short', controller.signal);
        setPlot(data.Plot && data.Plot !== 'N/A' ? data.Plot : null);
        setPlotStatus('done');
      } catch (err) {
        // Отмена (карточку убрали со страницы) — не ошибка
        if (err.name !== 'AbortError') {
          setPlotStatus('error');
        }
      }
    };

    loadPlot();
    // Карточка исчезла (новый поиск, другая страница) — отменяем запрос описания
    return () => controller.abort();
  }, [movie.imdbID]);

  // Фильмы без рабочего постера отсеивает searchMoviesWithPosters (omdb.js). Если картинка
  // всё же не загрузилась (например, пропало соединение), карточку не показываем совсем:
  // пустая рамка вместо постера выглядит хуже, чем отсутствие карточки.
  if (posterFailed) {
    return null;
  }

  return (
    <article className="movie-card">
      <img
        src={movie.Poster}
        alt={movie.Title}
        loading="lazy"
        onError={() => setPosterFailed(true)}
      />
      <div className="movie-card__body">
        <h3>{movie.Title}</h3>
        <p>
          <strong>Год:</strong> {movie.Year}
        </p>
        {plotStatus === 'loading' && (
          <p className="movie-card__plot">
            <span className="spinner spinner--small" role="status" aria-label="Загрузка описания" />
          </p>
        )}
        {plotStatus === 'done' && (
          <p className="movie-card__plot">{plot ?? 'Описание отсутствует.'}</p>
        )}
        {plotStatus === 'error' && (
          <p className="movie-card__plot movie-card__plot--muted">Не удалось загрузить описание.</p>
        )}
      </div>
    </article>
  );
}

export default MovieCard;
```

**src/Pagination.jsx**

```jsx
// Постраничная навигация: кнопки «Предыдущая» / «Следующая» и номер страницы.
// Сам компонент ничего не запрашивает — только сообщает родителю, какую страницу открыть.
// totalPages может быть null: сколько всего страниц, ещё неизвестно (тогда пишем только номер).
function Pagination({ page, totalPages, hasNext, onPageChange }) {
  // Одной страницы достаточно — навигация не нужна
  if (page === 1 && !hasNext) return null;

  return (
    <nav className="pagination" aria-label="Страницы результатов">
      <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
        ← Предыдущая
      </button>
      <span>{totalPages ? `Страница ${page} из ${totalPages}` : `Страница ${page}`}</span>
      <button type="button" onClick={() => onPageChange(page + 1)} disabled={!hasNext}>
        Следующая →
      </button>
    </nav>
  );
}

export default Pagination;
```

**src/YearFilter.jsx**

```jsx
// Фильтр по году выпуска («от» и «до»). Значения хранит родитель,
// здесь только поля ввода; в годах допускаются лишь цифры.
function YearFilter({ from, to, error, onChange }) {
  return (
    <fieldset className="year-filter">
      <legend>Год выпуска (фильтр на странице результатов)</legend>
      <label>
        от
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="1990"
          aria-label="Год от"
          value={from}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''), to)}
        />
      </label>
      <label>
        до
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="2024"
          aria-label="Год до"
          value={to}
          onChange={(e) => onChange(from, e.target.value.replace(/\D/g, ''))}
        />
      </label>
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}

export default YearFilter;
```

**src/SearchHistory.jsx**

```jsx
// Последние запросы: клик по запросу запускает поиск заново.
function SearchHistory({ items, disabled, onSelect, onClear }) {
  if (items.length === 0) return null;

  return (
    <section className="history" aria-label="История поиска">
      <span>Недавно искали:</span>
      {items.map((item) => (
        <button
          key={item}
          type="button"
          className="chip"
          disabled={disabled}
          onClick={() => onSelect(item)}
        >
          {item}
        </button>
      ))}
      <button type="button" className="link-button" onClick={onClear}>
        Очистить
      </button>
    </section>
  );
}

export default SearchHistory;
```

**src/main.jsx**

```jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

Стили (`src/index.css`) в листинг не включены: сетка карточек (`display: grid`), спиннер на
`@keyframes`, оформление формы, чипов истории и пагинации.

## 5. Результаты выполнения

Сборка (`npm run build`):

```text
> movie-search@0.0.0 build
> vite build

vite v8.3.8 building client environment for production...
transforming...
✓ 22 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.47 kB │ gzip:  0.32 kB
dist/assets/index-BTfTRwpv.css    2.52 kB │ gzip:  0.97 kB
dist/assets/index-hPn5xmUp.js   228.25 kB │ gzip: 72.00 kB

✓ built in 174ms
```

Линтер (`npm run lint`) ошибок и предупреждений не выдал:

```text
> movie-search@0.0.0 lint
> eslint .
```

Проверка поведения в браузере (автоматический сценарий в Edge; ответы OMDb подставлены
тестовым набором, чтобы не расходовать дневной лимит ключа и воспроизвести ошибки):

```text
OK   начальное состояние: подсказка «Введите название фильма…»
OK   пустое поле: ошибка, запрос не отправлен
OK   во время загрузки: спиннер, кнопка заблокирована
OK   поиск «matrix»: 4 карточки (пятая, без постера, скрыта)
OK   краткое описание подгружено отдельным запросом (plot=short)
OK   фильм без постера (N/A) в списке не показан
OK   у всех карточек на странице постер реально загрузился (пустых нет)
OK   битая ссылка на постер: такие фильмы скрыты, остались только с рабочей картинкой
OK   год 2003…2003: две карточки
OK   «от» > «до»: сообщение об ошибке диапазона
OK   marvel: 10 карточек (фильмы без постера пропущены, страница добрана), «Страница 1»
OK   вторая страница: 10 карточек, «Страница 2 из 2»
OK   история в localStorage: marvel, matrix
OK   пока печатаем — запросов нет
OK   через ≈500 мс после паузы — один автозапрос
OK   неизвестный запрос: «Ничего не найдено по вашему запросу.»
OK   ответ 500: «Ошибка: Ошибка сети: 500»
OK   поле Error от OMDb: понятное сообщение о лимите запросов

Все проверки пройдены (18)
```

Модульные проверки компонентов (отдельный прогон без браузера, те же подставные ответы):

```text
OK   в начале: подсказка «Введите название…», кнопка «Найти» активна
OK   поиск по кнопке: «Загрузка...», кнопка заблокирована, затем 4 карточки (без постера скрыта)
OK   название кодируется в адресе (encodeURIComponent): «the matrix» → s=the%20matrix
OK   Enter в поле ввода запускает поиск
OK   карточка: постер, название, год
OK   фильм без постера (N/A) в списке не показывается, описание для него не запрашивается
OK   страницу добирают фильмами со следующих страниц OMDb: 10 карточек, хотя на первой странице OMDb скрыты 2
OK   если у всех найденных фильмов нет постера — «Ничего не найдено»
OK   фильмы с битой ссылкой на постер (картинка не грузится) не показываются
OK   если картинка отказала уже после показа (событие error) — карточка исчезает
OK   описание: спиннер на карточке, потом текст (запрос ?i=…&plot=short)
OK   нет описания (N/A) → «Описание отсутствует.»
OK   ничего не найдено → «Ничего не найдено по вашему запросу.» (не ошибка)
OK   ответ сервера 500 → «Ошибка: Ошибка сети: 500», кнопка снова активна
OK   поле Error от OMDb (лимит запросов) → понятная ошибка
OK   слишком короткий запрос, «Too many results.» → «Слишком много результатов…»
OK   обрыв сети (fetch отклонён) → сообщение об ошибке
OK   пустое поле + «Найти» → «Ошибка: Введите название фильма», запроса нет
OK   повторные запросы во время загрузки запрещены (двойной клик и Enter → один запрос)
OK   debounce: пока печатаем — запросов нет, после паузы ≈500 мс — один запрос
OK   debounce: короткий ввод (2 символа) не запускает поиск
OK   Enter раньше таймера: автопоиск не дублирует запрос
OK   очистка поля сбрасывает результаты в исходное состояние
OK   новый запрос отменяет предыдущий (AbortController), показан только последний
OK   уход со страницы (размонтирование) отменяет запрос
OK   пагинация: на первой странице 10 карточек, «Страница 1» (всего страниц ещё неизвестно)
OK   пагинация: «Следующая» → 10 карточек и «Страница 2 из 2» (результаты закончились); «Предыдущая» возвращает
OK   кэш описаний: возврат на страницу не повторяет запросы ?i=
OK   фильтр по году: 2003…2003 → 2 карточки; только «от» 2010 → 1
OK   фильтр по году: «от» больше «до» → сообщение, показаны все; неполный год игнорируется
OK   фильтр по году: в диапазоне нет фильмов → сообщение
OK   история: запросы в localStorage, новые сверху, без дублей, максимум 5
OK   история: промежуточные запросы автопоиска в историю не попадают, Enter — попадает
OK   история: максимум 5 записей
OK   история: клик по запросу запускает поиск, «Очистить» удаляет всё
OK   история переживает перезагрузку (повторный render читает localStorage)
OK   повреждённый localStorage не ломает приложение
OK   ключ не задан: подсказка про .env и ошибка при поиске, запросов нет

Все проверки пройдены (38)
```

Начальное состояние:

![Начальное состояние](img/lab06-idle.png)

Идёт загрузка — спиннер, кнопка «Найти» заблокирована:

![Загрузка](img/lab06-loading.png)

Результаты поиска «matrix»: фильм без постера скрыт, описания подгружены:

![Результаты](img/lab06-results.png)

Фильтр по году 2003…2003:

![Фильтр по году](img/lab06-year.png)

Пагинация — вторая страница результатов «marvel»:

![Вторая страница](img/lab06-page2.png)

История поиска под формой:

![История](img/lab06-history.png)

«Ничего не найдено»:

![Пустой результат](img/lab06-empty.png)

Ошибка сети (ответ 500):

![Ошибка](img/lab06-error.png)

## 6. Объяснение результатов

* **Состояния.** `status` принимает одно из четырёх значений, и интерфейс по нему выбирает
  блок: подсказка, спиннер, сообщение об ошибке или список. Пустой список при успешном ответе —
  отдельное сообщение «Ничего не найдено».
* **Запросы.** `searchMovies` собирает адрес с `encodeURIComponent`, проверяет `res.ok` и поле
  `Error`. Ответ «Movie not found!» — это не сбой, а пустой результат, поэтому он превращается
  в пустой список, а остальные тексты ошибок (неверный ключ, лимит запросов) показываются
  пользователю по-русски.
* **Отмена.** Перед каждым запросом предыдущий отменяется (`controller.abort()`), а ошибка
  `AbortError` игнорируется. При уходе со страницы отмена вызывается в функции очистки.
* **Debounce.** Эффект по `query` ставит таймер 500 мс; при следующем символе очистка сбрасывает
  его. Запрос стартует только от 3 символов. Если пользователь нажал Enter раньше таймера,
  одинаковый запрос второй раз не отправляется.
* **Описания.** Краткий сюжет есть только в запросе одного фильма (`?i=`), поэтому каждая
  карточка загружает его сама; результаты кэшируются в `Map`, повторные открытия без запросов.
* **Пагинация.** Страница хранится в состоянии; кнопки блокируются на границах. Поскольку фильмы
  без постера пропускаются, число страниц заранее неизвестно: пока результаты OMDb не
  закончились, показывается только номер («Страница 1»), а «из N» — когда дошли до конца.
* **Фильтр по году** работает на клиенте по загруженной странице: из поля `Year` берутся первые
  четыре цифры (`2011–2014` → 2011), недописанный год не учитывается, а «от» > «до» даёт ошибку.
* **История.** Осознанный поиск (кнопка, Enter, клик по записи) с результатами добавляется в
  начало списка (без повторов независимо от регистра, не более 5) и записывается в
  `localStorage`. Промежуточные запросы автопоиска («ter», «termin»…) в историю не попадают;
  клик по записи повторяет поиск, «Очистить» удаляет историю.
* **Ключ.** Ключ читается из `import.meta.env.VITE_OMDB_API_KEY`; если его нет, показывается
  подсказка про файл `.env`, а запрос не отправляется.
* **Постеры.** У части фильмов OMDb возвращает `Poster: N/A`, а у части ссылка на постер есть,
  но картинка по ней не загружается — взять нечего. Такие фильмы в списке не показываются, а
  страницу добирают следующими результатами: функция `searchMoviesWithPosters` запрашивает
  страницы OMDb подряд, пока не наберётся 10 фильмов с рабочим постером (не более 5 запросов
  за раз), и запоминает уже загруженное для перехода на следующую страницу. Работоспособность
  ссылки проверяется заранее: создаётся невидимый `Image`, и ждём его `onload` / `onerror`
  (не дольше 6 секунд). Если картинка всё же отказала уже на странице, карточка скрывается.
  Если рабочего постера нет у всех найденных фильмов, выводится «Ничего не найдено».
* **Отличия от слайдов.** Вместо заглушки для фильма без постера карточка не показывается
  вовсе (так решено по просьбе студента); запросы идут по https.

## 7. Ответы на вопросы

**Зачем нужны `idle`, `loading`, `error`, `success`, а не отдельные флаги?** Один статус не
допускает противоречий (нельзя одновременно «загрузка» и «ошибка») и упрощает условный
рендеринг.

**Почему проверяется и `res.ok`, и поле `Error`?** `fetch` не считает HTTP 500 ошибкой, а OMDb
сообщает о своих ошибках в теле ответа со статусом 200, поэтому нужны обе проверки.

**Как работает debounce?** Эффект запускает `setTimeout`, а его очистка вызывает
`clearTimeout`. Пока пользователь печатает, таймер сбрасывается; запрос уйдёт только после
паузы 500 мс.

**Для чего `AbortController`, если ответ можно просто проигнорировать?** Отмена освобождает
соединение и гарантирует, что устаревший ответ не придёт позже нового и не перезапишет его.

**Почему ключ не хранят в репозитории?** Секрет в открытом репозитории доступен всем; поэтому
он в `.env` (в `.gitignore`), а в git лежит `.env.example`. Замечание: значения `VITE_*`
попадают в собранный клиентский код, поэтому для публичных сервисов ключ защищают на сервере.

**Зачем `encodeURIComponent`?** Название может содержать пробелы и символы `&`, `?`, `#`,
которые иначе сломали бы адрес запроса.

**Зачем кэш описаний?** Один и тот же фильм не запрашивается повторно — меньше запросов к
ограниченному дневному лимиту.

**Почему фильтр по году — на клиенте?** OMDb не умеет отбирать по диапазону лет в поиске
списка; фильтрация идёт по загруженной странице.

## 8. Вывод

Реализовано приложение «Поиск фильмов»: запросы к OMDb через `fetch` с проверкой `res.ok` и
ошибок API, состояния `idle` / `loading` / `error` / `success`, автопоиск с debounce, отмена
устаревших запросов, пагинация, история в `localStorage` и фильтр по году. Проект собирается и
проходит линтер без ошибок и предупреждений, поведение проверено автоматическими сценариями.
