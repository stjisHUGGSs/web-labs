<div align="center">

**МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РОССИЙСКОЙ ФЕДЕРАЦИИ**<br>
Омский государственный технический университет<br>
Факультет информационных технологий и компьютерных систем

&nbsp;

**ОТЧЁТ**<br>
по лабораторной работе № 7<br>
по дисциплине «Разработка web-приложений»<br>
**Маршрутизация в React**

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

Перейти от одного компонента `App.jsx` к многостраничному SPA на основе `react-router-dom`:
клиентская маршрутизация без перезагрузки страницы, разделение кода на страницы и компоненты,
динамический маршрут `/movie/:id`, программная навигация (`useNavigate`, `useLocation`,
`useSearchParams`). Проект «Поиск фильмов» из лабораторной работы 6 развивается дальше.

## 2. Краткие теоретические сведения

**SPA и клиентская маршрутизация.** Приложение загружается один раз, а смена адреса
обрабатывается в браузере: библиотека подменяет адрес через History API и отрисовывает нужную
страницу, не обращаясь к серверу за новым HTML. Состояние React при этом не сбрасывается.

**`BrowserRouter`, `Routes`, `Route`.** `BrowserRouter` оборачивает приложение и даёт хукам
доступ к адресу. `Routes` выбирает из списка `Route` подходящий по `path` и показывает его
`element`. Маршрут `path="*"` срабатывает для любого незнакомого адреса — на нём строится
страница 404.

**`Link` и `NavLink`.** `Link to="..."` — замена `<a href>`: клик перехватывается, страница не
перезагружается. `NavLink` дополнительно знает, совпадает ли адрес со ссылкой, и передаёт это
в `className` (`isActive`) — так подсвечивается пункт меню; свойство `end` не даёт ссылке на
«/» считаться активной на всех страницах.

**Динамический маршрут.** В `path="/movie/:id"` часть `:id` — параметр; `useParams()` вернёт
объект `{ id }`.

**Хуки навигации.** `useNavigate()` — функция для перехода из кода (`navigate(-1)` — шаг назад
по истории); `useLocation()` — текущий адрес и `state`, переданный ссылкой
(`<Link state={...}>`); `useSearchParams()` — чтение и запись параметров после `?`
(`?q=Matrix&page=2`).

**`location.state`.** Данные, которые ссылка передаёт странице без показа в адресе. Они живут в
истории браузера, но при открытии прямой ссылки или после F5 `state` равен `null`, поэтому
страница должна уметь загрузить всё сама.

**`React.lazy` и `Suspense`.** `lazy(() => import('./pages/X'))` загружает код страницы отдельным
файлом при первом обращении, а `Suspense` показывает запасной вариант (`fallback`), пока файл
грузится. Сборка Vite делит код на несколько файлов (chunks).

## 3. Формулировка задания

Развить проект «Поиск фильмов» (React 19 + Vite + OMDb API): установить `react-router-dom`,
обернуть приложение в `BrowserRouter`, создать `Navbar` на `NavLink`, страницы `HomePage`
(подборка `?s=Marvel`), `SearchPage` (поиск из ЛР 6) и `MovieDetailsPage` (`/movie/:id`),
карточку `MovieCard` сделать ссылкой с передачей `state`, на странице фильма запрашивать
`?i=imdbID&plot=full`, обработать загрузку, ошибку сети и неверный ID, добавить кнопку «Назад».
Линтер — `oxlint`. Дополнительные задания:

1. синхронизация поискового запроса с параметром `?q=` (`useSearchParams`);
2. страница 404 (`path="*"`);
3. `React.lazy` + `Suspense` со спиннером.

## 4. Листинг программы

Структура проекта:

```text
lab07/
├── .env.example
├── index.html
├── package.json
├── public/no-poster.svg
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── omdb.js
    ├── history.js
    ├── index.css
    ├── components/
    │   ├── Navbar.jsx
    │   ├── MovieCard.jsx
    │   ├── Pagination.jsx
    │   ├── YearFilter.jsx
    │   └── SearchHistory.jsx
    └── pages/
        ├── HomePage.jsx
        ├── SearchPage.jsx
        ├── MovieDetailsPage.jsx
        └── NotFoundPage.jsx
```

