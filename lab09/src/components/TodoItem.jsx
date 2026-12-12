import { useState } from 'react';
import { MAX_TODO_LENGTH, validateTodoTitle } from '../utils/todoValidation.js';

function HighlightedText({ text, query }) {
  const normalizedText = text.toLowerCase();
  const normalizedQuery = query.trim().toLowerCase();
  const index = normalizedQuery ? normalizedText.indexOf(normalizedQuery) : -1;

  if (index < 0) return text;

  const before = text.slice(0, index);
  const match = text.slice(index, index + normalizedQuery.length);
  const after = text.slice(index + normalizedQuery.length);

  return <>{before}<mark>{match}</mark>{after}</>;
}

export default function TodoItem({ todo, onToggle, onDelete, onUpdate, searchQuery }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(todo.text);
  const [touched, setTouched] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const error = validateTodoTitle(draft);
  const isTooLong = draft.length > MAX_TODO_LENGTH;
  const showError = Boolean(error) && (isTooLong || touched || hasSubmitted);

  function startEditing() {
    setDraft(todo.text);
    setTouched(false);
    setHasSubmitted(false);
    setIsEditing(true);
  }

  function cancelEditing() {
    setDraft(todo.text);
    setIsEditing(false);
    setTouched(false);
    setHasSubmitted(false);
  }

  function saveEditing() {
    setHasSubmitted(true);
    if (error) return;
    onUpdate(todo.id, draft.trim());
    setIsEditing(false);
    setTouched(false);
    setHasSubmitted(false);
  }

  function handleEditKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      saveEditing();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelEditing();
    }
  }

  return (
    <li className={`todo-item${todo.completed ? ' is-completed' : ''}`}>
      <input
        className="todo-checkbox"
        type="checkbox"
        checked={todo.completed}
        onChange={() => onToggle(todo.id)}
        aria-label={`${todo.completed ? 'Вернуть в активные' : 'Отметить выполненной'}: ${todo.text}`}
      />

      {isEditing ? (
        <div className="edit-content">
          <input
            className={`text-input edit-input${showError ? ' is-invalid' : ''}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => setTouched(true)}
            onKeyDown={handleEditKeyDown}
            aria-label="Редактирование задачи"
            aria-invalid={showError}
            aria-describedby={showError ? `edit-error-${todo.id} edit-counter-${todo.id}` : `edit-counter-${todo.id}`}
            autoFocus
          />
          <div className="edit-meta">
            {showError && <span className="form-error" id={`edit-error-${todo.id}`} role="alert">{error}</span>}
            <span className={`char-counter${isTooLong ? ' is-over' : ''}`} id={`edit-counter-${todo.id}`}>
              {draft.length} / {MAX_TODO_LENGTH}
            </span>
          </div>
          <div className="item-actions">
            <button className="icon-button action-save" type="button" onClick={saveEditing} disabled={isTooLong} aria-label="Сохранить изменения">✓</button>
            <button className="icon-button" type="button" onClick={cancelEditing} aria-label="Отменить редактирование">×</button>
          </div>
        </div>
      ) : (
        <>
          <span
            className="todo-text"
            onDoubleClick={startEditing}
            title="Двойной щелчок — редактировать"
          >
            <HighlightedText text={todo.text} query={searchQuery} />
          </span>
          <div className="item-actions">
            <button className="icon-button" type="button" onClick={startEditing} aria-label={`Редактировать: ${todo.text}`} title="Редактировать">✎</button>
            <button className="icon-button delete-button" type="button" onClick={() => onDelete(todo.id)} aria-label={`Удалить: ${todo.text}`} title="Удалить">×</button>
          </div>
        </>
      )}
    </li>
  );
}
