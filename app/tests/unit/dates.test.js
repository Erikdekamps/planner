import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDate, addDays, diffDays, today } from '../../src/core/dates.js';

test('isDate: only real dates in YYYY-MM-DD', () => {
  assert.equal(isDate('2026-12-11'), true);
  assert.equal(isDate('2024-02-29'), true);
  assert.equal(isDate('2026-02-29'), false);
  assert.equal(isDate('2026-13-01'), false);
  assert.equal(isDate('11-12-2026'), false);
  assert.equal(isDate('2026-12-11T10:00'), false);
  assert.equal(isDate(''), false);
  assert.equal(isDate(undefined), false);
});

test('addDays: forward, back, over a month and a year', () => {
  assert.equal(addDays('2026-12-11', 0), '2026-12-11');
  assert.equal(addDays('2026-12-11', 3), '2026-12-14');
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('addDays: a summer-time switch does not shift the day', () => {
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
});

test('addDays and diffDays refuse something that is not a date', () => {
  assert.throws(() => addDays('soon', 1), RangeError);
  assert.throws(() => diffDays('2026-12-11', 'later'), RangeError);
});

test('diffDays: counts days between two dates', () => {
  assert.equal(diffDays('2026-12-11', '2026-12-11'), 0);
  assert.equal(diffDays('2026-12-11', '2026-12-14'), 3);
  assert.equal(diffDays('2026-12-14', '2026-12-11'), -3);
  assert.equal(diffDays('2026-03-28', '2026-03-30'), 2);
});

test('today: the local day, with zeros in front', () => {
  assert.equal(today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(today(new Date(2026, 11, 11, 0, 1)), '2026-12-11');
  assert.equal(isDate(today()), true);
});