Файлы `omdb.js`, `history.js`, `Pagination.jsx`, `YearFilter.jsx` и `SearchHistory.jsx`
перенесены из лабораторной работы 6 без изменений (листинги — в отчёте по ЛР 6).

**src/main.jsx**

```jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'

// BrowserRouter даёт всему приложению доступ к адресной строке:
// без него хуки useNavigate, useParams и компоненты Link/NavLink выбросят ошибку.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
```

**src/App.jsx**

```jsx
import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';

// React.lazy: код страницы загружается отдельным файлом только при первом заходе на неё.
// Пока файл едет по сети, Suspense показывает запасной вариант (fallback) со спиннером.
const HomePage = lazy(() => import('./pages/HomePage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const MovieDetailsPage = lazy(() => import('./pages/MovieDetailsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function App() {
  return (
    <div className="app">
      <Navbar />
      <main>
        <Suspense
          fallback={
            <p className="message">
              <span className="spinner" aria-hidden="true" /> Загрузка страницы...
            </p>
          }
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            {/* :id — динамический параметр, читается через useParams */}
            <Route path="/movie/:id" element={<MovieDetailsPage />} />
            {/* path="*" срабатывает, если ни один адрес выше не подошёл */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}

export default App;
```

**src/components/Navbar.jsx**

```jsx
import { NavLink } from 'react-router-dom';

// Шапка сайта. NavLink отличается от Link тем, что знает, активна ли ссылка
// (адрес совпал), и передаёт это в className — так подсвечивается текущий пункт.
const linkClass = ({ isActive }) => (isActive ? 'navbar__link navbar__link--active' : 'navbar__link');

function Navbar() {
  return (
    <header className="navbar">
      <span className="navbar__brand">🎬 Фильмы</span>
      <nav className="navbar__menu" aria-label="Основное меню">
        {/* end: «/» активна только на главной, а не на всех страницах, начинающихся с «/» */}
        <NavLink to="/" end className={linkClass}>
          Главная
        </NavLink>
        <NavLink to="/search" className={linkClass}>
          Поиск фильмов
        </NavLink>
      </nav>
    </header>
  );
}

export default Navbar;
```

**src/components/MovieCard.jsx**

```jsx
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMovie } from '../omdb';

// Краткое описание: запрашивается отдельно по imdbID (поиск ?s= его не возвращает).
// Вынесено в свой компонент, чтобы карточки без описания (главная) не делали лишних запросов.
function MoviePlot({ imdbID }) {
  const [plot, setPlot] = useState(null);
  const [plotStatus, setPlotStatus] = useState('loading'); // loading | done | error

  useEffect(() => {
    const controller = new AbortController();

    const loadPlot = async () => {
      try {
        const data = await getMovie(imdbID, 'short', controller.signal);
        setPlot(data.Plot && data.Plot !== 'N/A' ? data.Plot : null);
        setPlotStatus('done');
      } catch (err) {
        if (err.name !== 'AbortError') {
          setPlotStatus('error');
        }
      }
    };

    loadPlot();
    return () => controller.abort();
  }, [imdbID]);

  if (plotStatus === 'loading') {
    return (
      <p className="movie-card__plot">
        <span className="spinner spinner--small" role="status" aria-label="Загрузка описания" />
      </p>
    );
  }
  if (plotStatus === 'error') {
    return <p className="movie-card__plot movie-card__plot--muted">Не удалось загрузить описание.</p>;
  }
  return <p className="movie-card__plot">{plot ?? 'Описание отсутствует.'}</p>;
}

// Карточка фильма. Постер и название — ссылка на страницу /movie/:id.
// В state ссылки кладём весь объект фильма: страница деталей сразу покажет заголовок
// и постер, не дожидаясь ответа сервера.
function MovieCard({ movie, withPlot = false }) {
  const [posterFailed, setPosterFailed] = useState(false);

  // Фильмы без рабочего постера отсеивает searchMoviesWithPosters (omdb.js). Если картинка
  // всё же не загрузилась (например, пропало соединение), карточку не показываем совсем.
  if (posterFailed) {
    return null;
  }

  return (
    <article className="movie-card">
      {/* Link вместо <a href>: переход без перезагрузки страницы */}
      <Link to={`/movie/${movie.imdbID}`} state={{ movie }} className="movie-card__link">
        <img
          src={movie.Poster}
          alt={movie.Title}
          loading="lazy"
          onError={() => setPosterFailed(true)}
        />
        <h3>{movie.Title}</h3>
      </Link>
      <div className="movie-card__body">
        <p>
          <strong>Год:</strong> {movie.Year}
        </p>
        {withPlot && <MoviePlot imdbID={movie.imdbID} />}
      </div>
    </article>
  );
}

export default MovieCard;
```

