// История поиска: последние 5 запросов хранятся в localStorage браузера
// и переживают перезагрузку страницы.
const STORAGE_KEY = 'movie-search-history';
const MAX_ITEMS = 5;

// Читаем историю. localStorage может быть недоступен или содержать мусор — тогда пусто.
export function loadHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(list)
      ? list.filter((item) => typeof item === 'string').slice(0, MAX_ITEMS)
      : [];
  } catch {
    return [];
  }
}

export function saveHistory(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // например, приватный режим — история просто не сохранится
  }
}

// Новый запрос ставится в начало; такой же старый (без учёта регистра) удаляется.
export function addToHistory(list, query) {
  const lower = query.toLowerCase();
  return [query, ...list.filter((item) => item.toLowerCase() !== lower)].slice(0, MAX_ITEMS);
}
