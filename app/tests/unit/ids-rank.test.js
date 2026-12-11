import { test } from 'node:test';
import assert from 'node:assert/strict';
import { idNumber, nextId } from '../../src/core/ids.js';
import { GAP, rankAtEnd, rankAtStart, rankBetween, rankForDrop, spreadRanks } from '../../src/core/rank.js';

test('idNumber: the number of an id with this prefix', () => {
  assert.equal(idNumber('PLN-14', 'PLN'), 14);
  assert.equal(idNumber('PLN-0', 'PLN'), 0);
  assert.equal(idNumber('ABC-14', 'PLN'), null);
  assert.equal(idNumber('PLN-14b', 'PLN'), null);
  assert.equal(idNumber('XPLN-14', 'PLN'), null);
  assert.equal(idNumber(undefined, 'PLN'), null);
});

test('nextId: one more than the highest, whatever the order', () => {
  assert.equal(nextId([], 'PLN'), 'PLN-1');
  assert.equal(nextId(['PLN-1'], 'PLN'), 'PLN-2');
  assert.equal(nextId(['PLN-9', 'PLN-28', 'PLN-14'], 'PLN'), 'PLN-29');
});

test('nextId: compares numbers, not text', () => {
  assert.equal(nextId(['PLN-9', 'PLN-10'], 'PLN'), 'PLN-11');
  assert.equal(nextId(['PLN-100', 'PLN-99'], 'PLN'), 'PLN-101');
});

test('nextId: skips ids of another project and never reuses a deleted number', () => {
  assert.equal(nextId(['ABC-50', 'PLN-3', 'notes'], 'PLN'), 'PLN-4');
  assert.equal(nextId(['PLN-3'], 'PLN', 7), 'PLN-8');
  assert.equal(nextId(['PLN-9'], 'PLN', 7), 'PLN-10');
});

test('rankAtEnd and rankAtStart: leave a full gap', () => {
  assert.equal(rankAtEnd([]), GAP);
  assert.equal(rankAtEnd([1000, 3000, 2000]), 4000);
  assert.equal(rankAtStart([]), GAP);
  assert.equal(rankAtStart([1000, 3000]), 0);
  assert.equal(rankAtStart([0]), -1000);
});

test('rankBetween: the middle of a gap, or a full gap at an end', () => {
  assert.equal(rankBetween(1000, 2000), 1500);
  assert.equal(rankBetween(1000, 1001), 1000.5);
  assert.equal(rankBetween(null, 2000), 1000);
  assert.equal(rankBetween(2000, null), 3000);
  assert.equal(rankBetween(null, null), GAP);
  assert.throws(() => rankBetween(2000, 2000), RangeError);
  assert.throws(() => rankBetween(3000, 2000), RangeError);
});

const LIST = [{ id: 'a', rank: 1000 }, { id: 'b', rank: 2000 }, { id: 'c', rank: 3000 }];
const order = (tickets) => [...tickets].sort((x, y) => x.rank - y.rank).map((t) => t.id).join('');
const drop = (moved, target, after) => order([...LIST.filter((t) => t.id !== moved), { id: moved, rank: rankForDrop(LIST, moved, target, after) }]);

test('rankForDrop: above or below the ticket it is dropped on', () => {
  assert.equal(drop('x', 'a', false), 'xabc');
  assert.equal(drop('x', 'a', true), 'axbc');
  assert.equal(drop('x', 'b', false), 'axbc');
  assert.equal(drop('x', 'c', true), 'abcx');
});

test('rankForDrop: moving inside the same list', () => {
  assert.equal(drop('a', 'c', true), 'bca');
  assert.equal(drop('a', 'c', false), 'bac');
  assert.equal(drop('c', 'a', false), 'cab');
  assert.equal(drop('b', 'a', false), 'bac');
  assert.equal(drop('b', 'c', true), 'acb');
});

test('rankForDrop: no target, or an unknown one, means the end', () => {
  assert.equal(drop('x', null), 'abcx');
  assert.equal(drop('a', 'nope', false), 'bca');
  assert.equal(rankForDrop([], 'x', null), GAP);
});

test('rankForDrop: does not change the list it was given', () => {
  const before = JSON.stringify(LIST);
  rankForDrop(LIST, 'c', 'a', false);
  assert.equal(JSON.stringify(LIST), before);
});

test('spreadRanks: same order, full gaps again', () => {
  assert.deepEqual(spreadRanks([{ id: 'b', rank: 1000.5 }, { id: 'a', rank: 1000 }, { id: 'c', rank: 1000.75 }]),
    [{ id: 'a', rank: 1000 }, { id: 'b', rank: 2000 }, { id: 'c', rank: 3000 }]);
  assert.deepEqual(spreadRanks([]), []);
});
