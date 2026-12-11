/**
 * The order of tickets in a list. Each ticket has a `rank`; a lower rank shows higher.
 * Ranks leave gaps, so one ticket can move without touching the others.
 */

export const GAP = 1000;

/** The rank for a ticket added at the bottom of a list with these ranks. */
export function rankAtEnd(ranks) {
  return ranks.length ? Math.max(...ranks) + GAP : GAP;
}

/** The rank for a ticket put at the top. */
export function rankAtStart(ranks) {
  return ranks.length ? Math.min(...ranks) - GAP : GAP;
}

/**
 * The rank for a ticket dropped between two others.
 * @param {number|null} above the rank of the ticket above the gap, or null at the top
 * @param {number|null} below the rank of the ticket below the gap, or null at the bottom
 */
export function rankBetween(above, below) {
  if (above === null && below === null) return GAP;
  if (above === null) return below - GAP;
  if (below === null) return above + GAP;
  if (below <= above) throw new RangeError(`no room between ${above} and ${below}`);
  return (above + below) / 2;
}

/**
 * Where a ticket lands when it is dropped on another one.
 * @param {{ id: string, rank: number }[]} tickets the list it is dropped in, in any order
 * @param {string} movedId the ticket being moved (it may already be in this list)
 * @param {string|null} targetId the ticket it is dropped on, or null for the end of the list
 * @param {boolean} after true to land below the target, false to land above it
 * @returns {number} the new rank for the moved ticket
 */
export function rankForDrop(tickets, movedId, targetId, after = false) {
  const rest = tickets.filter((t) => t.id !== movedId).sort((a, b) => a.rank - b.rank);
  const at = rest.findIndex((t) => t.id === targetId);
  if (at < 0) return rankAtEnd(rest.map((t) => t.rank));
  const upper = after ? rest[at] : rest[at - 1];
  const lower = after ? rest[at + 1] : rest[at];
  return rankBetween(upper ? upper.rank : null, lower ? lower.rank : null);
}

/** Fresh ranks with full gaps, for when a list has no room left between two tickets. */
export function spreadRanks(tickets) {
  return [...tickets].sort((a, b) => a.rank - b.rank).map((t, i) => ({ id: t.id, rank: (i + 1) * GAP }));
}
