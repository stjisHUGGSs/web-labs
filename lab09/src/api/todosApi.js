const STORAGE_KEY = 'todos';
const MOCK_DELAY_MS = 250;

function readStoredTodos() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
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
    // Повреждённое или недоступное хранилище не должно ломать поиск.
    return [];
  }
}

function createAbortError() {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Поиск отменён', 'AbortError');
  }

  const error = new Error('Поиск отменён');
  error.name = 'AbortError';
  return error;
}

/**
 * Имитация асинхронного API. Контракт совпадает с fetch:
 * переданный AbortSignal отменяет ожидание и не возвращает устаревший ответ.
 */
export function searchTodos(query, { signal } = {}) {
  const normalized = String(query ?? '').trim().toLowerCase();

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    console.info(`[API] searchTodos("${normalized}")`);

    let settled = false;
    let timerId;

    const cleanup = () => {
      if (timerId !== undefined) clearTimeout(timerId);
      signal?.removeEventListener('abort', handleAbort);
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(createAbortError());
    };

    signal?.addEventListener('abort', handleAbort, { once: true });

    timerId = setTimeout(() => {
      if (settled) return;
      if (signal?.aborted) {
        handleAbort();
        return;
      }

      const todos = readStoredTodos();
      const matched = normalized
        ? todos.filter((todo) => todo.text.toLowerCase().includes(normalized))
        : todos;

      settled = true;
      cleanup();
      resolve(matched);
    }, MOCK_DELAY_MS);
  });
}
