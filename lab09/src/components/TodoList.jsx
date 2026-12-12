import TodoItem from './TodoItem.jsx';

export default function TodoList({
  todos,
  totalCount,
  searchError,
  isSearchActive,
  searchQuery,
  onToggle,
  onDelete,
  onUpdate,
}) {
  if (searchError) {
    return <p className="empty-state error-state" role="alert">{searchError}</p>;
  }

  if (todos.length === 0) {
    if (isSearchActive) {
      return <p className="empty-state">По вашему запросу задачи не найдены</p>;
    }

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
          searchQuery={isSearchActive ? searchQuery : ''}
        />
      ))}
    </ul>
  );
}
