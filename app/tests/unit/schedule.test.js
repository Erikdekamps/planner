import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependentsOf, allAfter, wouldLoop, moveTicket, resizeTicket, moveEpic, daysToClear, epicSpan } from '../../src/core/schedule.js';

// A -> B -> C is a chain. D also waits for A. E stands alone. F has no dates and waits for C.
const tickets = () => ({
  A: { start: '2026-12-07', due: '2026-12-10', epic: 'one' },
  B: { start: '2026-12-11', due: '2026-12-14', depends_on: ['A'], epic: 'one' },
  C: { start: '2026-12-15', due: '2026-12-16', depends_on: ['B'], epic: 'two' },
  D: { start: '2026-12-12', due: '2026-12-12', depends_on: ['A'] },
  E: { start: '2026-12-01', due: '2026-12-02', epic: 'two' },
  F: { depends_on: ['C'] },
});

test('dependentsOf: only the tickets that wait directly', () => {
  assert.deepEqual(dependentsOf(tickets(), 'A').sort(), ['B', 'D']);
  assert.deepEqual(dependentsOf(tickets(), 'B'), ['C']);
  assert.deepEqual(dependentsOf(tickets(), 'E'), []);
  assert.deepEqual(dependentsOf(tickets(), 'nope'), []);
});

test('allAfter: the whole chain, without the start', () => {
  assert.deepEqual([...allAfter(tickets(), ['A'])].sort(), ['B', 'C', 'D', 'F']);
  assert.deepEqual([...allAfter(tickets(), ['B'])].sort(), ['C', 'F']);
  assert.deepEqual([...allAfter(tickets(), ['E'])], []);
  assert.deepEqual([...allAfter(tickets(), ['B', 'E'])].sort(), ['C', 'F']);
});

test('allAfter: a loop in the files does not hang', () => {
  const loop = { A: { depends_on: ['C'] }, B: { depends_on: ['A'] }, C: { depends_on: ['B'] } };
  assert.deepEqual([...allAfter(loop, ['A'])].sort(), ['A', 'B', 'C']);
});

test('wouldLoop: a ticket cannot wait for itself or for what waits for it', () => {
  assert.equal(wouldLoop(tickets(), 'A', 'A'), true);
  assert.equal(wouldLoop(tickets(), 'A', 'C'), true);
  assert.equal(wouldLoop(tickets(), 'A', 'B'), true);
  assert.equal(wouldLoop(tickets(), 'C', 'A'), false);
  assert.equal(wouldLoop(tickets(), 'E', 'A'), false);
  assert.equal(wouldLoop(tickets(), 'A', 'E'), false);
});

test('moveTicket: the ticket and everything after it move the same days', () => {
  assert.deepEqual(moveTicket(tickets(), 'A', 3), {
    A: { start: '2026-12-10', due: '2026-12-13' },
    B: { start: '2026-12-14', due: '2026-12-17' },
    C: { start: '2026-12-18', due: '2026-12-19' },
    D: { start: '2026-12-15', due: '2026-12-15' },
  });
});

test('moveTicket: back in time, and from the middle of a chain', () => {
  assert.deepEqual(moveTicket(tickets(), 'B', -2), {
    B: { start: '2026-12-09', due: '2026-12-12' },
    C: { start: '2026-12-13', due: '2026-12-14' },
  });
});

test('moveTicket: nothing changes for 0 days, no dates or an unknown ticket', () => {
  assert.deepEqual(moveTicket(tickets(), 'A', 0), {});
  assert.deepEqual(moveTicket(tickets(), 'F', 2), {});
  assert.deepEqual(moveTicket(tickets(), 'nope', 2), {});
});

test('moveTicket: does not change the tickets it was given', () => {
  const given = tickets();
  moveTicket(given, 'A', 3);
  assert.deepEqual(given, tickets());
});

test('resizeTicket: due moves, start stays, the rest follows', () => {
  assert.deepEqual(resizeTicket(tickets(), 'B', 2), {
    B: { start: '2026-12-11', due: '2026-12-16' },
    C: { start: '2026-12-17', due: '2026-12-18' },
  });
});

test('resizeTicket: due never comes before start, and the rest moves only as far as due did', () => {
  assert.deepEqual(resizeTicket(tickets(), 'B', -10), {
    B: { start: '2026-12-11', due: '2026-12-11' },
    C: { start: '2026-12-12', due: '2026-12-13' },
  });
  assert.deepEqual(resizeTicket(tickets(), 'D', -1), {}); // one day long already
});

test('resizeTicket: nothing for 0 days, no dates or an unknown ticket', () => {
  assert.deepEqual(resizeTicket(tickets(), 'A', 0), {});
  assert.deepEqual(resizeTicket(tickets(), 'F', 2), {});
  assert.deepEqual(resizeTicket(tickets(), 'nope', 2), {});
});

test('resizeTicket: in a loop, the ticket itself is still only resized', () => {
  const loop = { A: { start: '2026-12-01', due: '2026-12-02', depends_on: ['B'] }, B: { start: '2026-12-03', due: '2026-12-04', depends_on: ['A'] } };
  assert.deepEqual(resizeTicket(loop, 'A', 1), { A: { start: '2026-12-01', due: '2026-12-03' }, B: { start: '2026-12-04', due: '2026-12-05' } });
});

test('moveEpic: its tickets and what waits for them, each one once', () => {
  assert.deepEqual(moveEpic(tickets(), 'one', 1), {
    A: { start: '2026-12-08', due: '2026-12-11' },
    B: { start: '2026-12-12', due: '2026-12-15' },
    C: { start: '2026-12-16', due: '2026-12-17' },
    D: { start: '2026-12-13', due: '2026-12-13' },
  });
  assert.deepEqual(Object.keys(moveEpic(tickets(), 'two', -1)).sort(), ['C', 'E']);
  assert.deepEqual(moveEpic(tickets(), 'none', 5), {});
});

test('daysToClear: how far to move so it starts the day after', () => {
  assert.equal(daysToClear({ start: '2026-12-10' }, { due: '2026-12-12' }), 3);
  assert.equal(daysToClear({ start: '2026-12-12' }, { due: '2026-12-12' }), 1);
  assert.equal(daysToClear({ start: '2026-12-13' }, { due: '2026-12-12' }), 0);
  assert.equal(daysToClear({}, { due: '2026-12-12' }), 0);
  assert.equal(daysToClear({ start: '2026-12-10' }, {}), 0);
});

test('epicSpan: grows to cover its tickets, never shrinks', () => {
  const own = [{ start: '2026-12-05', due: '2026-12-08' }, { start: '2026-12-10', due: '2026-12-20' }, {}];
  assert.deepEqual(epicSpan({ start: '2026-12-07', due: '2026-12-12' }, own), { start: '2026-12-05', due: '2026-12-20' });
  assert.deepEqual(epicSpan({ start: '2026-12-01', due: '2026-12-31' }, own), { start: '2026-12-01', due: '2026-12-31' });
  assert.deepEqual(epicSpan({}, own), { start: '2026-12-05', due: '2026-12-20' });
  assert.deepEqual(epicSpan({}, []), { start: undefined, due: undefined });
});
