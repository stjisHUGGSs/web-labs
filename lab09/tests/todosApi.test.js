import test from 'node:test';
import assert from 'node:assert/strict';
import { searchTodos } from '../src/api/todosApi.js';

function setStoredTodos(todos) {
  globalThis.localStorage = {
    getItem(key) {
      return key === 'todos' ? JSON.stringify(todos) : null;
    },
  };
}

test('поиск регистронезависимый и возвращает совпавшие задачи', async () => {
  setStoredTodos([
    { id: '1', text: 'Изучить React', completed: false },
    { id: '2', text: 'Купить продукты', completed: true },
    { id: '3', text: 'Повторить REACT hooks', completed: false },
  ]);

  const result = await searchTodos('react');
  assert.deepEqual(result.map((todo) => todo.id), ['1', '3']);
});

test('отменённый запрос завершается AbortError', async () => {
  setStoredTodos([{ id: '1', text: 'Задача', completed: false }]);
  const controller = new AbortController();
  const request = searchTodos('задача', { signal: controller.signal });
  controller.abort();

  await assert.rejects(request, (error) => error.name === 'AbortError');
});

test('повреждённый JSON не ломает поиск', async () => {
  globalThis.localStorage = { getItem: () => '{broken json' };
  assert.deepEqual(await searchTodos('anything'), []);
});
