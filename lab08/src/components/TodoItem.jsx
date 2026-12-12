import { useState } from 'react';

export default function TodoItem({ todo, onToggle, onDelete, onUpdate }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(todo.text);

  function startEditing() {
    setDraft(todo.text);
    setIsEditing(true);
  }

  function saveEditing() {
    if (!draft.trim()) {
      setDraft(todo.text);
      setIsEditing(false);
      return;
    }
    onUpdate(todo.id, draft.trim());
    setIsEditing(false);
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') saveEditing();
    if (event.key === 'Escape') {
      setDraft(todo.text);
      setIsEditing(false);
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
        <input
          className="text-input edit-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={saveEditing}
          autoFocus
          aria-label="Редактирование задачи"
        />
      ) : (
        <span className="todo-text" onDoubleClick={startEditing} title="Двойной щелчок — редактировать">
          {todo.text}
        </span>
      )}
      <div className="item-actions">
        {isEditing ? (
          <button className="icon-button" type="button" onMouseDown={(event) => event.preventDefault()} onClick={saveEditing} aria-label="Сохранить">✓</button>
        ) : (
          <button className="icon-button" type="button" onClick={startEditing} aria-label={`Редактировать: ${todo.text}`}>✎</button>
        )}
        <button className="icon-button delete-button" type="button" onClick={() => onDelete(todo.id)} aria-label={`Удалить: ${todo.text}`}>×</button>
      </div>
    </li>
  );
}
