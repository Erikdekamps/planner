/**
 * Dates and dependencies. A ticket lists the tickets it waits for in `depends_on`.
 * When a ticket moves, every ticket that waits for it moves the same number of days, all the way down the chain.
 *
 * Tickets are given as an object: id -> ticket data. Nothing here changes what it is given;
 * each function returns only the dates that change, as id -> { start, due }.
 */
import { addDays, diffDays } from './dates.js';

/** @typedef {{ start?: string, due?: string, depends_on?: string[], epic?: string }} Dated */
/** @typedef {Record<string, Dated>} Tickets */
/** @typedef {Record<string, { start: string, due: string }>} Changes */

/** The ids of the tickets that wait directly for `id`. */
export function dependentsOf(tickets, id) {
  return Object.keys(tickets).filter((other) => other !== id && (tickets[other].depends_on || []).includes(id));
}

/**
 * Every ticket that comes after one of `ids`, through the whole chain. The starting ids are not included,
 * unless a loop in the files leads back to them.
 * @param {Tickets} tickets
 * @param {string[]} ids
 * @returns {Set<string>}
 */
export function allAfter(tickets, ids) {
  const seen = new Set();
  const todo = [...ids];
  while (todo.length) {
    for (const next of dependentsOf(tickets, todo.pop())) {
      if (!seen.has(next)) { seen.add(next); todo.push(next); }
    }
  }
  return seen;
}

/** True when making `id` wait for `onId` would make a loop. */
export function wouldLoop(tickets, id, onId) {
  return id === onId || allAfter(tickets, [id]).has(onId);
}

/** @returns {Changes} */
function shift(tickets, ids, days) {
  /** @type {Changes} */
  const changes = {};
  if (!days) return changes;
  for (const id of ids) {
    const t = tickets[id];
    if (t && t.start && t.due) changes[id] = { start: addDays(t.start, days), due: addDays(t.due, days) };
  }
  return changes;
}

/**
 * Moves a ticket by a number of days. Everything after it moves along.
 * @param {Tickets} tickets
 * @param {string} id
 * @param {number} days
 * @returns {Changes}
 */
export function moveTicket(tickets, id, days) {
  return shift(tickets, new Set([id, ...allAfter(tickets, [id])]), days);
}

/**
 * Changes a ticket's due date by a number of days. The start stays, and due never comes before start.
 * Everything after the ticket moves by the days the due date really moved.
 * @param {Tickets} tickets
 * @param {string} id
 * @param {number} days
 * @returns {Changes}
 */
export function resizeTicket(tickets, id, days) {
  const t = tickets[id];
  if (!t || !t.start || !t.due) return {};
  const wanted = addDays(t.due, days);
  const due = wanted < t.start ? t.start : wanted;
  const moved = diffDays(t.due, due);
  if (!moved) return {};
  const after = allAfter(tickets, [id]);
  after.delete(id);
  return { ...shift(tickets, after, moved), [id]: { start: t.start, due } };
}

/**
 * Moves an epic: all its tickets, and everything after them.
 * @param {Tickets} tickets
 * @param {string} epic the epic's slug
 * @param {number} days
 * @returns {Changes}
 */
export function moveEpic(tickets, epic, days) {
  const own = Object.keys(tickets).filter((id) => tickets[id].epic === epic);
  return shift(tickets, new Set([...own, ...allAfter(tickets, own)]), days);
}

/**
 * The days a ticket must move so it starts the day after the ticket it waits for is due. 0 when it already does.
 * @param {Dated} ticket
 * @param {Dated} waitsFor
 */
export function daysToClear(ticket, waitsFor) {
  if (!ticket.start || !waitsFor.due || ticket.start > waitsFor.due) return 0;
  return diffDays(ticket.start, waitsFor.due) + 1;
}

/**
 * The dates an epic needs to cover all its dated tickets. It grows, it never shrinks.
 * @param {{ start?: string, due?: string }} epic
 * @param {Dated[]} own the epic's tickets
 * @returns {{ start?: string, due?: string }}
 */
export function epicSpan(epic, own) {
  let { start, due } = epic;
  for (const t of own) {
    if (!t.start || !t.due) continue;
    if (!start || t.start < start) start = t.start;
    if (!due || t.due > due) due = t.due;
  }
  return { start, due };
}
