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
