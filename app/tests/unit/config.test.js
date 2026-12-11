import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultConfig, parseConfig, validateConfig, serializeConfig } from '../../src/core/config.js';

const FILE = `prefix: PLN
columns:
  - { id: todo,        name: To do,       counts_as: todo }
  - { id: in-progress, name: In progress, counts_as: in-progress }
  - { id: done,        name: Done,        counts_as: done }
people:
  - { id: mara,  name: Mara }
  - { id: jonas, name: Jonas }
settings:
  open_tickets_in: popup       # or sidebar
  comment_order: newest-first  # or oldest-first
`;

test('parseConfig: reads prefix, columns, people and settings', () => {
  const config = parseConfig(FILE);
  assert.equal(config.prefix, 'PLN');
  assert.deepEqual(config.columns, [
    { id: 'todo', name: 'To do', counts_as: 'todo' },
    { id: 'in-progress', name: 'In progress', counts_as: 'in-progress' },
    { id: 'done', name: 'Done', counts_as: 'done' },
  ]);
  assert.deepEqual(config.people, [{ id: 'mara', name: 'Mara' }, { id: 'jonas', name: 'Jonas' }]);
  assert.deepEqual(config.settings, { open_tickets_in: 'popup', comment_order: 'newest-first' });
});

test('parseConfig: what is left out comes from the defaults', () => {
  assert.deepEqual(parseConfig(''), defaultConfig());
  const config = parseConfig('prefix: WEB\nsettings:\n  open_tickets_in: popup\n');
  assert.equal(config.prefix, 'WEB');
  assert.equal(config.columns.length, 4);
  assert.deepEqual(config.settings, { open_tickets_in: 'popup', comment_order: 'oldest-first' });
});

test('parseConfig: comments, blank lines, quotes and Windows line ends', () => {
  const config = parseConfig('# the board\r\nprefix: "PLN"\r\n\r\npeople:\r\n  - { id: lin, name: "Lin T" } # new\r\n');
  assert.equal(config.prefix, 'PLN');
  assert.deepEqual(config.people, [{ id: 'lin', name: 'Lin T' }]);
});

test('parseConfig: says which line is wrong', () => {
  assert.throws(() => parseConfig('prefix PLN\n'), /line 1/);
  assert.throws(() => parseConfig('  - { id: todo }\n'), /line 1/);
  assert.throws(() => parseConfig('columns:\n  - id: todo\n'), /line 2/);
  assert.throws(() => parseConfig('columns:\n  - { id todo }\n'), /line 2/);
  assert.throws(() => parseConfig('columns:\n  open: yes\n'), /line 2/);
  assert.throws(() => parseConfig('settings:\n  - { a: b }\n'), /line 2/);
  assert.throws(() => parseConfig('settings:\n  popup\n'), /line 2/);
});

test('validateConfig: the defaults and the example are fine', () => {
  assert.deepEqual(validateConfig(defaultConfig()), []);
  assert.deepEqual(validateConfig(parseConfig(FILE)), []);
});

test('validateConfig: names what is wrong', () => {
  const bad = (change) => validateConfig({ ...defaultConfig(), ...change });
  assert.match(bad({ prefix: 'pln' })[0], /prefix/);
  assert.match(bad({ prefix: '' })[0], /prefix/);
  assert.match(bad({ columns: [] })[0], /column/);
  assert.match(bad({ columns: [{ id: 'a', name: 'A', counts_as: 'todo' }, { id: 'a', name: 'B', counts_as: 'done' }] })[0], /two columns/);
  assert.match(bad({ columns: [{ id: 'a', counts_as: 'todo' }] })[0], /column needs/);
  assert.match(bad({ columns: [{ id: 'a', name: 'A', counts_as: 'doing' }] })[0], /counts_as/);
  assert.match(bad({ people: [{ id: 'mara' }] })[0], /person needs/);
  assert.match(bad({ people: [{ id: 'm', name: 'M' }, { id: 'm', name: 'N' }] })[0], /two people/);
  assert.equal(bad({ prefix: 'pln', columns: [] }).length, 2);
});

test('serializeConfig then parseConfig gives the same config back', () => {
  const config = parseConfig(FILE);
  assert.deepEqual(parseConfig(serializeConfig(config)), config);
  assert.deepEqual(parseConfig(serializeConfig(defaultConfig())), defaultConfig());
  assert.ok(serializeConfig(config).startsWith('prefix: PLN\ncolumns:\n  - { id: todo, name: To do, counts_as: todo }\n'));
});
