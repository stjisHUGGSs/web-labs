import TodoItem from './TodoItem.jsx';

export default function TodoList({ todos, totalCount, onToggle, onDelete, onUpdate }) {
  if (todos.length === 0) {
    const message = totalCount === 0
      ? 'Пока задач нет. Добавьте первую задачу выше.'
      : 'В этом разделе пока нет задач.';
    return <p className="empty-state">{message}</p>;
  }

  return (
    <ul className="todo-list">
      {todos.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggle}
          onDelete={onDelete}
          onUpdate={onUpdate}
        />
      ))}
    </ul>
  );
}
