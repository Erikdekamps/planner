import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTicket, serializeTicket, validateTicket, storyBody, TicketFileError } from '../../src/core/ticket-file.js';

const CONFIG = {
  prefix: 'PLN',
  columns: [{ id: 'todo' }, { id: 'in-progress' }, { id: 'in-review' }, { id: 'done' }],
  people: [{ id: 'mara' }, { id: 'jonas' }],
};

const FILE = `---
id: PLN-14
type: story
title: Drag rows between Backlog and Board
status: in-progress
priority: high
points: 5
assignee: mara
reporter: jonas
epic: drag-and-drop
labels: [drag, ui]
list: board
rank: 1000
start: 2026-12-07
due: 2026-12-17
depends_on: []
created: 2026-12-03
updated: 2026-12-10
---

# Drag rows between Backlog and Board

As a planner user
I want to drag a row from the Backlog into the Board
So that I can plan work without opening each ticket

## Acceptance criteria

- [ ] A line shows where the row will land
`;

test('parseTicket: reads the data block and the story', () => {
  const { data, body } = parseTicket(FILE);
  assert.equal(data.id, 'PLN-14');
  assert.equal(data.type, 'story');
  assert.equal(data.title, 'Drag rows between Backlog and Board');
  assert.equal(data.points, 5);
  assert.equal(data.rank, 1000);
  assert.deepEqual(data.labels, ['drag', 'ui']);
  assert.equal('depends_on' in data, false); // an empty list means: not set
  assert.equal(data.start, '2026-12-07');
  assert.ok(body.startsWith('# Drag rows between Backlog and Board\n'));
  assert.ok(body.includes('- [ ] A line shows where the row will land'));
});

test('parseTicket: numbers are numbers, everything else stays text', () => {
  const { data } = parseTicket('---\nid: PLN-2\npoints: 0\nrank: 1500.5\ntitle: 42 ways to plan\nstart: 2026-12-07\n---\n');
  assert.equal(data.points, 0);
  assert.equal(data.rank, 1500.5);
  assert.equal(data.title, '42 ways to plan');
  assert.equal(data.start, '2026-12-07');
});

test('parseTicket: a title may hold a colon, a hash or quotes', () => {
  const { data } = parseTicket('---\ntitle: "Fix: the #1 bug"\nid: PLN-3\n---\n');
  assert.equal(data.title, 'Fix: the #1 bug');
  const plain = parseTicket('---\ntitle: Fix: the bug\n---\n');
  assert.equal(plain.data.title, 'Fix: the bug');
  const quote = parseTicket('---\ntitle: "She said \\"go\\""\n---\n');
  assert.equal(quote.data.title, 'She said "go"');
});

test('parseTicket: lists with one, many or quoted items', () => {
  assert.deepEqual(parseTicket('---\nlabels: [ui]\n---\n').data.labels, ['ui']);
  assert.deepEqual(parseTicket('---\ndepends_on: [PLN-1, PLN-2 ,PLN-3]\n---\n').data.depends_on, ['PLN-1', 'PLN-2', 'PLN-3']);
  assert.deepEqual(parseTicket('---\nlabels: ["a, b", c]\n---\n').data.labels, ['a, b', 'c']);
});

test('parseTicket: Windows line ends and a missing story are fine', () => {
  const { data, body } = parseTicket('---\r\nid: PLN-9\r\ntype: task\r\n---\r\n');
  assert.equal(data.id, 'PLN-9');
  assert.equal(data.type, 'task');
  assert.equal(body, '');
});

test('parseTicket: an empty value means the field is not set', () => {
  const { data } = parseTicket('---\nid: PLN-9\nassignee:\nepic: \nlabels: []\n---\n');
  assert.equal('labels' in data, false);
  assert.equal('assignee' in data, false);
  assert.equal('epic' in data, false);
});

test('parseTicket: says what is wrong with a broken file', () => {
  assert.throws(() => parseTicket('# Just a story'), TicketFileError);
  assert.throws(() => parseTicket('---\nid: PLN-1\n'), /never closed/);
  assert.throws(() => parseTicket('---\nthis line has no colon\n---\n'), /line 2/);
  assert.throws(() => parseTicket('---\nlabels: [a, b\n---\n'), /list/);
});

test('serializeTicket: writes the fields in a fixed order', () => {
  const text = serializeTicket({ data: { updated: '2026-12-10', title: 'A', id: 'PLN-1', type: 'task' }, body: '# A\n' });
  assert.equal(text, '---\nid: PLN-1\ntype: task\ntitle: A\nupdated: 2026-12-10\n---\n\n# A\n');
});

test('serializeTicket: leaves out empty fields, keeps empty depends_on out too', () => {
  const text = serializeTicket({ data: { id: 'PLN-1', assignee: '', epic: undefined, points: 0, labels: [], depends_on: [] }, body: '' });
  assert.equal(text, '---\nid: PLN-1\npoints: 0\n---\n');
});

