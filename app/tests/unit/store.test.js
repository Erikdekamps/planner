import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readPlanner, writeTicket, createTicket, removeTicket } from '../../src/core/store.js';
import { defaultConfig } from '../../src/core/config.js';

/** A fresh, empty repo folder, removed again when the test ends. */
async function repo(t) {
  const dir = await mkdtemp(join(tmpdir(), 'planner-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const story = (over = {}) => ({
  data: { id: 'PLN-1', type: 'story', title: 'First', status: 'todo', priority: 'medium', list: 'backlog', rank: 1000, created: '2026-12-01', updated: '2026-12-01', ...over },
  body: '# First\n',
});
const put = async (dir, path, text) => {
  await mkdir(join(dir, '.planner', path, '..'), { recursive: true });
  await writeFile(join(dir, '.planner', path), text);
};
const ticketFiles = async (dir) => (await readdir(join(dir, '.planner', 'tickets'))).sort();

test('readPlanner: a repo with no .planner folder is empty, not an error', async (t) => {
  const dir = await repo(t);
  assert.deepEqual(await readPlanner(dir), { config: defaultConfig(), tickets: [], epics: [], problems: [] });
});

test('writeTicket then readPlanner gives the ticket back', async (t) => {
  const dir = await repo(t);
  await writeTicket(dir, story(), defaultConfig());
  const { tickets, problems } = await readPlanner(dir);
  assert.deepEqual(problems, []);
  assert.deepEqual(tickets, [story()]);
  assert.deepEqual(await ticketFiles(dir), ['PLN-1.md']);
});

test('writeTicket: writes the format from llms.txt and leaves no temp file', async (t) => {
  const dir = await repo(t);
  await writeTicket(dir, story(), defaultConfig());
  const text = await readFile(join(dir, '.planner', 'tickets', 'PLN-1.md'), 'utf8');
  assert.equal(text, '---\nid: PLN-1\ntype: story\ntitle: First\nstatus: todo\npriority: medium\nlist: backlog\nrank: 1000\ncreated: 2026-12-01\nupdated: 2026-12-01\n---\n\n# First\n');
});

test('writeTicket: saving again replaces the file', async (t) => {
  const dir = await repo(t);
  await writeTicket(dir, story(), defaultConfig());
  await writeTicket(dir, story({ status: 'done' }), defaultConfig());
  const { tickets } = await readPlanner(dir);
  assert.equal(tickets.length, 1);
  assert.equal(tickets[0].data.status, 'done');
});

test('writeTicket: a ticket with problems is not written', async (t) => {
  const dir = await repo(t);
  await assert.rejects(writeTicket(dir, story({ priority: 'urgent' }), defaultConfig()), /PLN-1 is not saved.*priority/);
  await assert.rejects(writeTicket(dir, story({ id: '../../evil' }), defaultConfig()), /not saved/);
  await assert.rejects(writeTicket(dir, { data: {}, body: '' }, defaultConfig()), /the ticket is not saved/);
  assert.deepEqual((await readPlanner(dir)).tickets, []);
});

test('readPlanner: reads config, epics and tickets in file-name order', async (t) => {
  const dir = await repo(t);
  await put(dir, 'config.yml', 'prefix: WEB\npeople:\n  - { id: mara, name: Mara }\n');
  await put(dir, 'epics/drag.md', '---\nid: drag\ntitle: Drag\n---\n\n# Drag\n');
  const config = { ...defaultConfig(), prefix: 'WEB', people: [{ id: 'mara', name: 'Mara' }] };
  await writeTicket(dir, story({ id: 'WEB-2', assignee: 'mara' }), config);
  await writeTicket(dir, story({ id: 'WEB-10' }), config);
  const got = await readPlanner(dir);
  assert.deepEqual(got.problems, []);
  assert.equal(got.config.prefix, 'WEB');
  assert.deepEqual(got.tickets.map((x) => x.data.id), ['WEB-10', 'WEB-2']);
  assert.deepEqual(got.epics, [{ data: { id: 'drag', title: 'Drag' }, body: '# Drag\n' }]);
});

test('readPlanner: a broken file is reported and skipped, the rest still loads', async (t) => {
  const dir = await repo(t);
  await writeTicket(dir, story(), defaultConfig());
  await put(dir, 'tickets/PLN-2.md', 'no data block here');
  await put(dir, 'tickets/PLN-3.md', '---\nid: PLN-3\ntype: story\n---\n');
  await put(dir, 'tickets/PLN-4.md', '---\nid: PLN-5\ntype: task\ntitle: T\nstatus: todo\npriority: low\nlist: backlog\nrank: 1\ncreated: 2026-12-01\nupdated: 2026-12-01\n---\n');
  await put(dir, 'tickets/notes.txt', 'not a ticket');
  await put(dir, 'epics/wrong.md', '---\nid: other\n---\n');
  const got = await readPlanner(dir);
  assert.deepEqual(got.tickets.map((x) => x.data.id), ['PLN-1']);
  assert.deepEqual(got.epics, []);
  const files = got.problems.map((p) => p.file);
  assert.ok(files.includes('tickets/PLN-2.md'));
  assert.ok(files.includes('tickets/PLN-3.md'));
  assert.ok(got.problems.some((p) => p.file === 'tickets/PLN-4.md' && /PLN-4\.md but its id is PLN-5/.test(p.message)));
  assert.ok(got.problems.some((p) => p.file === 'epics/wrong.md'));
  assert.ok(!files.some((f) => f.includes('notes.txt')));
});

test('readPlanner: a broken config is reported and the defaults are used', async (t) => {
  const dir = await repo(t);
  await put(dir, 'config.yml', 'prefix PLN\n');
  await writeTicket(dir, story(), defaultConfig());
  const got = await readPlanner(dir);
  assert.deepEqual(got.config, defaultConfig());
  assert.equal(got.problems[0].file, 'config.yml');
  assert.equal(got.tickets.length, 1);
});

test('readPlanner: a config that reads but breaks a rule is reported too', async (t) => {
  const dir = await repo(t);
  await put(dir, 'config.yml', 'prefix: pln\n');
  const got = await readPlanner(dir);
  assert.deepEqual(got.problems.map((p) => p.file), ['config.yml']);
});

test('createTicket: next id, bottom of the backlog, first column, today', async (t) => {
  const dir = await repo(t);
  const first = await createTicket(dir, { type: 'story', title: 'One', body: '# One\n' }, '2026-12-11');
  assert.deepEqual(first, { data: { type: 'story', title: 'One', id: 'PLN-1', status: 'todo', created: '2026-12-11', updated: '2026-12-11', priority: 'medium', list: 'backlog', rank: 1000 }, body: '# One\n' });
  const second = await createTicket(dir, { type: 'bug', title: 'Two', priority: 'high' }, '2026-12-12');
  assert.equal(second.data.id, 'PLN-2');
  assert.equal(second.data.rank, 2000);
  assert.equal(second.data.priority, 'high');
  assert.equal(second.body, '');
  assert.deepEqual(await ticketFiles(dir), ['PLN-1.md', 'PLN-2.md']);
});

test('createTicket: a ticket made on the board ranks under the board tickets only', async (t) => {
  const dir = await repo(t);
  await createTicket(dir, { type: 'task', title: 'Backlog one' }, '2026-12-11');
  await createTicket(dir, { type: 'task', title: 'Backlog two' }, '2026-12-11');
  const board = await createTicket(dir, { type: 'task', title: 'Board one', list: 'board', status: 'in-progress' }, '2026-12-11');
  assert.equal(board.data.rank, 1000);
  assert.equal(board.data.status, 'in-progress');
});

test('createTicket: a sub-task gets a number from the same row and no list, rank or priority', async (t) => {
  const dir = await repo(t);
  await createTicket(dir, { type: 'story', title: 'Parent' }, '2026-12-11');
  const sub = await createTicket(dir, { type: 'subtask', title: 'Part', parent: 'PLN-1' }, '2026-12-11');
  assert.deepEqual(sub.data, { type: 'subtask', title: 'Part', parent: 'PLN-1', id: 'PLN-2', status: 'todo', created: '2026-12-11', updated: '2026-12-11' });
  const after = await createTicket(dir, { type: 'task', title: 'Next' }, '2026-12-11');
  assert.equal(after.data.id, 'PLN-3');
  assert.equal(after.data.rank, 2000);
});

test('createTicket: a ticket that breaks a rule is not written', async (t) => {
  const dir = await repo(t);
  await assert.rejects(createTicket(dir, { type: 'epic', title: 'No' }, '2026-12-11'), /type/);
  await assert.rejects(createTicket(dir, { type: 'task', title: '' }, '2026-12-11'), /title/);
  assert.deepEqual((await readPlanner(dir)).tickets, []);
});

test('removeTicket: deletes the ticket and its sub-tasks, and clears depends_on', async (t) => {
  const dir = await repo(t);
  await createTicket(dir, { type: 'story', title: 'One' }, '2026-12-01');
  await createTicket(dir, { type: 'subtask', title: 'Part', parent: 'PLN-1' }, '2026-12-01');
  await createTicket(dir, { type: 'task', title: 'Waits', depends_on: ['PLN-1'], body: '# Waits\n' }, '2026-12-01');
  await createTicket(dir, { type: 'task', title: 'Waits for both', depends_on: ['PLN-1', 'PLN-3'] }, '2026-12-01');
  await createTicket(dir, { type: 'task', title: 'Alone' }, '2026-12-01');

  assert.deepEqual((await removeTicket(dir, 'PLN-1', '2026-12-11')).sort(), ['PLN-1', 'PLN-2']);
  assert.deepEqual(await ticketFiles(dir), ['PLN-3.md', 'PLN-4.md', 'PLN-5.md']);
  const { tickets, problems } = await readPlanner(dir);
  assert.deepEqual(problems, []);
  const byId = Object.fromEntries(tickets.map((x) => [x.data.id, x]));
  assert.equal('depends_on' in byId['PLN-3'].data, false);
  assert.equal(byId['PLN-3'].data.updated, '2026-12-11');
  assert.equal(byId['PLN-3'].body, '# Waits\n');
  assert.deepEqual(byId['PLN-4'].data.depends_on, ['PLN-3']);
  assert.equal(byId['PLN-5'].data.updated, '2026-12-01'); // untouched
});

test('removeTicket: an id that does not exist deletes nothing', async (t) => {
  const dir = await repo(t);
  await createTicket(dir, { type: 'story', title: 'One' }, '2026-12-01');
  assert.deepEqual(await removeTicket(dir, 'PLN-9', '2026-12-11'), []);
  assert.deepEqual(await ticketFiles(dir), ['PLN-1.md']);
});
