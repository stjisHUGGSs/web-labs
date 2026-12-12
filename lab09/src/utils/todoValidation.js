export const MAX_TODO_LENGTH = 100;

/**
 * Проверяет исходное значение поля, не обрезая его.
 * Возвращает текст ошибки или пустую строку, если значение допустимо.
 */
export function validateTodoTitle(rawValue) {
  const value = typeof rawValue === 'string' ? rawValue : '';
  const trimmed = value.trim();

  if (!trimmed) {
    return 'Название задачи не может быть пустым';
  }

  if (value.length > MAX_TODO_LENGTH) {
    return `Максимальная длина — ${MAX_TODO_LENGTH} символов (сейчас ${value.length})`;
  }

  return '';
}
