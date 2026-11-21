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
