/**
 * Ticket ids: a prefix, a dash and a number, like PLN-14.
 * Tickets and sub-tasks share one row of numbers, and a number is never used twice.
 */

/** The number in an id, or null when it is not an id with this prefix. */
export function idNumber(id, prefix) {
  const m = new RegExp(`^${prefix}-(\\d+)$`).exec(String(id));
  return m ? Number(m[1]) : null;
}

/**
 * The id for a new ticket: one more than the highest number seen.
 * @param {string[]} ids every id in use, tickets and sub-tasks
 * @param {string} prefix
 * @param {number} [floor] a number that was used before and must not come back, such as a deleted ticket's
 */
export function nextId(ids, prefix, floor = 0) {
  let highest = floor;
  for (const id of ids) {
    const n = idNumber(id, prefix);
    if (n !== null && n > highest) highest = n;
  }
  return `${prefix}-${highest + 1}`;
}