**src/pages/HomePage.jsx**

```jsx
import { useState, useEffect } from 'react';
import MovieCard from '../components/MovieCard';
import { searchMoviesWithPosters } from '../omdb';

// Главная: при открытии сама загружает подборку фильмов (?s=Marvel).
// Показываются только фильмы с постером (см. searchMoviesWithPosters в omdb.js).
function HomePage() {
  const [movies, setMovies] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | error | success
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const loadMovies = async () => {
      try {
        const result = await searchMoviesWithPosters('Marvel', 1, controller.signal);
        setMovies(result.movies);
        setStatus('success');
      } catch (err) {
        // Если страницу закрыли до ответа, запрос отменён — ошибку не показываем
        if (err.name !== 'AbortError') {
          setError(err.message);
          setStatus('error');
        }
      }
    };

    loadMovies();
    return () => controller.abort();
  }, []);

  return (
    <section>
      <h1>Популярная подборка</h1>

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

      {status === 'success' && movies.length === 0 && <p className="message">Фильмов не найдено.</p>}

      {status === 'success' && movies.length > 0 && (
        <div className="movie-list">
          {movies.map((movie) => (
            <MovieCard key={movie.imdbID} movie={movie} />
          ))}
        </div>
      )}
    </section>
  );
}

export default HomePage;
```

**src/pages/SearchPage.jsx**

