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
