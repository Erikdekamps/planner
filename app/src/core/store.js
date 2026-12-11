/**
 * Reads and writes the .planner folder of a repo: config.yml, epics/ and tickets/.
 * A file that cannot be read never stops the rest: it is reported in `problems` and skipped.
 */
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultConfig, parseConfig, validateConfig } from './config.js';
import { idNumber, nextId } from './ids.js';
import { rankAtEnd } from './rank.js';
import { parseTicket, serializeTicket, validateTicket } from './ticket-file.js';

const FOLDER = '.planner';

async function filesIn(dir) {
  try {
    return (await readdir(dir)).filter((name) => name.endsWith('.md')).sort();
  } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT') return [];
    throw err;
  }
}

/**
 * Everything in a repo's .planner folder. A repo without one gives the default config and no tickets.
 * @param {string} repo the folder of the repo
 */
export async function readPlanner(repo) {
  const root = join(repo, FOLDER);
  /** @type {{ file: string, message: string }[]} */
  const problems = [];
  let config = defaultConfig();
  try {
    config = parseConfig(await readFile(join(root, 'config.yml'), 'utf8'));
    for (const message of validateConfig(config)) problems.push({ file: 'config.yml', message });
  } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'ENOENT') {
      problems.push({ file: 'config.yml', message: /** @type {Error} */ (err).message });
      config = defaultConfig();
    }
  }

  const read = async (folder, check) => {
    const items = [];
    for (const name of await filesIn(join(root, folder))) {
      const file = `${folder}/${name}`;
      try {
        const item = parseTicket(await readFile(join(root, folder, name), 'utf8'));
        const wrong = check(item.data, name.slice(0, -3));
        for (const message of wrong) problems.push({ file, message });
        if (!wrong.length) items.push(item);
      } catch (err) {
        problems.push({ file, message: /** @type {Error} */ (err).message });
      }
    }
    return items;
  };

  const tickets = await read('tickets', (data, name) => {
    const wrong = validateTicket(data, config);
    if (data.id && data.id !== name) wrong.push(`the file is called ${name}.md but its id is ${data.id}`);
    return wrong;
  });
  const epics = await read('epics', (data, name) => (data.id === name ? [] : [`the file is called ${name}.md but its id is ${data.id}`]));
  return { config, tickets, epics, problems };
}

function ticketPath(repo, id, prefix) {
  // The id becomes a file name, so it must be an id and nothing else.
  if (idNumber(id, prefix) === null) throw new Error(`${id} is not a ticket id like ${prefix}-14`);
  return join(repo, FOLDER, 'tickets', `${id}.md`);
}

/**
 * Writes one ticket file. The ticket is checked first; a ticket with problems is not written.
 * @param {string} repo
 * @param {{ data: Record<string, any>, body?: string }} ticket
 * @param {ReturnType<typeof defaultConfig>} config
 */
export async function writeTicket(repo, ticket, config) {
  const problems = validateTicket(ticket.data, config);
  if (problems.length) throw new Error(`${ticket.data.id || 'the ticket'} is not saved: ${problems.join('; ')}`);
  const path = ticketPath(repo, ticket.data.id, config.prefix);
  await mkdir(join(repo, FOLDER, 'tickets'), { recursive: true });
  // Written next to the real file first, then swapped in, so a crash never leaves half a ticket.
  await writeFile(`${path}.tmp`, serializeTicket(ticket), 'utf8');
  await rename(`${path}.tmp`, path);
}

/**
 * Makes a new ticket at the bottom of the backlog and writes it.
 * @param {string} repo
 * @param {{ type: string, title: string, body?: string, [field: string]: any }} fields
 * @param {string} today YYYY-MM-DD
 * @returns {Promise<{ data: Record<string, any>, body: string }>}
 */
export async function createTicket(repo, fields, today) {
  const { config, tickets } = await readPlanner(repo);
  const { body = '', ...given } = fields;
  const sub = given.type === 'subtask';
  /** @type {Record<string, any>} */
  const data = {
    ...given,
    id: nextId(tickets.map((t) => t.data.id), config.prefix),
    status: given.status || config.columns[0].id,
    created: today,
    updated: today,
  };
  if (!sub) {
    data.priority = given.priority || 'medium';
    data.list = given.list || 'backlog';
    data.rank = rankAtEnd(tickets.filter((t) => t.data.list === data.list).map((t) => t.data.rank));
  }
  const ticket = { data, body };
  await writeTicket(repo, ticket, config);
  return ticket;
}

/**
 * Deletes a ticket, its sub-tasks, and its id from every depends_on.
 * @param {string} repo
 * @param {string} id
 * @param {string} today YYYY-MM-DD, for the `updated` of the tickets that waited for it
 * @returns {Promise<string[]>} the ids of the deleted files
 */
export async function removeTicket(repo, id, today) {
  const { config, tickets } = await readPlanner(repo);
  const gone = tickets.filter((t) => t.data.id === id || t.data.parent === id).map((t) => t.data.id);
  for (const t of tickets) {
    if (gone.includes(t.data.id)) continue;
    const waits = t.data.depends_on || [];
    if (!waits.some((other) => gone.includes(other))) continue;
    const data = { ...t.data, depends_on: waits.filter((other) => !gone.includes(other)), updated: today };
    await writeTicket(repo, { data, body: t.body }, config);
  }
  for (const each of gone) await rm(ticketPath(repo, each, config.prefix));
  return gone;
}