```jsx
import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import MovieCard from '../components/MovieCard';
import Pagination from '../components/Pagination';
import YearFilter from '../components/YearFilter';
import SearchHistory from '../components/SearchHistory';
import { searchMoviesWithPosters, hasApiKey } from '../omdb';
import { loadHistory, saveHistory, addToHistory } from '../history';

const MIN_QUERY_LENGTH = 3; // автопоиск стартует от трёх символов
const DEBOUNCE_MS = 500;

function parseYear(value) {
  const match = String(value).match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

// Страница поиска — перенесённый из лабораторной 6 поиск фильмов.
// Новое: поисковый запрос и номер страницы живут в адресной строке (?q=Matrix&page=2).
// Благодаря этому результат можно открыть по ссылке, а кнопка «Назад» с карточки
// возвращает к тому же поиску.
function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const urlPage = Math.max(1, parseInt(searchParams.get('page'), 10) || 1);

  const [query, setQuery] = useState(urlQuery); // текст в поле — стартует с ?q= из адреса
  const [movies, setMovies] = useState([]);
  const [status, setStatus] = useState(urlQuery ? 'loading' : 'idle'); // idle | loading | error | success
  const [error, setError] = useState(null);
  const [inputError, setInputError] = useState(null); // «Введите название фильма»
  const [hasNext, setHasNext] = useState(false); // есть ли следующая страница
  const [totalPages, setTotalPages] = useState(null); // null — пока неизвестно
  const [yearFrom, setYearFrom] = useState('');
  const [yearTo, setYearTo] = useState('');
  const [history, setHistory] = useState(loadHistory);

  // Счётчик «повторить запрос»: нужен, когда адрес не меняется, а искать надо снова
  const [reloadKey, setReloadKey] = useState(0);

  // Запрос, который пользователь отправил осознанно (кнопка, Enter, клик по истории).
  // Только такие запросы попадают в историю; промежуточные запросы автопоиска — нет.
  const historyQueryRef = useRef(null);

  // Главный эффект: адрес (?q=, ?page=) — источник истины. Изменился адрес — ищем.
  // Так работают и ввод, и ссылка, и кнопки «Назад»/«Вперёд» браузера.
  // Функция очистки отменяет запрос при смене адреса и при уходе со страницы,
  // поэтому «старый» ответ не перезапишет результаты нового.
  useEffect(() => {
    if (!urlQuery) return;

    const controller = new AbortController();

    const loadMovies = async () => {
      setStatus('loading');
      setError(null);

      try {
        const result = await searchMoviesWithPosters(urlQuery, urlPage, controller.signal);
        setMovies(result.movies);
        setHasNext(result.hasNext);
        setTotalPages(result.totalPages);
        setStatus('success');
        // В историю попадают осознанные удачные поиски с результатами (первая страница)
        if (urlPage === 1 && result.movies.length > 0 && historyQueryRef.current === urlQuery) {
          setHistory((prev) => addToHistory(prev, urlQuery));
          historyQueryRef.current = null;
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setMovies([]);
        setHasNext(false);
        setTotalPages(null);
        setStatus('error');
        setError(err.message);
      }
    };

    loadMovies();
    return () => controller.abort();
  }, [urlQuery, urlPage, reloadKey]);

  // Автопоиск с debounce: через 500 мс после паузы в наборе записываем текст в адрес,
  // а дальше срабатывает эффект выше. replace — чтобы набор не засорял историю браузера.
  useEffect(() => {
    const trimmed = query.trim();

    const timer = setTimeout(() => {
      if (trimmed.length >= MIN_QUERY_LENGTH) {
        if (trimmed !== urlQuery) {
          setSearchParams({ q: trimmed }, { replace: true });
        }
      } else if (trimmed.length === 0 && urlQuery) {
        setSearchParams({}, { replace: true }); // поле очистили — убираем ?q=
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query, urlQuery, setSearchParams]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  // Если адрес не изменится (тот же запрос, первая страница), эффект не сработает —
  // тогда повторяем запрос через счётчик (например, после ошибки).
  const startSearch = (searchQuery) => {
    historyQueryRef.current = searchQuery;
    if (searchQuery === urlQuery && urlPage === 1) {
      setReloadKey((key) => key + 1);
    } else {
      setSearchParams({ q: searchQuery });
    }
  };

  // Без ?q= страница всегда «чистая», даже если состояние осталось от прошлого поиска
  const view = urlQuery ? status : 'idle';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (view === 'loading') return; // запрет повторных запросов во время загрузки

    const trimmed = query.trim();
    if (!trimmed) {
      setInputError('Введите название фильма');
      return;
    }
    startSearch(trimmed);
  };

  const handleHistorySelect = (item) => {
    if (view === 'loading') return;
    setQuery(item);
    setInputError(null);
    startSearch(item);
  };

  // Фильтр по годам — на клиенте, по загруженной странице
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
    <section>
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
          onChange={(e) => {
            setQuery(e.target.value);
            setInputError(null);
          }}
          placeholder="Название фильма, например Matrix"
          aria-label="Название фильма"
        />
        <button type="submit" disabled={view === 'loading'}>
          Найти
        </button>
      </form>
      {inputError && <p className="field-error">{inputError}</p>}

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
        disabled={view === 'loading'}
        onSelect={handleHistorySelect}
        onClear={() => setHistory([])}
      />

      {view === 'idle' && <p className="message">Введите название фильма и нажмите «Найти».</p>}

      {view === 'loading' && (
        <p className="message">
          <span className="spinner" aria-hidden="true" /> Загрузка...
        </p>
      )}

      {view === 'error' && (
        <div className="error">
          <p>Ошибка: {error}</p>
        </div>
      )}

      {view === 'success' && movies.length === 0 && (
        <p className="message">Ничего не найдено по вашему запросу.</p>
      )}

      {view === 'success' && movies.length > 0 && (
        <>
          {visibleMovies.length === 0 ? (
            <p className="message">На этой странице нет фильмов из выбранного диапазона лет.</p>
          ) : (
            <div className="movie-list">
              {visibleMovies.map((movie) => (
                <MovieCard key={movie.imdbID} movie={movie} withPlot />
              ))}
            </div>
          )}
          <Pagination
            page={urlPage}
            totalPages={totalPages}
            hasNext={hasNext}
            onPageChange={(newPage) => setSearchParams({ q: urlQuery, page: String(newPage) })}
          />
        </>
      )}
    </section>
  );
}

export default SearchPage;
```