test('serializeTicket: quotes only what needs it', () => {
  const text = serializeTicket({ data: { id: 'PLN-1', title: 'Fix: the #1 "bug"', labels: ['a, b', 'c'] }, body: '' });
  assert.ok(text.includes('title: "Fix: the #1 \\"bug\\""'));
  assert.ok(text.includes('labels: ["a, b", c]'));
});

test('serializeTicket then parseTicket gives the same ticket back', () => {
  const first = parseTicket(FILE);
  const again = parseTicket(serializeTicket(first));
  assert.deepEqual(again, first);
  assert.equal(serializeTicket(again), serializeTicket(first));
});

test('serializeTicket: fields it does not know are kept, after the known ones', () => {
  const text = serializeTicket({ data: { sprint: 'W50', id: 'PLN-1' }, body: '' });
  assert.equal(text, '---\nid: PLN-1\nsprint: W50\n---\n');
});

test('validateTicket: a good ticket has no problems', () => {
  assert.deepEqual(validateTicket(parseTicket(FILE).data, CONFIG), []);
});

test('validateTicket: names every field that is missing', () => {
  const problems = validateTicket({}, CONFIG);
  for (const field of ['id', 'type', 'title', 'status', 'priority', 'list', 'rank', 'created', 'updated']) {
    assert.ok(problems.some((p) => p.includes(`"${field}"`)), `no problem reported for ${field}`);
  }
});

test('validateTicket: catches values that are not allowed', () => {
  const base = parseTicket(FILE).data;
  const bad = (change) => validateTicket({ ...base, ...change }, CONFIG);
  assert.match(bad({ id: 'ABC-1' })[0], /id/);
  assert.match(bad({ id: 'PLN-x' })[0], /id/);
  assert.match(bad({ type: 'epic' })[0], /type/);
  assert.match(bad({ status: 'doing' })[0], /status/);
  assert.match(bad({ priority: 'urgent' })[0], /priority/);
  assert.match(bad({ points: -1 })[0], /points/);
  assert.match(bad({ points: 2.5 })[0], /points/);
  assert.match(bad({ assignee: 'nobody' })[0], /assignee/);
  assert.match(bad({ reporter: 'nobody' })[0], /reporter/);
  assert.match(bad({ list: 'sprint' })[0], /list/);
  assert.match(bad({ rank: 'first' })[0], /rank/);
  assert.match(bad({ start: 'soon' })[0], /start/);
  assert.match(bad({ due: '2026-12-01' })[0], /due/);
  assert.match(bad({ labels: 'ui' })[0], /labels/);
  assert.match(bad({ depends_on: ['PLN-14'] })[0], /itself/);
  assert.match(bad({ depends_on: ['later'] })[0], /depends_on/);
  assert.match(bad({ created: '3 Dec' })[0], /created/);
});

test('validateTicket: one problem per mistake, not more', () => {
  const base = parseTicket(FILE).data;
  assert.equal(validateTicket({ ...base, priority: 'urgent' }, CONFIG).length, 1);
  assert.equal(validateTicket({ ...base, priority: 'urgent', list: 'x' }, CONFIG).length, 2);
});

test('validateTicket: a sub-task needs a parent and has fewer fields', () => {
  const sub = { id: 'PLN-15', type: 'subtask', title: 'Show the drop line', status: 'done', parent: 'PLN-14', created: '2026-12-03', updated: '2026-12-10' };
  assert.deepEqual(validateTicket(sub, CONFIG), []);
  assert.match(validateTicket({ ...sub, parent: undefined }, CONFIG)[0], /parent/);
  assert.match(validateTicket({ ...sub, parent: 'PLN-15' }, CONFIG)[0], /parent/);
  assert.match(validateTicket({ ...sub, points: 3 }, CONFIG)[0], /points/);
  assert.match(validateTicket({ ...sub, epic: 'drag-and-drop' }, CONFIG)[0], /epic/);
  const story = parseTicket(FILE).data;
  assert.match(validateTicket({ ...story, parent: 'PLN-1' }, CONFIG)[0], /parent/);
});

test('storyBody: writes the heading, the story and the checkboxes', () => {
  const body = storyBody({ title: 'Drag rows', who: 'a planner user', what: 'to drag a row', why: 'I can plan faster', criteria: ['A line shows', 'Order is kept'] });
  assert.equal(body, '# Drag rows\n\nAs a planner user\nI want to drag a row\nSo that I can plan faster\n\n## Acceptance criteria\n\n- [ ] A line shows\n- [ ] Order is kept\n');
});

test('storyBody: no criteria, no heading for them', () => {
  assert.equal(storyBody({ title: 'T', who: 'a user', what: 'x', why: 'y' }), '# T\n\nAs a user\nI want x\nSo that y\n');
});
