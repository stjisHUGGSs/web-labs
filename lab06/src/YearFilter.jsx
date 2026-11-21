// Фильтр по году выпуска («от» и «до»). Значения хранит родитель,
// здесь только поля ввода; в годах допускаются лишь цифры.
function YearFilter({ from, to, error, onChange }) {
  return (
    <fieldset className="year-filter">
      <legend>Год выпуска (фильтр на странице результатов)</legend>
      <label>
        от
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="1990"
          aria-label="Год от"
          value={from}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''), to)}
        />
      </label>
      <label>
        до
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="2024"
          aria-label="Год до"
          value={to}
          onChange={(e) => onChange(from, e.target.value.replace(/\D/g, ''))}
        />
      </label>
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}

export default YearFilter;