**src/pages/MovieDetailsPage.jsx**

```jsx
import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getMovie } from '../omdb';

const NO_POSTER = '/no-poster.svg';

// OMDb возвращает 'N/A' для отсутствующих данных — такие строки не показываем
const hasValue = (value) => value && value !== 'N/A';

function MovieDetailsPage() {
  const { id } = useParams(); // :id из адреса /movie/:id
  const navigate = useNavigate(); // программная навигация
  const location = useLocation(); // location.state — то, что передала ссылка из карточки

  // Превью из state: заголовок и постер видны сразу. После F5 или при открытии
  // прямой ссылки state пуст (null) — тогда ждём ответ сервера.
  const [movie, setMovie] = useState(location.state?.movie || null);
  const [status, setStatus] = useState('loading'); // loading | error | success
  const [error, setError] = useState(null);
  const [posterFailed, setPosterFailed] = useState(false);

  // Полные сведения о фильме (?i=imdbID&plot=full) запрашиваем при открытии
  // страницы и повторно, если изменился id.
  useEffect(() => {
    const controller = new AbortController();

    const loadMovie = async () => {
      try {
        const data = await getMovie(id, 'full', controller.signal);
        setMovie(data);
        setStatus('success');
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message);
          setStatus('error');
        }
      }
    };

    loadMovie();
    return () => controller.abort();
  }, [id]);

  // «Назад» по истории. location.key === 'default' означает, что страницу открыли
  // напрямую (в истории нет предыдущей страницы нашего сайта) — тогда идём на главную.
  const handleBack = () => {
    if (location.key === 'default') {
      navigate('/');
    } else {
      navigate(-1);
    }
  };

  const hasPoster = movie?.Poster && movie.Poster !== 'N/A' && !posterFailed;
  const rows = movie
    ? [
        ['Год', movie.Year],
        ['Возрастной рейтинг', movie.Rated],
        ['Длительность', movie.Runtime],
        ['Жанр', movie.Genre],
        ['Режиссёр', movie.Director],
        ['Актёры', movie.Actors],
        ['Рейтинг IMDb', movie.imdbRating],
      ].filter(([, value]) => hasValue(value))
    : [];

  return (
    <section className="details">
      <button type="button" className="back-button" onClick={handleBack}>
        ← Назад
      </button>

      {status === 'error' && (
        <div className="error">
          <p>Ошибка: {error}</p>
        </div>
      )}

      {status !== 'error' && movie && (
        <div className="details__content">
          <img
            className={hasPoster ? 'details__poster' : 'details__poster details__poster--empty'}
            src={hasPoster ? movie.Poster : NO_POSTER}
            alt={movie.Title}
            onError={() => setPosterFailed(true)}
          />
          <div>
            <h1>{movie.Title}</h1>

            {status === 'loading' && (
              <p className="message message--left">
                <span className="spinner" aria-hidden="true" /> Загружаем подробности...
              </p>
            )}

            {status === 'success' && (
              <>
                <dl className="details__list">
                  {rows.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <h2>Сюжет</h2>
                <p>{hasValue(movie.Plot) ? movie.Plot : 'Описание отсутствует.'}</p>
              </>
            )}
          </div>
        </div>
      )}

      {status === 'loading' && !movie && (
        <p className="message">
          <span className="spinner" aria-hidden="true" /> Загрузка...
        </p>
      )}
    </section>
  );
}

export default MovieDetailsPage;
```

**src/pages/NotFoundPage.jsx**

```jsx
import { Link } from 'react-router-dom';

// Показывается для любого адреса, которого нет в списке маршрутов (path="*").
function NotFoundPage() {
  return (
    <section className="not-found">
      <h1>404</h1>
      <p>Страница не найдена: такого адреса в приложении нет.</p>
      <Link to="/">← На главную</Link>
    </section>
  );
}

export default NotFoundPage;
```

## 5. Результаты выполнения

Сборка (`npm run build`) — страницы вынесены в отдельные файлы:

