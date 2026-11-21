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
