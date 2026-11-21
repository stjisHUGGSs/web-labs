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
