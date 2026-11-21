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