```text
> movie-search@0.0.0 build
> vite build

vite v8.3.8 building client environment for production...
transforming...
✓ 35 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                             0.47 kB │ gzip:  0.32 kB
dist/assets/index-_eGvz3S9.css              3.95 kB │ gzip:  1.32 kB
dist/assets/NotFoundPage-D9X5geYt.js        0.36 kB │ gzip:  0.29 kB
dist/assets/HomePage-pNFhLKSc.js            1.08 kB │ gzip:  0.63 kB
dist/assets/MovieCard-GJR59VTr.js           1.40 kB │ gzip:  0.74 kB
dist/assets/MovieDetailsPage-B1i5D83M.js    2.10 kB │ gzip:  1.07 kB
dist/assets/omdb-DUHc3Xjl.js                2.13 kB │ gzip:  1.21 kB
dist/assets/SearchPage-Dy_4KpZl.js          5.70 kB │ gzip:  2.44 kB
dist/assets/index-v2cQs7GS.js             261.65 kB │ gzip: 83.50 kB

✓ built in 266ms
```

Линтер (`npm run lint`, oxlint) ошибок и предупреждений не выдал:

```text
> movie-search@0.0.0 lint
> oxlint

Found 0 warnings and 0 errors.
Finished in 19ms on 14 files with 104 rules using 2 threads.
```

Проверка поведения в браузере (автоматический сценарий в Edge; ответы OMDb подставлены
тестовым набором, чтобы не расходовать дневной лимит ключа и воспроизвести ошибки):

```text
OK   главная: сама загрузила подборку (?s=Marvel) — 10 карточек
OK   в меню подсвечен пункт «Главная»
OK   переход по ссылке меню без перезагрузки страницы
OK   подсвечен пункт «Поиск фильмов»
OK   битая ссылка на постер: такие фильмы скрыты, остались только с рабочей картинкой
OK   поиск «matrix»: адрес /search?q=matrix, 4 карточки (без постера скрыта)
OK   у всех карточек постер реально загрузился (пустых нет)
OK   клик по карточке: адрес /movie/tt0133093
OK   заголовок виден сразу — из location.state
OK   подробности загружены: режиссёр и полный сюжет (plot=full)
OK   «← Назад»: тот же поиск, запрос в поле
OK   прямая ссылка (state пуст): страница загрузилась по id
OK   «← Назад» при прямой ссылке ведёт на главную
OK   неверный id: «Ошибка: Фильм с таким ID не найден»
OK   /search?q=marvel&page=2: поле заполнено, открыта вторая страница (10 карточек)
OK   пагинация меняет адрес (page=1)
OK   пока печатаем — адрес не меняется
OK   через ≈500 мс после паузы запрос попал в адрес (?q=matrix)
OK   несуществующий адрес: страница 404 (path="*")
OK   со страницы 404 ссылка ведёт на главную

Все проверки пройдены (20)
```

Модульные проверки компонентов (отдельный прогон без браузера, те же подставные ответы):

