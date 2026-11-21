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
