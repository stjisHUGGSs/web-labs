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