```text
OK   React.lazy: пока страница грузится — «Загрузка страницы...», затем сама страница
OK   шапка: пункты «Главная» и «Поиск фильмов» — обычные ссылки с адресами / и /search
OK   шапка: активный пункт подсвечивается (aria-current + класс), на другой странице — другой
OK   переход по ссылкам не перезагружает страницу (состояние шапки и документа сохраняется)
OK   несуществующий адрес → страница 404 со ссылкой на главную
OK   при открытии сама загружает подборку: «Загрузка...», затем 10 карточек (?s=Marvel)
OK   на главной карточки без лишних запросов описаний
OK   ошибка сети на главной → «Ошибка: Ошибка сети: 500»
OK   карточка — ссылка на /movie/:imdbID
OK   /search без запроса: подсказка, запросов нет
OK   поиск по кнопке: «Загрузка...», кнопка заблокирована, адрес /search?q=matrix, 5 карточек
OK   повторные запросы во время загрузки запрещены (двойной клик и Enter → один запрос)
OK   ничего не найдено → «Ничего не найдено по вашему запросу.»
OK   ошибка 500 → «Ошибка: Ошибка сети: 500»; повторный поиск того же запроса отправляет запрос снова
OK   поле Error от OMDb (лимит запросов) → понятная ошибка
OK   пустое поле + «Найти» → «Введите название фильма», запроса и смены адреса нет
OK   debounce: пока печатаем — запросов нет; через ≈500 мс адрес /search?q=matrix и один запрос
OK   debounce: короткий ввод (2 символа) не запускает поиск
OK   Enter раньше таймера: автопоиск не дублирует запрос
OK   useSearchParams: /search?q=Matrix — поле заполнено, поиск стартует сам, запрос один
OK   useSearchParams: ?q=marvel&page=2 открывает вторую страницу результатов
OK   пагинация меняет адрес: «Следующая» → page=2, «Предыдущая» → page=1
OK   очистка поля убирает ?q= из адреса и возвращает подсказку
OK   новый запрос отменяет предыдущий (AbortController), показан только последний
OK   карточки результатов поиска показывают описание; фильм без постера (N/A) скрыт
OK   фильмы с битой ссылкой на постер (картинка не грузится) скрыты
OK   все найденные фильмы без постера → «Ничего не найдено»
OK   фильтр по году: 2003…2003 → 2 карточки
OK   история: автопоиск запрос в историю не пишет, «Найти» — пишет
OK   история: запрос сохраняется в localStorage, клик ищет заново, «Очистить» удаляет
OK   ключ не задан: подсказка про .env и ошибка при поиске, запросов нет
OK   клик по карточке → /movie/:id; заголовок из state виден сразу, затем подробности (?i=…&plot=full)
OK   прямая ссылка (state пуст, как после F5): «Загрузка...», затем подробности
OK   значения N/A не показываются; нет сюжета → «Описание отсутствует.»; постер — заглушка
OK   неверный ID → «Ошибка: Фильм с таким ID не найден», без заголовка фильма
OK   ошибка сети на странице фильма → «Ошибка: Ошибка сети: 500»
OK   «← Назад» (navigate(-1)) возвращает к тому же поиску, результаты на месте
OK   «← Назад» при прямой ссылке (истории нет) ведёт на главную
OK   уход со страницы фильма отменяет запрос подробностей

Все проверки пройдены (39)
```

Главная — подборка загрузилась сама, пункт «Главная» подсвечен:

![Главная](img/lab07-home.png)

Страница поиска до ввода запроса, подсвечен «Поиск фильмов»:

![Поиск](img/lab07-search-empty.png)

Результаты поиска; запрос попал в адрес (`/search?q=matrix`):

![Результаты поиска](img/lab07-search-results.png)

Страница фильма сразу после клика: заголовок и постер взяты из `state`, подробности загружаются:

![Подробности загружаются](img/lab07-details-loading.png)

Страница фильма после ответа сервера (`plot=full`):

![Страница фильма](img/lab07-details.png)

Неверный ID:

![Неверный ID](img/lab07-details-error.png)

Адрес с параметрами `/search?q=marvel&page=2` открывает нужную страницу результатов:

![Параметры в адресе](img/lab07-search-params.png)

Страница 404:

![404](img/lab07-404.png)

## 6. Объяснение результатов

* **Маршруты.** `main.jsx` оборачивает приложение в `BrowserRouter`, `App.jsx` рисует `Navbar`
  и `Routes` с четырьмя маршрутами: `/`, `/search`, `/movie/:id` и `*` (404).
* **Без перезагрузки.** Переходы выполняют `Link` и `NavLink`; в проверке видно, что после
  переходов по меню шапка остаётся тем же элементом страницы, то есть документ не пересоздаётся.
* **`NavLink`.** Функция в `className` получает `isActive` и добавляет класс подсветки; на
  ссылке «Главная» стоит `end`, иначе она была бы активна на всех страницах.
* **Карточка.** `Link to={`/movie/${imdbID}`} state={{ movie }}` меняет адрес и передаёт
  фильм, поэтому страница фильма сразу показывает заголовок и постер.
* **Страница фильма.** `useParams` даёт `id`, начальное значение состояния —
  `location.state?.movie || null`. Эффект с зависимостью `[id]` запрашивает `?i=id&plot=full`
  с `AbortController`; при ошибке показывается сообщение («Фильм с таким ID не найден», «Ошибка
  сети: 500»). При открытии по прямой ссылке или после F5 `state` пуст, и страница показывает
  «Загрузка...» до ответа. Значения `N/A` не выводятся.
