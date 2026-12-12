import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TODO_LENGTH, validateTodoTitle } from '../src/utils/todoValidation.js';

test('пустая строка и строка из пробелов отклоняются', () => {
  assert.match(validateTodoTitle(''), /не может быть пустым/);
  assert.match(validateTodoTitle('   \n  '), /не может быть пустым/);
});

test('допустимый текст принимается без изменения', () => {
  assert.equal(validateTodoTitle('Подготовить отчёт'), '');
  assert.equal(validateTodoTitle('  Подготовить отчёт  '), '');
});

test('лимит в 100 символов включителен и не обрезает исходный текст', () => {
  assert.equal(validateTodoTitle('a'.repeat(MAX_TODO_LENGTH)), '');
  assert.match(validateTodoTitle('a'.repeat(MAX_TODO_LENGTH + 1)), /Максимальная длина/);
  assert.equal('a'.repeat(MAX_TODO_LENGTH + 1).length, MAX_TODO_LENGTH + 1);
});

test('нестроковое значение безопасно трактуется как пустое', () => {
  assert.match(validateTodoTitle(null), /не может быть пустым/);
});
