// Последние запросы: клик по запросу запускает поиск заново.
function SearchHistory({ items, disabled, onSelect, onClear }) {
  if (items.length === 0) return null;

  return (
    <section className="history" aria-label="История поиска">
      <span>Недавно искали:</span>
      {items.map((item) => (
        <button
          key={item}
          type="button"
          className="chip"
          disabled={disabled}
          onClick={() => onSelect(item)}
        >
          {item}
        </button>
      ))}
      <button type="button" className="link-button" onClick={onClear}>
        Очистить
      </button>
    </section>
  );
}

export default SearchHistory;
