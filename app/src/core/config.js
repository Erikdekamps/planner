/**
 * .planner/config.yml: the ticket prefix, the board columns, the people and the settings.
 * It is a small, fixed part of YAML, read here without a YAML package:
 *
 *   prefix: PLN
 *   columns:
 *     - { id: todo, name: To do, counts_as: todo }
 *   settings:
 *     open_tickets_in: sidebar   # or popup
 */

export const COUNTS_AS = ['todo', 'in-progress', 'done'];

/** What a repo gets when it has no config file yet. */
export function defaultConfig() {
  return {
    prefix: 'PLN',
    columns: [
      { id: 'todo', name: 'To do', counts_as: 'todo' },
      { id: 'in-progress', name: 'In progress', counts_as: 'in-progress' },
      { id: 'in-review', name: 'In review', counts_as: 'in-progress' },
      { id: 'done', name: 'Done', counts_as: 'done' },
    ],
    people: [],
    settings: { open_tickets_in: 'sidebar', comment_order: 'oldest-first' },
  };
}

function stripComment(line) {
  const at = line.search(/(^|\s)#/);
  return at < 0 ? line : line.slice(0, at);
}

function scalar(text) {
  const t = text.trim();
  return t.startsWith('"') && t.endsWith('"') && t.length > 1 ? t.slice(1, -1) : t;
}

/** `{ a: b, c: d }` as an object. */
function inlineMap(text, lineNo) {
  const t = text.trim();
  if (!t.startsWith('{') || !t.endsWith('}')) throw new Error(`line ${lineNo}: a list item looks like { id: todo, name: To do }`);
  /** @type {Record<string, string>} */
  const map = {};
  for (const part of t.slice(1, -1).split(',')) {
    if (part.trim() === '') continue;
    const colon = part.indexOf(':');
    if (colon < 1) throw new Error(`line ${lineNo}: "${part.trim()}" is not "name: value"`);
    map[part.slice(0, colon).trim()] = scalar(part.slice(colon + 1));
  }
  return map;
}

/**
 * Reads config.yml. What the file leaves out comes from defaultConfig().
 * @param {string} text
 */
export function parseConfig(text) {
  const config = defaultConfig();
  let section = null;
  const seen = new Set();
  String(text).replace(/\r\n?/g, '\n').split('\n').forEach((rawLine, i) => {
    const line = stripComment(rawLine);
    if (line.trim() === '') return;
    const indented = /^\s/.test(line);
    const body = line.trim();
    if (!indented) {
      const colon = body.indexOf(':');
      if (colon < 1) throw new Error(`line ${i + 1}: "${body}" is not "name: value"`);
      const key = body.slice(0, colon).trim();
      const value = body.slice(colon + 1).trim();
      if (value === '') {
        section = key;
        if (!seen.has(key)) { config[key] = key === 'settings' ? { ...config.settings } : []; seen.add(key); }
      } else {
        section = null;
        config[key] = scalar(value);
      }
      return;
    }
    if (!section) throw new Error(`line ${i + 1}: an indented line needs a "name:" line above it`);
    if (body.startsWith('-')) {
      if (!Array.isArray(config[section])) throw new Error(`line ${i + 1}: "${section}" is not a list`);
      config[section].push(inlineMap(body.slice(1), i + 1));
    } else {
      const colon = body.indexOf(':');
      if (colon < 1 || Array.isArray(config[section])) throw new Error(`line ${i + 1}: "${body}" does not fit under "${section}"`);
      config[section][body.slice(0, colon).trim()] = scalar(body.slice(colon + 1));
    }
  });
  return config;
}

/**
 * Checks a config. Returns one line per problem.
 * @param {ReturnType<typeof defaultConfig>} config
 */
export function validateConfig(config) {
  const problems = [];
  if (!/^[A-Z][A-Z0-9]*$/.test(String(config.prefix))) problems.push(`"prefix" is ${config.prefix}; use capital letters, like PLN`);
  if (!Array.isArray(config.columns) || !config.columns.length) problems.push('there is no column; a board needs at least one');
  const ids = new Set();
  for (const col of config.columns || []) {
    if (!col.id || !col.name) problems.push('a column needs an "id" and a "name"');
    else if (ids.has(col.id)) problems.push(`two columns have the id ${col.id}`);
    ids.add(col.id);
    if (!COUNTS_AS.includes(col.counts_as)) problems.push(`column ${col.id}: "counts_as" is ${col.counts_as}; use one of: ${COUNTS_AS.join(', ')}`);
  }
  const people = new Set();
  for (const person of config.people || []) {
    if (!person.id || !person.name) problems.push('a person needs an "id" and a "name"');
    else if (people.has(person.id)) problems.push(`two people have the id ${person.id}`);
    people.add(person.id);
  }
  return problems;
}

/** Writes config.yml. */
export function serializeConfig(config) {
  const map = (o) => `  - { ${Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ')} }`;
  return [
    `prefix: ${config.prefix}`,
    'columns:',
    ...config.columns.map(map),
    'people:',
    ...config.people.map(map),
    'settings:',
    ...Object.entries(config.settings).map(([k, v]) => `  ${k}: ${v}`),
    '',
  ].join('\n');
}
