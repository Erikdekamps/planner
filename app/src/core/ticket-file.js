/**
 * A ticket file: a small data block between two `---` lines, then the story in Markdown.
 * The format is described in llms.txt at the root of the repo. This file reads it, writes it and checks it.
 *
 * The data block is a small, fixed part of YAML: `key: value` lines, where a value is
 * text, a number or a list written as [a, b]. Nothing else is needed, so no YAML package is used.
 */
import { isDate } from './dates.js';

/** The order the fields are written in. A field not named here is written after these. */
export const FIELD_ORDER = [
  'id', 'type', 'title', 'status', 'priority', 'points', 'assignee', 'reporter', 'epic', 'parent',
  'labels', 'list', 'rank', 'start', 'due', 'depends_on', 'created', 'updated',
];
export const TYPES = ['story', 'task', 'bug', 'subtask'];
export const PRIORITIES = ['high', 'medium', 'low'];
export const LISTS = ['board', 'backlog'];

/** A ticket file that cannot be read. The message says what is wrong and where. */
export class TicketFileError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'TicketFileError';
  }
}

const NUMBER = /^-?\d+(\.\d+)?$/;
// Text that would be read back as something else, or cut short, when written without quotes.
const NEEDS_QUOTES = /^$|^[\s"'[\]{}#&*!|>%@`-]|[\s]$|: |:$| #|^-?\d+(\.\d+)?$/;

/** @param {string} raw */
function parseScalar(raw) {
  const text = raw.trim();
  if (text.startsWith('"')) {
    if (text.length < 2 || !text.endsWith('"')) throw new TicketFileError(`a quote is never closed: ${text}`);
    return text.slice(1, -1).replace(/\\(["\\])/g, '$1');
  }
  return NUMBER.test(text) ? Number(text) : text;
}

/** Splits `a, "b, c", d` on the commas that are not inside quotes. */
function splitList(inner) {
  const items = [];
  let item = '';
  let quoted = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '\\' && quoted) { item += ch + inner[++i]; continue; }
    if (ch === '"') quoted = !quoted;
    if (ch === ',' && !quoted) { items.push(item); item = ''; continue; }
    item += ch;
  }
  items.push(item);
  return items.map((s) => s.trim()).filter((s) => s !== '');
}

function parseValue(raw) {
  const text = raw.trim();
  if (text.startsWith('[')) {
    if (!text.endsWith(']')) throw new TicketFileError(`a list is never closed: ${text}`);
    return splitList(text.slice(1, -1)).map((item) => String(parseScalar(item)));
  }
  return parseScalar(text);
}

/**
 * Reads a ticket file.
 * @param {string} text
 * @returns {{ data: Record<string, any>, body: string }}
 */
export function parseTicket(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  if (lines[0].trim() !== '---') throw new TicketFileError('a ticket file starts with a line of three dashes (---)');
  const end = lines.indexOf('---', 1);
  if (end < 0) throw new TicketFileError('the data block is never closed: there is no second --- line');
  /** @type {Record<string, any>} */
  const data = {};
  for (let i = 1; i < end; i++) {
    const line = lines[i];
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon < 1) throw new TicketFileError(`line ${i + 1} is not "field: value": ${line}`);
    const key = line.slice(0, colon).trim();
    const raw = line.slice(colon + 1);
    if (raw.trim() === '') continue;
    try {
      const value = parseValue(raw);
      if (Array.isArray(value) && value.length === 0) continue; // an empty list means: not set
      data[key] = value;
    } catch (err) {
      throw new TicketFileError(`line ${i + 1}: ${/** @type {Error} */ (err).message}`);
    }
  }
  const body = lines.slice(end + 1).join('\n').replace(/^\n+/, '');
  return { data, body };
}

function writeScalar(value) {
  if (typeof value === 'number') return String(value);
  const text = String(value);
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/(["\\])/g, '\\$1')}"` : text;
}

function writeListItem(value) {
  const text = String(value);
  return NEEDS_QUOTES.test(text) || /[,\]]/.test(text) ? `"${text.replace(/(["\\])/g, '\\$1')}"` : text;
}

function isEmpty(value) {
  return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
}

