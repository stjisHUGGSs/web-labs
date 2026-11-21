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
