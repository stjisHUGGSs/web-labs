import { useRef, useState } from 'react';
import { MAX_TODO_LENGTH, validateTodoTitle } from '../utils/todoValidation.js';

export default function TodoForm({ onAdd }) {
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const inputRef = useRef(null);

  const error = validateTodoTitle(text);
  const isTooLong = text.length > MAX_TODO_LENGTH;
  const isNearLimit = text.length >= MAX_TODO_LENGTH - 15 && !isTooLong;
  const showError = Boolean(error) && (isTooLong || touched || hasSubmitted);
  const describedBy = showError
    ? 'todo-form-error todo-form-counter'
    : 'todo-form-counter';

  function handleSubmit(event) {
    event.preventDefault();
    setHasSubmitted(true);

    if (error) {
      inputRef.current?.focus();
      return;
    }

    onAdd(text.trim());
    setText('');
    setTouched(false);
    setHasSubmitted(false);
    inputRef.current?.focus();
  }

  return (
    <form className="todo-form" onSubmit={handleSubmit} noValidate>
      <label className="sr-only" htmlFor="new-todo">Новая задача</label>
      <div className="form-row">
        <input
          ref={inputRef}
          id="new-todo"
          className={`text-input todo-input${showError ? ' is-invalid' : ''}`}
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="Например, подготовить лабораторную"
          aria-label="Текст новой задачи"
          aria-invalid={showError}
          aria-describedby={describedBy}
          autoComplete="off"
        />
        <button className="button button-primary" type="submit" disabled={isTooLong}>
          Добавить
        </button>
      </div>
      <div className="form-meta">
        {showError ? (
          <p className="form-error" id="todo-form-error" role="alert">{error}</p>
        ) : <span />}
        <span
          id="todo-form-counter"
          className={`char-counter${isNearLimit ? ' is-near' : ''}${isTooLong ? ' is-over' : ''}`}
          aria-live="polite"
        >
          {text.length} / {MAX_TODO_LENGTH}
        </span>
      </div>
    </form>
  );
}
