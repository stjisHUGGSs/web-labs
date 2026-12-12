import { useRef } from 'react';

export default function TodoSearch({
  value,
  onChange,
  isSearching,
  isSearchActive,
  foundCount,
  totalCount,
  history,
  onClearHistory,
}) {
  const inputRef = useRef(null);

  function clearSearch() {
    onChange('');
    inputRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape' && value) {
      event.preventDefault();
      clearSearch();
    }
  }

  return (
    <section className="search-section" aria-label="Поиск задач">
      <div className="search-row">
        <div className="search-field-wrap">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <label className="sr-only" htmlFor="todo-search">Поиск по задачам</label>
          <input
            ref={inputRef}
            id="todo-search"
            className="text-input search-input"
            type="search"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Найти задачу..."
            aria-label="Поиск по задачам"
            autoComplete="off"
          />
          {isSearching && <span className="search-status" role="status" aria-live="polite">Поиск...</span>}
        </div>
        {value && (
          <button className="button button-quiet" type="button" onClick={clearSearch}>
            Очистить
          </button>
        )}
      </div>

      {isSearchActive && !isSearching && (
        <p className="search-result-count" aria-live="polite">
          Найдено: {foundCount} из {totalCount}
        </p>
      )}

      {history.length > 0 && (
        <div className="history-block">
          <div className="history-heading">
            <span>Недавние запросы</span>
            <button className="text-button" type="button" onClick={onClearHistory}>
              Очистить историю
            </button>
          </div>
          <div className="history-tags">
            {history.map((item) => (
              <button
                className="history-tag"
                type="button"
                key={item}
                onClick={() => {
                  onChange(item);
                  inputRef.current?.focus();
                }}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
