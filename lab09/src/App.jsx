import { useEffect, useMemo, useRef, useState } from 'react';
import TodoFilters from './components/TodoFilters.jsx';
import TodoForm from './components/TodoForm.jsx';
import TodoList from './components/TodoList.jsx';
import TodoSearch from './components/TodoSearch.jsx';
import { searchTodos } from './api/todosApi.js';
import { useDebounce } from './hooks/useDebounce.js';
import './App.css';

const TODOS_STORAGE_KEY = 'todos';
const HISTORY_STORAGE_KEY = 'todo-search-history';
const MAX_HISTORY_ITEMS = 5;

function loadTodos() {
  try {
    const raw = localStorage.getItem(TODOS_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((todo) => (
      todo
      && (typeof todo.id === 'string' || typeof todo.id === 'number')
      && typeof todo.text === 'string'
      && typeof todo.completed === 'boolean'
    ));
  } catch {
    return [];
  }
}

function loadSearchHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];

    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === 'string').slice(0, MAX_HISTORY_ITEMS)
      : [];
  } catch {
    return [];
  }
}

function createTodoId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function App() {
  const [todos, setTodos] = useState(loadTodos);
  const [filter, setFilter] = useState('all');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);

  const [searchError, setSearchError] = useState({
    query: '',
    message: '',
  });

  const [searchHistory, setSearchHistory] = useState(loadSearchHistory);

  const activeControllerRef = useRef(null);

  const trimmedQuery = searchQuery.trim();
  const debouncedQuery = useDebounce(trimmedQuery, 300);

  // Показываем результаты только для актуального поискового запроса.
  const hasCurrentSearchResults = Boolean(debouncedQuery)
    && trimmedQuery === debouncedQuery
    && searchResults?.query === debouncedQuery;

  // Ошибка относится только к текущему запросу.
  const currentSearchError = trimmedQuery === debouncedQuery
    && searchError.query === debouncedQuery
    ? searchError.message
    : '';

  // Состояние загрузки вычисляется автоматически.
  const isSearching = Boolean(trimmedQuery)
    && (
      trimmedQuery !== debouncedQuery
      || (
        searchResults?.query !== debouncedQuery
        && searchError.query !== debouncedQuery
      )
    );

  // Сохраняем задачи в localStorage.
  useEffect(() => {
    try {
      localStorage.setItem(TODOS_STORAGE_KEY, JSON.stringify(todos));
    } catch {
      // Если хранилище недоступно, приложение продолжает работать в памяти.
    }
  }, [todos]);

  // Поиск с debounce и возможностью отмены запроса.
  useEffect(() => {
    if (!debouncedQuery) return undefined;

    const controller = new AbortController();
    activeControllerRef.current = controller;

    searchTodos(debouncedQuery, { signal: controller.signal })
      .then((matched) => {
        if (controller.signal.aborted) return;

        setSearchResults({
          query: debouncedQuery,
          todos: matched,
        });

        // Сохраняем историю поиска.
        setSearchHistory((previous) => {
          const next = [
            debouncedQuery,
            ...previous.filter((item) => item !== debouncedQuery),
          ].slice(0, MAX_HISTORY_ITEMS);

          try {
            localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // История остаётся доступной в текущем сеансе.
          }

          return next;
        });
      })
      .catch((error) => {
        if (error?.name === 'AbortError' || controller.signal.aborted) {
          return;
        }

        setSearchError({
          query: debouncedQuery,
          message: error?.message || 'Не удалось выполнить поиск задач',
        });
      })
      .finally(() => {
        if (activeControllerRef.current === controller) {
          activeControllerRef.current = null;
        }
      });

    return () => {
      controller.abort();

      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
    };
  }, [debouncedQuery]);

  // Обработка изменения поискового поля.
  function handleSearchChange(value) {
    activeControllerRef.current?.abort();
    activeControllerRef.current = null;

    setSearchQuery(value);

    setSearchError({
      query: '',
      message: '',
    });

    if (!value.trim()) {
      setSearchResults(null);
    }
  }

  // Добавление задачи.
  function addTodo(text) {
    setTodos((previous) => [
      ...previous,
      {
        id: createTodoId(),
        text,
        completed: false,
      },
    ]);

    setFilter('all');
  }

  // Переключение выполнения задачи.
  function toggleTodo(id) {
    setTodos((previous) => previous.map((todo) => (
      todo.id === id
        ? { ...todo, completed: !todo.completed }
        : todo
    )));
  }

  // Удаление задачи.
  function deleteTodo(id) {
    setTodos((previous) => previous.filter((todo) => todo.id !== id));
  }

  // Редактирование задачи.
  function updateTodo(id, text) {
    setTodos((previous) => previous.map((todo) => (
      todo.id === id
        ? { ...todo, text }
        : todo
    )));
  }

  // Очистка выполненных задач.
  function clearCompleted() {
    setTodos((previous) => previous.filter((todo) => !todo.completed));
  }

  // Очистка истории поиска.
  function clearSearchHistory() {
    setSearchHistory([]);

    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Игнорируем недоступность localStorage.
    }
  }

  // Связываем результаты API с актуальным состоянием React.
  const visibleBaseTodos = useMemo(() => {
    if (!hasCurrentSearchResults || searchResults === null) {
      return todos;
    }

    const todosById = new Map(
      todos.map((todo) => [todo.id, todo]),
    );

    return searchResults.todos
      .map((item) => todosById.get(item.id))
      .filter(Boolean);
  }, [hasCurrentSearchResults, searchResults, todos]);

  // Фильтрация задач.
  const filteredTodos = useMemo(() => {
    if (filter === 'active') {
      return visibleBaseTodos.filter((todo) => !todo.completed);
    }

    if (filter === 'completed') {
      return visibleBaseTodos.filter((todo) => todo.completed);
    }

    return visibleBaseTodos;
  }, [filter, visibleBaseTodos]);

  // Счётчики задач.
  const counts = useMemo(() => ({
    all: visibleBaseTodos.length,

    active: visibleBaseTodos.filter(
      (todo) => !todo.completed,
    ).length,

    completed: visibleBaseTodos.filter(
      (todo) => todo.completed,
    ).length,
  }), [visibleBaseTodos]);

  const completedCount = todos.filter(
    (todo) => todo.completed,
  ).length;

  return (
    <main className="app-shell">
      <section className="todo-card" aria-labelledby="page-title">

        <header className="app-header">
          <div className="eyebrow">
            ПЛАНИРУЙ · ДЕЛАЙ · ЗАВЕРШАЙ
          </div>

          <h1 id="page-title">Мои задачи</h1>

          <p className="subtitle">
            Небольшие шаги каждый день приводят к большому результату.
          </p>

          <div className="summary-row" aria-live="polite">
            <span className="summary-number">
              {todos.length}
            </span>

            <span>
              {todos.length === 1 ? 'задача в списке' : 'задач в списке'}
            </span>

            <span className="summary-dot" aria-hidden="true">
              ·
            </span>

            <span>{completedCount} выполнено</span>
          </div>
        </header>

        <TodoForm onAdd={addTodo} />

        <TodoSearch
          value={searchQuery}
          onChange={handleSearchChange}
          isSearching={isSearching}
          isSearchActive={hasCurrentSearchResults}
          foundCount={visibleBaseTodos.length}
          totalCount={todos.length}
          history={searchHistory}
          onClearHistory={clearSearchHistory}
        />

        <TodoFilters
          value={filter}
          onChange={setFilter}
          counts={counts}
          onClearCompleted={clearCompleted}
        />

        <TodoList
          todos={filteredTodos}
          totalCount={todos.length}
          searchError={currentSearchError}
          isSearchActive={hasCurrentSearchResults}
          searchQuery={trimmedQuery}
          onToggle={toggleTodo}
          onDelete={deleteTodo}
          onUpdate={updateTodo}
        />

        <footer className="app-footer">
          <span>
            Данные сохраняются автоматически в этом браузере.
          </span>

          <span>React · localStorage</span>
        </footer>

      </section>
    </main>
  );
}