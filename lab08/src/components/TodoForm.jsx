import { useState } from 'react';

export default function TodoForm({ onAdd }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    if (!text.trim()) {
      setError('Введите название задачи.');
      return;
    }
    onAdd(text.trim());
    setText('');
    setError('');
  }

  return (
    <form className="todo-form" onSubmit={handleSubmit}>
      <label className="sr-only" htmlFor="new-todo">Новая задача</label>
      <div className="form-row">
        <input
          id="new-todo"
          className="text-input"
          value={text}
          onChange={(event) => { setText(event.target.value); setError(''); }}
          placeholder="Например, подготовить лабораторную"
          autoComplete="off"
        />
        <button className="button button-primary" type="submit">Добавить</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
