import test from 'node:test';
import assert from 'node:assert/strict';
import { createTodo, deleteTodo, filterTodos, toggleTodo } from '../src/utils/todos.js';

const todos = [
  { id: 1, text: 'Сделать отчёт', completed: false },
  { id: 2, text: 'Проверить код', completed: true },
];

test('createTodo trims title and creates active task', () => {
  assert.deepEqual(createTodo(3, '  Новая задача  '), { id: 3, text: 'Новая задача', completed: false });
});

test('toggleTodo changes only selected task without mutating source', () => {
  const result = toggleTodo(todos, 1);
  assert.equal(result[0].completed, true);
  assert.equal(todos[0].completed, false);
  assert.equal(result[1], todos[1]);
});

test('deleteTodo removes selected task', () => {
  assert.deepEqual(deleteTodo(todos, 1), [todos[1]]);
});

test('filterTodos returns all, active and completed subsets', () => {
  assert.equal(filterTodos(todos, 'all').length, 2);
  assert.deepEqual(filterTodos(todos, 'active'), [todos[0]]);
  assert.deepEqual(filterTodos(todos, 'completed'), [todos[1]]);
});