* **Кнопка «Назад».** `navigate(-1)` возвращает на прошлую страницу (в том числе к тому же
  поиску). Если страницу открыли напрямую (`location.key === 'default'`), истории нет, и кнопка
  ведёт на главную.
* **`useSearchParams`.** Адрес — источник истины: поисковый запрос и страница хранятся в
  `?q=` и `?page=`, а эффект с зависимостями `[urlQuery, urlPage]` выполняет запрос. Поэтому
  поиск работает по ссылке, а «Назад» с карточки возвращает к тому же результату. Автопоиск с
  задержкой записывает запрос в адрес с `replace: true`, чтобы набор текста не засорял историю
  браузера.
* **404.** Маршрут `path="*"` показывает страницу «404» со ссылкой на главную.
* **`lazy` + `Suspense`.** Каждая страница — отдельный файл в сборке (см. вывод `npm run
  build`); пока файл грузится, показывается «Загрузка страницы...».
* **Ограничение.** Если адрес меняется не вводом (клик по меню, «Назад» браузера между разными
  запросами), результаты следуют за адресом, а текст в поле поиска остаётся прежним.
* **Отличия от слайдов.** К карточке добавлено необязательное свойство `withPlot` (краткое
  описание на странице поиска, как в ЛР 6); фильмы без постера (`Poster: N/A`) и с битой ссылкой на постер (картинка не загружается) в списках и на главной скрыты, а страницу добирают
  следующими результатами OMDb (`searchMoviesWithPosters`, как в ЛР 6); на странице фильма при
  прямой ссылке без постера показывается невысокая заглушка `/no-poster.svg`; в историю поиска попадают только осознанные запросы (кнопка, Enter, клик по
  записи), а не промежуточные запросы автопоиска.

## 7. Ответы на вопросы

**Чем `Link` отличается от `<a href>`?** `<a href>` заставляет браузер заново загрузить страницу
и сбрасывает состояние React; `Link` перехватывает клик и меняет адрес средствами History API.

**Чем `NavLink` отличается от `Link`?** `NavLink` знает, активна ли ссылка, и позволяет
подсветить текущий пункт меню.

**Зачем свойство `end` у `NavLink` на «/»?** Без него путь «/» совпадает с началом любого
адреса, и пункт «Главная» подсвечивался бы всегда.

**Что будет, если забыть `BrowserRouter`?** Любой хук маршрутизации и `Link` выбросят ошибку:
контекста роутера нет.

**Зачем передавать `state` в `Link`, если страница всё равно делает запрос?** Заголовок и постер
видны мгновенно, пока идёт загрузка. Но опираться только на `state` нельзя: при F5 или
прямой ссылке он равен `null`, поэтому страница обязана загрузить данные по `id` сама.

**Как получить параметр из адреса `/movie/tt0133093`?** `const { id } = useParams()` при
маршруте `path="/movie/:id"`.

**Что делает `navigate(-1)`?** Переходит на шаг назад по истории браузера; для прямой ссылки
истории нет, поэтому в таком случае используется переход на главную.

**Зачем `useSearchParams`, если можно хранить запрос в `useState`?** Параметры в адресе позволяют
поделиться ссылкой на поиск, обновить страницу без потери результата и вернуться «Назад» к
тому же поиску.

**Зачем `React.lazy` и `Suspense`?** Код страницы загружается только при первом обращении к ней:
меньше начальный файл, быстрее первый показ; `Suspense` показывает индикатор на время загрузки.

**Как работает маршрут `path="*"`?** Он совпадает с любым адресом, для которого не нашлось более
точного маршрута, поэтому на нём строят страницу 404.

## 8. Вывод

Приложение «Поиск фильмов» переведено на многостраничную архитектуру: `BrowserRouter`, `Routes`,
`NavLink` и `Link`, страницы `HomePage`, `SearchPage`, `MovieDetailsPage`, динамический маршрут
`/movie/:id` с `useParams`, `useLocation` и `useNavigate`, запрос полных сведений о фильме с
обработкой загрузки и ошибок. Выполнены дополнительные задания: `useSearchParams` (`?q=` и
`?page=`), страница 404 и `React.lazy` + `Suspense`. Проект собирается и проходит линтер без
ошибок и предупреждений, поведение проверено автоматическими сценариями.
