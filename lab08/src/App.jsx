import { useEffect, useMemo, useState } from 'react';
import TodoForm from './components/TodoForm.jsx';
import TodoFilters from './components/TodoFilters.jsx';
import TodoList from './components/TodoList.jsx';
import { createTodo, deleteTodo, filterTodos, toggleTodo } from './utils/todos.js';
import './App.css';

const STORAGE_KEY = 'todos';

function loadTodos() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((todo) => (
      todo && (typeof todo.id === 'string' || typeof todo.id === 'number')
      && typeof todo.text === 'string' && typeof todo.completed === 'boolean'
    ));
  } catch {
    return [];
  }
}

function createId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function App() {
  // Общее состояние находится в App.jsx и передаётся дочерним компонентам через props.
  const [todos, setTodos] = useState(loadTodos);
  const [filter, setFilter] = useState('all');

  // Синхронизация с localStorage после каждого изменения массива задач.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch {
      // Если хранилище недоступно, список продолжает работать в памяти.
    }
  }, [todos]);

  function addTodo(text) {
    setTodos((previous) => [...previous, createTodo(createId(), text)]);
    setFilter('all');
  }

  function handleToggle(id) {
    setTodos((previous) => toggleTodo(previous, id));
  }

  function handleDelete(id) {
    setTodos((previous) => deleteTodo(previous, id));
  }

  function handleUpdate(id, text) {
    setTodos((previous) => previous.map((todo) => (
      todo.id === id ? { ...todo, text: text.trim() } : todo
    )));
  }

  function clearCompleted() {
    setTodos((previous) => previous.filter((todo) => !todo.completed));
  }

  const visibleTodos = useMemo(() => filterTodos(todos, filter), [todos, filter]);
  const counts = useMemo(() => ({
    all: todos.length,
    active: todos.filter((todo) => !todo.completed).length,
    completed: todos.filter((todo) => todo.completed).length,
  }), [todos]);

  return (
    <main className="app-shell">
      <section className="todo-card" aria-labelledby="page-title">
        <header className="app-header">
          <p className="eyebrow">ЛАБОРАТОРНАЯ РАБОТА №8</p>
          <h1 id="page-title">Мои задачи</h1>
          <p className="subtitle">Список дел с автоматическим сохранением.</p>
        </header>
        <TodoForm onAdd={addTodo} />
        <TodoFilters
          value={filter}
          onChange={setFilter}
          counts={counts}
          onClearCompleted={clearCompleted}
        />
        <TodoList
          todos={visibleTodos}
          totalCount={todos.length}
          onToggle={handleToggle}
          onDelete={handleDelete}
          onUpdate={handleUpdate}
        />
        <footer className="app-footer">Изменения автоматически сохраняются в localStorage.</footer>
      </section>
    </main>
  );
}
