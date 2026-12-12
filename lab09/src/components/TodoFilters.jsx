const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'active', label: 'Активные' },
  { id: 'completed', label: 'Выполненные' },
];

export default function TodoFilters({ value, onChange, counts, onClearCompleted }) {
  return (
    <div className="toolbar">
      <div className="filter-group" role="group" aria-label="Фильтр задач">
        {FILTERS.map((filter) => (
          <button
            key={filter.id}
            className={`filter-button${value === filter.id ? ' is-active' : ''}`}
            type="button"
            aria-pressed={value === filter.id}
            onClick={() => onChange(filter.id)}
          >
            {filter.label}
            <span className="filter-count">{counts[filter.id]}</span>
          </button>
        ))}
      </div>
      {counts.completed > 0 && (
        <button className="text-button clear-completed" type="button" onClick={onClearCompleted}>
          Очистить выполненные
        </button>
      )}
    </div>
  );
}