/**
 * Writes a ticket file. Fields come out in a fixed order, so two saves of the same ticket give the same text.
 * @param {{ data: Record<string, any>, body?: string }} ticket
 * @returns {string}
 */
export function serializeTicket({ data, body = '' }) {
  const known = FIELD_ORDER.filter((key) => key in data);
  const other = Object.keys(data).filter((key) => !FIELD_ORDER.includes(key)).sort();
  const lines = ['---'];
  for (const key of [...known, ...other]) {
    const value = data[key];
    if (isEmpty(value)) continue;
    lines.push(Array.isArray(value) ? `${key}: [${value.map(writeListItem).join(', ')}]` : `${key}: ${writeScalar(value)}`);
  }
  lines.push('---');
  const story = body.replace(/^\n+/, '');
  return lines.join('\n') + '\n' + (story ? '\n' + story.replace(/\n*$/, '\n') : '');
}

/**
 * Checks a ticket's data against the rules in llms.txt.
 * @param {Record<string, any>} data
 * @param {{ prefix: string, columns: { id: string }[], people: { id: string }[] }} config
 * @returns {string[]} one line per problem; empty when the ticket is fine
 */
export function validateTicket(data, config) {
  const problems = [];
  const sub = data.type === 'subtask';
  const idShape = new RegExp(`^${config.prefix}-\\d+$`);
  const has = (key) => !isEmpty(data[key]) || data[key] === 0;
  const need = (key) => { if (!has(key)) problems.push(`"${key}" is missing`); return has(key); };
  const oneOf = (key, allowed) => { if (has(key) && !allowed.includes(data[key])) problems.push(`"${key}" is ${data[key]}; use one of: ${allowed.join(', ')}`); };
  const date = (key) => { if (has(key) && !isDate(data[key])) { problems.push(`"${key}" is ${data[key]}; write a date as YYYY-MM-DD`); return false; } return has(key); };

  if (need('id') && !idShape.test(data.id)) problems.push(`"id" is ${data.id}; it looks like ${config.prefix}-14`);
  if (need('type')) oneOf('type', TYPES);
  need('title');
  if (need('status')) oneOf('status', config.columns.map((c) => c.id));
  if (!sub && need('priority')) oneOf('priority', PRIORITIES);
  if (!sub && need('list')) oneOf('list', LISTS);
  if (!sub && need('rank') && typeof data.rank !== 'number') problems.push(`"rank" is ${data.rank}; it is a number`);

  if (has('points') && (sub || !Number.isInteger(data.points) || data.points < 0)) {
    problems.push(sub ? 'a sub-task has no "points"' : `"points" is ${data.points}; it is a whole number, 0 or more`);
  }
  const people = config.people.map((p) => p.id);
  oneOf('assignee', people);
  oneOf('reporter', people);
  if (sub && has('epic')) problems.push('a sub-task has no "epic"; it follows its parent');
  if (has('labels') && !Array.isArray(data.labels)) problems.push('"labels" is a list, written as [a, b]');

  if (sub) {
    if (need('parent') && (!idShape.test(data.parent) || data.parent === data.id)) problems.push(`"parent" is ${data.parent}; it is the id of another ticket`);
  } else if (has('parent')) {
    problems.push('only a sub-task has a "parent"');
  }

  const start = date('start');
  const due = date('due');
  if (start && due && data.due < data.start) problems.push(`"due" (${data.due}) is before "start" (${data.start})`);
  if (has('depends_on')) {
    const list = Array.isArray(data.depends_on) ? data.depends_on : [data.depends_on];
    if (list.includes(data.id)) problems.push('a ticket cannot depend on itself');
    else if (list.some((id) => !idShape.test(id))) problems.push(`"depends_on" is a list of ticket ids, like [${config.prefix}-14]`);
  }
  if (need('created')) date('created');
  if (need('updated')) date('updated');
  return problems;
}

/**
 * The Markdown of a user story.
 * @param {{ title: string, who: string, what: string, why: string, criteria?: string[] }} story
 */
export function storyBody({ title, who, what, why, criteria = [] }) {
  let text = `# ${title}\n\nAs ${who}\nI want ${what}\nSo that ${why}\n`;
  if (criteria.length) text += `\n## Acceptance criteria\n\n${criteria.map((c) => `- [ ] ${c}`).join('\n')}\n`;
  return text;
}
