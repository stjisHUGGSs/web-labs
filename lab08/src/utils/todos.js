export function createTodo(id, text) {
  return { id, text: text.trim(), completed: false };
}

export function toggleTodo(todos, id) {
  return todos.map((todo) => (
    todo.id === id ? { ...todo, completed: !todo.completed } : todo
  ));
}

export function deleteTodo(todos, id) {
  return todos.filter((todo) => todo.id !== id);
}

export function filterTodos(todos, filter) {
  if (filter === 'active') return todos.filter((todo) => !todo.completed);
  if (filter === 'completed') return todos.filter((todo) => todo.completed);
  return todos;
}
