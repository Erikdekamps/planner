/* The Planner screens. Plain JavaScript, no build step. Started as a copy of mockups/planner.js.
   Data still lives in localStorage; the ticket files of a repo are read (Settings) but not used yet. */
(function () {
  'use strict';
  var KEY = 'planner-mockup-v2';
  var PEOPLE = [
    { id: 'me', name: 'You', av: 'ME' }, { id: 'mara', name: 'Mara', av: 'MK' },
    { id: 'jonas', name: 'Jonas', av: 'JB' }, { id: 'lin', name: 'Lin', av: 'LT' }
  ];
  var EPIC_COUNT = 5; /* epic colours are ep-0 to ep-4 in the style sheet */
  var TYPES = ['Task', 'Story', 'Bug'];
  var PRIOS = ['High', 'Medium', 'Low'];
  var CATS = { todo: 'To do', prog: 'In progress', done: 'Done' };
  var DAY = 86400000;

  /* ---------- data ---------- */
  function ago(days, hours) { return new Date(Date.now() - (days || 0) * DAY - (hours || 0) * 3600000).toISOString(); }
  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function dms(d) { var p = String(d).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function today() { var n = new Date(); return iso(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); }
  function addDays(d, n) { return iso(dms(d) + n * DAY); }
  function diffDays(a, b) { return Math.round((dms(b) - dms(a)) / DAY); }
  function seed() {
    var D = function (n) { return addDays(today(), n); };
    function t(id, type, title, points, priority, status, assignee, epic, where, extra) {
      var o = { id: id, type: type, title: title, desc: '', points: points, priority: priority, status: status, assignee: assignee,
        reporter: 'jonas', epic: epic, labels: [], start: '', due: '', where: where, subs: [], comments: [], links: [],
        history: [{ who: 'jonas', at: ago(8), text: 'created the ticket' }], created: ago(8), updated: ago(1) };
      for (var k in (extra || {})) o[k] = extra[k];
      return o;
    }
    var list = [
      t('PLN-14', 'Story', 'Drag rows between Backlog and Board', 5, 'High', 'prog', 'mara', 'dd', 'board', {
        desc: 'A row can be dragged from the Backlog list up into the Board list, and back. A line shows where the row will land. The same move is in the right-click menu under Move.',
        labels: ['drag', 'ui'], start: D(-4), due: D(6),
        subs: [{ id: 'PLN-15', title: 'Show the drop line', status: 'done', assignee: 'mara' }, { id: 'PLN-16', title: 'Keep row order after a drop', status: 'prog', assignee: 'mara' }],
        links: [{ rel: 'blocks', id: 'PLN-22' }],
        comments: [
          { id: 1, who: 'jonas', at: ago(2), body: 'Should the drop line also show inside the same list, or only between Board and Backlog?' },
          { id: 2, who: 'mara', at: ago(1), body: 'Yes. Same line for sorting and for moving. One rule is easier to learn.', reply: true },
          { id: 3, who: 'lin', at: ago(0, 5), body: 'Tested on the branch. The order is kept after a reload now. One thing left: the line flickers when I drag fast.' },
          { id: 4, who: 'mara', at: ago(0, 1), body: 'Fixed in 7be03d1. Ready for review.' }],
        history: [{ who: 'jonas', at: ago(8), text: 'created the ticket' }, { who: 'jonas', at: ago(6), text: 'set Story point estimate to 5' }, { who: 'mara', at: ago(4), text: 'changed Status from To do to In progress' }],
        commits: [{ sha: 'a41f9c2', msg: 'PLN-14 add drop line between lists' }, { sha: '7be03d1', msg: 'PLN-14 keep row order after drop' }], branch: 'PLN-14-drag-rows' }),
      t('PLN-11', 'Task', 'Store tickets as files in the repo', 8, 'High', 'rev', 'jonas', 'rl', 'board', { start: D(-6), due: D(3), links: [{ rel: 'blocks', id: 'PLN-26' }],
        subs: [{ id: 'PLN-12', title: 'Pick the file format', status: 'done', assignee: 'lin' }, { id: 'PLN-13', title: 'Write tickets on save', status: 'rev', assignee: 'jonas' }, { id: 'PLN-18', title: 'Read tickets when the app opens', status: 'todo', assignee: 'jonas' }] }),
      t('PLN-17', 'Bug', 'Row order resets after page reload', 3, 'Medium', 'todo', 'lin', 'dd', 'board', { start: D(1), due: D(4) }),
      t('PLN-9', 'Task', 'Ticket split view on the right', 5, 'Medium', 'done', 'mara', 'tv', 'board', { start: D(-12), due: D(-5) }),
      t('PLN-21', 'Story', 'Right-click menu with Move to Board', 3, 'High', 'todo', '', 'tv', 'backlog', { start: D(2), due: D(6) }),
      t('PLN-22', 'Task', 'Sort cards up and down inside a column', 5, 'Medium', 'todo', 'jonas', 'dd', 'backlog', { start: D(7), due: D(11), links: [{ rel: 'blocks', id: 'PLN-28' }] }),
      t('PLN-23', 'Story', 'Filter the backlog by assignee', 3, 'Low', 'todo', 'lin', '', 'backlog'),
      t('PLN-25', 'Bug', 'Story points accept negative numbers', 1, 'Low', 'todo', '', '', 'backlog'),
      t('PLN-26', 'Task', 'Link commits to tickets by ID', 8, 'Medium', 'todo', 'mara', 'rl', 'backlog', { start: D(4), due: D(10) }),
      t('PLN-28', 'Story', 'Keyboard shortcuts for moving tickets', 2, 'Low', 'todo', 'jonas', 'dd', 'backlog', { start: D(12), due: D(15) })
    ];
    var s = { next: 29, tickets: {}, board: [], backlog: [], settings: { openIn: 'sidebar', commentOrder: 'oldest', theme: 'system' },
      columns: [{ id: 'todo', name: 'To do', cat: 'todo' }, { id: 'prog', name: 'In progress', cat: 'prog' }, { id: 'rev', name: 'In review', cat: 'prog' }, { id: 'done', name: 'Done', cat: 'done' }],
      epics: [{ id: 'dd', name: 'Drag and drop', color: 0, start: D(-4), due: D(15) }, { id: 'rl', name: 'Repo link', color: 1, start: D(-6), due: D(10) }, { id: 'tv', name: 'Ticket view', color: 2, start: D(-12), due: D(6) }],
      ui: { epicsOpen: true, epic: 'all', lanes: true, folded: {}, gFold: {}, zoom: 'days', open: null, tab: 'c', q: '' } };
    list.forEach(function (x) { s.tickets[x.id] = x; s[x.where].push(x.id); });
    return s;
  }
  var S;
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) { S = JSON.parse(raw); if (S && S.tickets && S.columns) { S.settings = S.settings || { openIn: 'sidebar' }; S.settings.commentOrder = S.settings.commentOrder || 'oldest'; S.settings.theme = S.settings.theme || 'system'; S.ui.gFold = S.ui.gFold || {}; S.ui.zoom = S.ui.zoom || 'days'; return; } } } catch (_e) { /* storage may be blocked */ }
    S = seed();
  }
  var THEMES = [{ id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }, { id: 'system', name: 'Same as the computer' }];
  /* 'system' leaves the choice to the computer: the style sheet then follows prefers-color-scheme. */
  function applyTheme() { var th = S.settings.theme, root = document.documentElement; if (th === 'light' || th === 'dark') root.setAttribute('data-theme', th); else root.removeAttribute('data-theme'); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_e) { /* keep working without storage */ } }

  /* ---------- helpers ---------- */
  var MD = window.PlannerMarkdown; /* markdown.js: Markdown to HTML, and the editor bar */
  var T = { menu: null, overlay: null, drag: null, newEpic: false, inline: null, toast: null, refocus: null };
  function esc(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function person(id) { for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i].id === id) return PEOPLE[i]; return null; }
  function column(id) { for (var i = 0; i < S.columns.length; i++) if (S.columns[i].id === id) return S.columns[i]; return S.columns[0]; }
  function epic(id) { for (var i = 0; i < S.epics.length; i++) if (S.epics[i].id === id) return S.epics[i]; return null; }
  function ticket(id) { return S.tickets[id]; }
  function findSub(sid) { for (var k in S.tickets) { var subs = S.tickets[k].subs; for (var i = 0; i < subs.length; i++) if (subs[i].id === sid) return { t: S.tickets[k], s: subs[i], i: i }; } return null; }
  function rel(iso) {
    var d = (Date.now() - new Date(iso).getTime()) / 1000;
    if (d < 60) return 'just now'; if (d < 3600) return Math.floor(d / 60) + ' min ago';
    if (d < 86400) { var h = Math.floor(d / 3600); return h + (h === 1 ? ' hour ago' : ' hours ago'); }
    var days = Math.floor(d / 86400); if (days < 14) return days + (days === 1 ? ' day ago' : ' days ago');
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function log(t, text) { t.history.push({ who: 'me', at: new Date().toISOString(), text: text }); t.updated = new Date().toISOString(); }
  function icon(type) {
    var m = { Story: ['#2F7D4F', '<path d="M5 4h6v8l-3-2-3 2z"/>'], Task: ['#3B5BDB', '<path d="M4 8l3 3 5-6"/>'], Bug: ['#C2410C', '<circle cx="8" cy="8" r="3"/>'], 'Sub-task': ['#0E7490', '<path d="M5 4v5h6M9 7l2 2-2 2"/>'] }[type];
    return '<svg class="ic" viewBox="0 0 16 16" role="img" aria-label="' + type + '" style="background:' + m[0] + '">' + m[1] + '</svg>';
  }
  function avatar(id, lg) { var p = person(id); if (!p) return ''; return '<span class="av' + (lg ? ' lg' : '') + (id === 'me' ? ' me' : '') + '" title="' + esc(p.name) + '">' + p.av + '</span>'; }
  function prio(p) {
    var m = { High: '<path d="M4 8.5l4-4 4 4M4 12.5l4-4 4 4"/>', Medium: '<path d="M4 6h8M4 10h8"/>', Low: '<path d="M4 3.5l4 4 4-4M4 7.5l4 4 4-4"/>' }[p] || '';
    return '<svg class="pi p-' + String(p).toLowerCase() + '" viewBox="0 0 16 16" role="img" aria-label="Priority: ' + esc(p) + '"><title>Priority: ' + esc(p) + '</title>' + m + '</svg>';
  }
  function statusEdit(t) { var c = column(t.status); return '<button class="chip chip-btn c-' + c.cat + '" data-act="status-menu" data-id="' + t.id + '" aria-haspopup="true" aria-label="Status of ' + t.id + ': ' + esc(c.name) + '. Click to change" title="Change status">' + esc(c.name) + '</button>'; }
  function prioEdit(t) { return '<button class="mini-btn" data-act="prio-menu" data-id="' + t.id + '" aria-haspopup="true" aria-label="Priority of ' + t.id + ': ' + esc(t.priority) + '. Click to change">' + prio(t.priority) + '</button>'; }
  function assigneeEdit(t, withName) {
    var pn = person(t.assignee);
    return '<button class="mini-btn as-btn" data-act="assign-menu" data-id="' + t.id + '" aria-haspopup="true" aria-label="Assignee of ' + t.id + ': ' + (pn ? esc(pn.name) : 'nobody') + '. Click to change" title="' + (pn ? esc(pn.name) : 'Unassigned') + '. Click to change">' +
      (pn ? avatar(t.assignee) : '<span class="av none" aria-hidden="true">+</span>') + (withName ? '<span' + (pn ? '' : ' class="muted"') + '>' + (pn ? esc(pn.name) : 'Unassigned') + '</span>' : '') + '</button>';
  }
  function pointsEdit(t, where) { return '<input class="pts" id="pts-' + where + '-' + t.id + '" data-points="' + t.id + '" type="number" min="0" inputmode="numeric" aria-label="Story points of ' + t.id + '" title="Story points" placeholder="-" value="' + (t.points ? esc(t.points) : '') + '">'; }
  function statusChip2(t) { var c = column(t.status); return '<span class="chip c-' + c.cat + '">' + esc(c.name) + '</span>'; }
  function typeBtn(t) { return '<button class="type-btn" data-act="type-menu" data-id="' + t.id + '" aria-haspopup="true" aria-label="Type: ' + t.type + '. Click to change" title="' + t.type + '. Click to change">' + icon(t.type) + '</button>'; }
  function epicTag(id) { var e = epic(id); if (!e) return ''; return '<span class="tag ep-' + (e.color % EPIC_COUNT) + '">' + esc(e.name) + '</span>'; }
  function options(list, value) { return list.map(function (o) { var v = typeof o === 'string' ? o : o.id, n = typeof o === 'string' ? o : o.name; return '<option value="' + esc(v) + '"' + (v === value ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join(''); }
  function peopleOptions(value) { return '<option value="">Unassigned</option>' + options(PEOPLE, value); }
  function epicOptions(value) { return '<option value="">No epic</option>' + options(S.epics, value); }
  function points(cat) { return S.board.reduce(function (n, id) { var t = ticket(id); return n + (column(t.status).cat === cat ? (Number(t.points) || 0) : 0); }, 0); }
  function pills() { return '<span class="row" title="Story points on the Board">' + ['todo', 'prog', 'done'].map(function (c) { return '<span class="chip pill c-' + c + '" title="Story points ' + CATS[c].toLowerCase() + '" aria-label="' + points(c) + ' story points ' + CATS[c].toLowerCase() + '">' + points(c) + '</span>'; }).join('') + '</span>'; }
  function route() { var h = location.hash.replace('#', ''); if (h.indexOf('ticket-') === 0) return { view: 'ticket', id: h.slice(7) }; if (h === 'board' || h === 'settings' || h === 'timeline') return { view: h }; return { view: 'backlog' }; }
  function toast(msg) { T.toast = msg; render(); clearTimeout(toast.t); toast.t = setTimeout(function () { T.toast = null; render(); }, 1800); }
  function matches(t) {
    var e = S.ui.epic, q = (S.ui.q || '').toLowerCase();
    if (e !== 'all' && (e === 'none' ? t.epic : t.epic !== e)) return false;
    return !q || (t.id + ' ' + t.title).toLowerCase().indexOf(q) >= 0;
  }

  /* ---------- dates and dependencies ---------- */
  function dependents(id) {
    var out = [], t = ticket(id);
    if (t) t.links.forEach(function (l) { if (l.rel === 'blocks' && ticket(l.id)) out.push(l.id); });
    for (var k in S.tickets) if (k !== id && S.tickets[k].links.some(function (l) { return l.rel === 'is blocked by' && l.id === id; }) && out.indexOf(k) < 0) out.push(k);
    return out;
  }
  function dependsOn(id) {
    var out = [], t = ticket(id);
    if (t) t.links.forEach(function (l) { if (l.rel === 'is blocked by' && ticket(l.id)) out.push(l.id); });
    for (var k in S.tickets) if (k !== id && S.tickets[k].links.some(function (l) { return l.rel === 'blocks' && l.id === id; }) && out.indexOf(k) < 0) out.push(k);
    return out;
  }
  function after(ids, seen) { /* everything that comes after these tickets, through the dependency chain */
    seen = seen || {};
    ids.forEach(function (id) { dependents(id).forEach(function (d) { if (!seen[d]) { seen[d] = true; after([d], seen); } }); });
    return seen;
  }
  function shiftTickets(set, days) { Object.keys(set).forEach(function (id) { var t = ticket(id); if (t && t.start && t.due) { t.start = addDays(t.start, days); t.due = addDays(t.due, days); } }); }
  function moveTicketDates(id, days) { var set = after([id]); set[id] = true; shiftTickets(set, days); }
  function resizeTicket(id, days) {
    var t = ticket(id); if (!t || !t.due) return 0;
    var due = addDays(t.due, days); if (due < t.start) due = t.start;
    var d = diffDays(t.due, due); t.due = due;
    var set = after([id]); delete set[id]; shiftTickets(set, d); return d;
  }
  function moveEpicDates(id, days) {
    var e = epic(id); if (!e || !e.start) return;
    e.start = addDays(e.start, days); e.due = addDays(e.due, days);
    var own = Object.keys(S.tickets).filter(function (k) { return S.tickets[k].epic === id; }), set = after(own);
    own.forEach(function (k) { set[k] = true; }); shiftTickets(set, days);
  }
  function fitEpics() { /* an epic always covers its tickets */
    S.epics.forEach(function (e) {
      Object.keys(S.tickets).forEach(function (k) {
        var t = S.tickets[k]; if (t.epic !== e.id || !t.start || !t.due) return;
        if (!e.start || t.start < e.start) e.start = t.start;
        if (!e.due || t.due > e.due) e.due = t.due;
      });
    });
  }

  /* ---------- mutations ---------- */
  function createTicket(d, where, atTop) {
    var id = 'PLN-' + S.next++;
    var now = new Date().toISOString();
    S.tickets[id] = { id: id, type: d.type || 'Task', title: d.title, desc: d.desc || '', points: d.points || 0, priority: d.priority || 'Medium', status: S.columns[0].id,
      assignee: d.assignee || '', reporter: 'me', epic: d.epic || '', labels: [], start: '', due: '', where: where, subs: [], comments: [], links: [],
      history: [{ who: 'me', at: now, text: 'created the ticket' }], created: now, updated: now };
    if (atTop) S[where].unshift(id); else S[where].push(id);
    return id;
  }
  function removeFromLists(id) { ['board', 'backlog'].forEach(function (l) { var i = S[l].indexOf(id); if (i >= 0) S[l].splice(i, 1); }); }
  function moveTicket(id, where, beforeId, after) {
    var t = ticket(id); if (!t) return;
    removeFromLists(id);
    var arr = S[where], i = beforeId ? arr.indexOf(beforeId) : -1;
    if (i < 0) arr.push(id); else arr.splice(i + (after ? 1 : 0), 0, id);
    if (t.where !== where) { log(t, 'moved the ticket to the ' + (where === 'board' ? 'Board' : 'Backlog')); t.where = where; }
  }
  function deleteTicket(id) {
    removeFromLists(id); delete S.tickets[id];
    for (var k in S.tickets) S.tickets[k].links = S.tickets[k].links.filter(function (l) { return l.id !== id; });
    if (S.ui.open === id) S.ui.open = null;
  }
  function setField(t, f, v) {
    var names = { title: 'Summary', desc: 'Description', points: 'Story point estimate', priority: 'Priority', assignee: 'Assignee', reporter: 'Reporter', epic: 'Parent epic', labels: 'Labels', start: 'Start date', due: 'Due date', type: 'Type', status: 'Status' };
    var show = function (x) { if (f === 'assignee' || f === 'reporter') return x ? person(x).name : 'nobody'; if (f === 'epic') return x ? epic(x).name : 'no epic'; if (f === 'status') return column(x).name; return x === '' ? 'empty' : x; };
    if (f === 'points') v = Math.max(0, Math.round(Number(v) || 0));
    if (f === 'labels') v = String(v).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (f === 'title' && !String(v).trim()) return;
    if (JSON.stringify(t[f]) === JSON.stringify(v)) return;
    var from = t[f]; t[f] = v;
    if (f === 'due' && from && v && t.start) { if (v < t.start) t[f] = v = t.start; var set = after([t.id]); delete set[t.id]; shiftTickets(set, diffDays(from, v)); }
    if (f === 'start' && v && t.due && v > t.due) t.due = v;
    if (f === 'start' && v && !t.due) t.due = v;
    if (f === 'due' && v && !t.start) t.start = v;
    if (f === 'desc' || f === 'title' || f === 'labels') log(t, 'changed ' + names[f]); else log(t, 'changed ' + names[f] + ' from ' + show(from) + ' to ' + show(v));
  }

  /* ---------- views ---------- */
  function header(r) {
    function a(hash, label, on) { return '<a href="#' + hash + '"' + (on ? ' class="on" aria-current="page"' : '') + '>' + label + '</a>'; }
    return '<header class="top"><div class="brand"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#3B5BDB"/><path d="M7 8h10M7 12h10M7 16h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>Planner <span class="repo">Erikdekamps/planner</span><span class="repo line">main</span></div>' +
      '<nav class="nav">' + a('backlog', 'Backlog', r.view === 'backlog') + a('board', 'Board view', r.view === 'board') + a('timeline', 'Timeline', r.view === 'timeline') +
      '<button class="btn primary" data-act="open-create" style="margin-left:8px">Create <kbd>C</kbd></button></nav>' +
      (r.view === 'backlog' ? '<label class="sr" for="q">Search tickets</label><input class="in" id="q" type="search" placeholder="Search tickets" value="' + esc(S.ui.q) + '" data-input="q" style="width:220px;height:34px">' : '') +
      '<button class="user-btn" id="user-btn" data-act="user-menu" aria-haspopup="true" aria-label="Your menu: settings and theme" title="Settings and theme">' + avatar('me', true) + '</button></header>';
  }
  function rowHtml(t, list) {
    return '<tr draggable="true" data-row="' + t.id + '" data-list="' + list + '" class="' + (S.ui.open === t.id ? 'sel' : '') + '">' +
      '<td><span class="type"><span class="grip" aria-hidden="true"></span>' + typeBtn(t) + t.type + '</span></td>' +
      '<th scope="row"><span class="id">' + t.id + '</span></th>' +
      '<td>' + esc(t.title) + epicTag(t.epic) + '</td><td>' + pointsEdit(t, 'row') + '</td><td>' + prioEdit(t) + '</td><td>' + statusEdit(t) + '</td><td>' + assigneeEdit(t, true) + '</td></tr>';
  }
  function listPanel(list, title) {
    var ids = S[list], shown = ids.filter(function (id) { return matches(ticket(id)); });
    var sum = ids.reduce(function (n, id) { return n + (Number(ticket(id).points) || 0); }, 0);
    var form = T.inline === list;
    return '<section class="panel" data-drop-list="' + list + '"><div class="panel-head"><h2>' + title + '</h2><span class="chip c-todo">' + ids.length + (ids.length === 1 ? ' ticket' : ' tickets') + '</span>' +
      (shown.length !== ids.length ? '<span class="muted small">' + shown.length + ' shown</span>' : '') + '<span class="spacer"></span>' + (list === 'board' ? pills() : '<span class="muted small">' + sum + ' points</span>') + '</div>' +
      '<div class="scroll-x"><table class="t"><thead><tr><th scope="col" style="width:13%">Type</th><th scope="col" style="width:10%">ID</th><th scope="col" style="width:33%">Description</th><th scope="col" style="width:9%">Points</th><th scope="col" style="width:7%" title="Priority"><abbr title="Priority" style="text-decoration:none">Prio</abbr></th><th scope="col" style="width:14%">Status</th><th scope="col" style="width:14%">Assignee</th></tr></thead>' +
      '<tbody>' + shown.map(function (id) { return rowHtml(ticket(id), list); }).join('') + '</tbody></table></div>' +
      (shown.length ? '' : '<div class="empty" data-empty="' + list + '">' + (ids.length ? 'No tickets match the filter.' : 'Nothing here yet. Drag a ticket in, or create one below.') + '</div>') +
      (form ? '<form class="inline-create" data-form="inline" data-list="' + list + '"><label class="sr" for="it">Ticket type</label><select class="in" id="it" name="type">' + options(TYPES, 'Task') + '</select><label class="sr" for="in-title">What needs to be done?</label><input class="in" id="in-title" name="title" placeholder="What needs to be done?" autocomplete="off"><button class="btn primary" type="submit">Add</button><button class="btn" type="button" data-act="inline-close">Cancel</button><span class="muted small">Enter adds it to the ' + title + '</span></form>'
        : '<div class="add-row"><button class="btn grey" data-act="inline-open" data-list="' + list + '">+ Create ticket</button></div>') + '</section>';
  }
  function epicsPanel() {
    var all = S.board.concat(S.backlog);
    function n(fn) { return all.filter(function (id) { return fn(ticket(id)); }).length; }
    function b(id, inner, count) { return '<button class="epic' + (S.ui.epic === id ? ' on' : '') + '" data-act="pick-epic" data-id="' + id + '" data-epic-drop="' + id + '">' + inner + '<span class="small muted">' + count + '</span></button>'; }
    return '<aside class="epics"><div class="row" style="padding:0 10px 8px"><h2>Epics</h2><button class="btn small" data-act="toggle-epics">Hide <kbd>E</kbd></button></div>' +
      b('all', '<span class="spacer">All tickets</span>', all.length) +
      S.epics.map(function (e) { return b(e.id, '<span class="dot ep-' + (e.color % EPIC_COUNT) + '"></span><span class="spacer">' + esc(e.name) + '</span>', n(function (t) { return t.epic === e.id; })); }).join('') +
      b('none', '<span class="dot none"></span><span class="spacer">No epic</span>', n(function (t) { return !t.epic; })) +
      (T.newEpic ? '<form data-form="epic" class="field" style="padding:6px 10px"><label for="ne">Epic name</label><input class="in" id="ne" name="name" placeholder="Epic name" autocomplete="off"><div class="row"><button class="btn primary small" type="submit">Save</button><button class="btn small" type="button" data-act="epic-cancel">Cancel</button></div></form>'
        : '<button class="epic" data-act="epic-new" style="font-weight:600;color:var(--link)">+ Create epic</button>') +
      '<p class="small muted" style="margin:8px 10px 0;line-height:1.45">Click an epic to show only its tickets. Drag a ticket onto an epic to put it in.</p></aside>';
  }
  function backlogView() {
    return (S.ui.epicsOpen ? epicsPanel() : '') + '<main class="main">' +
      (S.ui.epicsOpen ? '' : '<div><button class="btn small" data-act="toggle-epics">Show epics <kbd>E</kbd></button></div>') +
      listPanel('board', 'Board') + '<div class="divider">Drag rows up and down in a list, or across this line</div>' + listPanel('backlog', 'Backlog') + '</main>';
  }
  function panelViews() { var v = route().view; return v === 'backlog' || v === 'board' || v === 'timeline'; }
  function openTicket(id) { if (!ticket(id)) return; if (!panelViews()) { location.hash = 'ticket-' + id; return; } S.ui.open = id; S.ui.tab = 'c'; commit(); }
  /* the ticket panel: drag its left edge, or use the arrow keys on it, to make it wider or narrower */
  var SIDE_MIN = 320, SIDE_DEF = 420;
  function sideW(w) { return Math.round(Math.max(SIDE_MIN, Math.min(Math.max(SIDE_MIN, window.innerWidth - 480), w || SIDE_DEF))); }
  function setSide(w) {
    S.ui.sideW = sideW(w); var el = document.querySelector('.side'), g = document.getElementById('side-grip');
    if (el) el.style.setProperty('--side-w', S.ui.sideW + 'px'); if (g) g.setAttribute('aria-valuenow', S.ui.sideW);
  }
  function shell(inner) {
    var t = S.ui.open && ticket(S.ui.open), side = t && S.settings.openIn !== 'popup';
    return '<div class="shell">' + inner + (side ? '<div class="side-grip" id="side-grip" role="separator" aria-orientation="vertical" aria-label="Width of the ticket panel" aria-valuemin="' + SIDE_MIN + '" aria-valuemax="' + sideW(9999) + '" aria-valuenow="' + sideW(S.ui.sideW) + '" tabindex="0" title="Drag to resize. Double-click to reset"></div><aside class="side" style="--side-w:' + sideW(S.ui.sideW) + 'px" aria-label="Ticket ' + t.id + '">' + ticketBody(t, false) + '</aside>' : '') + '</div>';
  }
  function ticketPopup() {
    var t = panelViews() && S.settings.openIn === 'popup' && S.ui.open && ticket(S.ui.open);
    return t ? '<div class="overlay" id="t-overlay" data-overlay="ticket"><div class="dialog wide" role="dialog" aria-label="Ticket ' + t.id + '">' + ticketBody(t, 'popup') + '</div></div>' : '';
  }
  function ticketBody(t, mode) {
    var full = mode === true, popup = mode === 'popup';
    var done = t.subs.filter(function (s) { return column(s.status).cat === 'done'; }).length;
    var head = '<div class="row">' + typeBtn(t) + '<span class="id">' + t.id + '</span>' + epicTag(t.epic) + '<span class="spacer"></span>' +
      (full ? '<a class="btn small" href="#backlog">Back to backlog</a>' : '<a class="small" href="#ticket-' + t.id + '">Open full screen</a><button class="icon-btn" data-act="close-side" aria-label="Close ticket"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>') + '</div>';
    var title = '<label class="sr" for="f-title">Summary</label><textarea class="title-in' + (full ? ' big' : '') + '" id="f-title" data-f="title" rows="1">' + esc(t.title) + '</textarea>';
    var statusBtn = '<div class="field"><span class="k" id="l-status">Status</span><div><button class="status-btn c-' + column(t.status).cat + '" data-act="status-menu" data-id="' + t.id + '" aria-haspopup="true" aria-labelledby="l-status">' + esc(column(t.status).name) + ' <span aria-hidden="true">▾</span></button></div></div>';
    var prioBtn = '<div class="field"><span class="k" id="l-prio">Priority</span><div><button class="btn small prio-btn" id="f-priority" data-act="prio-menu" data-id="' + t.id + '" aria-haspopup="true" aria-label="Priority: ' + esc(t.priority) + '. Click to change">' + prio(t.priority) + '<span aria-hidden="true">▾</span></button></div></div>';
    var editing = T.desc && T.desc.id === t.id;
    var desc = '<div class="sect"><div class="row"><h3 class="spacer">' + (editing ? '<label for="f-desc">Description</label>' : 'Description') + '</h3>' + (editing ? '' : '<button class="btn small grey" data-act="desc-edit">Edit</button>') + '</div>' +
      (editing ? '<div class="md-editor">' + MD.toolbar('f-desc') + '<textarea class="md-in" id="f-desc" rows="' + (full ? 8 : 6) + '" placeholder="Add a description">' + esc(T.desc.draft) + '</textarea></div>' +
        '<div class="row"><span class="spacer small muted">Markdown works. Ctrl + Enter to save</span><button class="btn small" data-act="desc-cancel">Cancel</button><button class="btn small primary" data-act="desc-save">Save</button></div>'
      : '<div class="md-view md-body' + (t.desc ? '' : ' empty') + '" data-act="desc-edit">' + (t.desc ? MD.render(t.desc, { tasks: true }) : 'Add a description') + '</div>') + '</div>';
    var subs = '<div class="sect"><div class="row"><h3 class="spacer">Sub-tasks <span class="muted" style="font-weight:500">' + (t.subs.length ? done + ' of ' + t.subs.length + ' done' : 'none yet') + '</span></h3></div>' +
      t.subs.map(function (s) { return '<div class="sub">' + icon('Sub-task') + '<span class="id">' + s.id + '</span><input class="in ghost" aria-label="Sub-task ' + s.id + ' title" id="s-' + s.id + '" data-sub-title="' + s.id + '" value="' + esc(s.title) + '"><button class="chip c-' + column(s.status).cat + '" data-act="sub-status" data-id="' + s.id + '" title="Change status">' + esc(column(s.status).name) + '</button><button class="icon-btn danger" data-act="sub-del" data-id="' + s.id + '" aria-label="Delete sub-task ' + s.id + '" style="width:30px;height:30px">×</button></div>'; }).join('') +
      '<form class="row" data-form="sub"><label class="sr" for="new-sub">New sub-task</label><input class="in" id="new-sub" name="title" placeholder="Add a sub-task and press Enter" autocomplete="off" style="flex:1;min-width:0;height:32px"><button class="btn small" type="submit">Add</button></form></div>';
    var others = Object.keys(S.tickets).filter(function (id) { return id !== t.id && !t.links.some(function (l) { return l.id === id; }); });
    var links = '<div class="sect"><h3>Linked tickets</h3>' + t.links.map(function (l, i) { var o = ticket(l.id); return o ? '<div class="sub"><span class="muted">' + esc(l.rel) + '</span><button class="id link-id" data-act="open" data-id="' + o.id + '">' + o.id + '</button><span class="spacer" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(o.title) + '</span><button class="icon-btn danger" data-act="link-del" data-i="' + i + '" aria-label="Remove link to ' + o.id + '" style="width:30px;height:30px">×</button></div>' : ''; }).join('') +
      (others.length ? '<form class="row" data-form="link"><label class="sr" for="l-rel">Relation</label><select class="in" id="l-rel" name="rel" style="height:32px">' + options(['blocks', 'is blocked by', 'relates to'], 'blocks') + '</select><label class="sr" for="l-id">Ticket</label><select class="in" id="l-id" name="id" style="height:32px;flex:1;min-width:0">' + others.map(function (id) { return '<option value="' + id + '">' + id + ' ' + esc(ticket(id).title) + '</option>'; }).join('') + '</select><button class="btn small" type="submit">Link</button></form>' : '') + '</div>';
    function f(label, id, html) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + html + '</div>'; }
    var shut = !!S.ui.detailsShut;
    var details = '<div class="details"><h3 class="details-h"><button class="details-head" data-act="details-toggle" aria-expanded="' + (!shut) + '"><span aria-hidden="true" class="caret">' + (shut ? '▸' : '▾') + '</span>Details</button>' +
      (shut ? '<span class="row details-sum">' + statusChip2(t) + prio(t.priority) + avatar(t.assignee) + '</span>' : '') + '</h3>' + (shut ? '</div>' : '<div class="grid2">' + statusBtn + prioBtn +
      f('Assignee', 'f-assignee', '<select class="in" id="f-assignee" data-f="assignee">' + peopleOptions(t.assignee) + '</select>') +
      f('Reporter', 'f-reporter', '<select class="in" id="f-reporter" data-f="reporter">' + options(PEOPLE, t.reporter) + '</select>') +
      f('Story point estimate', 'f-points', '<input class="in" id="f-points" data-f="points" type="number" min="0" value="' + esc(t.points) + '">') +
      f('Parent epic', 'f-epic', '<select class="in" id="f-epic" data-f="epic">' + epicOptions(t.epic) + '</select>') +
      f('Labels', 'f-labels', '<input class="in" id="f-labels" data-f="labels" placeholder="comma, separated" value="' + esc(t.labels.join(', ')) + '">') +
      f('Lives in', 'f-where', '<select class="in" id="f-where" data-where="1">' + options([{ id: 'board', name: 'Board' }, { id: 'backlog', name: 'Backlog' }], t.where) + '</select>') +
      f('Start date', 'f-start', '<input class="in" id="f-start" data-f="start" type="date" value="' + esc(t.start) + '">') +
      f('Due date', 'f-due', '<input class="in" id="f-due" data-f="due" type="date" value="' + esc(t.due) + '">') +
      '<div class="field"><span class="k">Branch</span><span class="id branch">' + esc(t.branch || t.id + '-' + t.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28)) + '</span></div></div></div>');
    var commits = (t.commits && t.commits.length) ? '<div class="sect"><h3>Commits</h3>' + t.commits.map(function (c) { return '<div class="row" style="gap:10px"><span class="id" style="color:var(--link)">' + c.sha + '</span><span>' + esc(c.msg) + '</span></div>'; }).join('') + '</div>' : '';
    var tabC = S.ui.tab !== 'h';
    var activity = '<div class="sect" style="gap:20px' + (full ? ';padding-top:28px;border-top:1px solid var(--line)' : '') + '"><div class="tabs"><h3 class="spacer">Activity</h3><button class="tab' + (tabC ? ' on' : '') + '" data-act="tab" data-tab="c">Comments ' + t.comments.length + '</button><button class="tab' + (tabC ? '' : ' on') + '" data-act="tab" data-tab="h">History</button></div>' +
      (tabC ? '<form class="comment" data-form="comment">' + avatar('me', true) + '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px"><label class="sr" for="cm">Write a comment</label><div class="md-editor">' + MD.toolbar('cm') + '<textarea class="md-in" id="cm" name="body" rows="2" placeholder="Write a comment"></textarea></div><div class="row"><span class="spacer small muted">Ctrl + Enter to send</span><button class="btn primary" type="submit">Comment</button></div></div></form>' +
        '<div class="comments">' + (S.settings.commentOrder === 'newest' ? t.comments.slice().reverse() : t.comments).map(function (c) { var p = person(c.who) || { name: 'Someone' }; return '<article class="comment' + (c.reply ? ' reply' : '') + '">' + avatar(c.who, true) + '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"><div class="row" style="align-items:baseline"><strong style="font-size:14px">' + esc(p.name) + '</strong><span class="small muted">' + rel(c.at) + '</span></div><div class="md-body">' + MD.render(c.body) + '</div><div class="row" style="gap:14px">' + (c.who === 'me' ? '<button class="link-btn" data-act="comment-del" data-id="' + c.id + '">Delete</button>' : '<button class="link-btn" data-act="comment-reply" data-name="' + esc(p.name) + '">Reply</button>') + '</div></div></article>'; }).join('') + '</div>'
        : '<div class="hist">' + t.history.slice().reverse().map(function (h) { return '<div><strong>' + esc((person(h.who) || { name: 'Someone' }).name) + '</strong> ' + esc(h.text) + ' <span class="small muted">' + rel(h.at) + '</span></div>'; }).join('') + '</div>') + '</div>';
    var foot = '<div class="row"><p class="small muted spacer">Created ' + rel(t.created) + ' · Updated ' + rel(t.updated) + '</p><button class="btn small" data-act="ticket-del" data-id="' + t.id + '" style="color:var(--danger)">Delete ticket</button></div>';
    if (popup) return head + '<div class="two pop"><div class="col-main" style="gap:20px">' + title + desc + subs + links + commits + activity + '</div><div class="col-side sect" style="gap:16px">' + details + foot + '</div></div>';
    if (!full) return head + title + details + desc + subs + links + commits + activity + foot;
    return '<div class="row small muted"><a href="#backlog">' + (t.where === 'board' ? 'Board' : 'Backlog') + '</a><span>/</span>' + (t.epic ? epicTag(t.epic) + '<span>/</span>' : '') + typeBtn(t) + '<span class="id">' + t.id + '</span><span class="spacer"></span><a class="btn small" href="#backlog">Back to backlog</a></div>' +
      '<div class="two"><div class="col-main"><div class="sect" style="gap:14px">' + title + '</div>' + desc + subs + links + commits + activity + '</div><div class="col-side sect" style="gap:16px">' + details + foot + '</div></div>';
  }
  function cardHtml(t) {
    return '<div class="card" draggable="true" data-card="' + t.id + '" tabindex="0"><span>' + esc(t.title) + '</span>' + (t.epic ? '<span>' + epicTag(t.epic) + '</span>' : '') +
      '<span class="row">' + icon(t.type) + '<span class="id">' + t.id + '</span>' + prioEdit(t) + '<span class="spacer"></span>' + pointsEdit(t, 'card') + assigneeEdit(t) + '</span></div>';
  }
  function subCard(t, s) { return '<div class="card" draggable="true" data-subcard="' + s.id + '" data-parent="' + t.id + '"><span>' + esc(s.title) + '</span><span class="row">' + icon('Sub-task') + '<span class="id">' + s.id + '</span><span class="spacer"></span>' + avatar(s.assignee) + '</span></div>'; }
  function boardView() {
    var tickets = S.board.map(ticket), lanes = S.ui.lanes;
    var head = '<div class="row wrap" style="gap:12px"><h1 style="font-size:20px">Board</h1><span class="muted">' + tickets.length + (tickets.length === 1 ? ' ticket' : ' tickets') + '</span>' +
      '<div class="seg" role="group" aria-label="Board layout"><button class="' + (lanes ? '' : 'on') + '" data-act="layout" data-lanes="0">Columns</button><button class="' + (lanes ? 'on' : '') + '" data-act="layout" data-lanes="1">Swimlanes</button></div><span class="spacer"></span>' + pills() + '</div>';
    if (!tickets.length) return '<main class="main">' + head + '<div class="panel empty" style="border-bottom:1px solid var(--line)">The Board is empty. Go to the <a href="#backlog">Backlog</a> and drag tickets up into the Board.</div></main>';
    if (!lanes) {
      return '<main class="main">' + head + '<div class="cols">' + S.columns.map(function (c) {
        var mine = tickets.filter(function (t) { return t.status === c.id; });
        return '<section class="col" data-col="' + c.id + '"><div class="row"><h2>' + esc(c.name) + '</h2><span class="count">' + mine.length + '</span></div>' + mine.map(cardHtml).join('') + '</section>';
      }).join('') + '</div><p class="small muted">Drag a card up or down to sort it. Drag it sideways to change its status. Click a card to open the ticket.</p></main>';
    }
    function cells(fn, attrs) { return '<div class="cells">' + S.columns.map(function (c) { return '<div class="cell" data-col="' + c.id + '"' + attrs + '>' + fn(c) + '</div>'; }).join('') + '</div>'; }
    function lane(key, headHtml, restHtml, body) {
      var folded = !!S.ui.folded[key];
      return '<section class="panel"><div class="lane-head"><button class="lane-fold" data-act="fold" data-key="' + key + '" aria-expanded="' + (!folded) + '"><span aria-hidden="true" class="muted" style="width:12px">' + (folded ? '▸' : '▾') + '</span>' + headHtml + '</button>' + restHtml + '</div>' + (folded ? '' : body) + '</section>';
    }
    var withSubs = tickets.filter(function (t) { return t.subs.length; }), without = tickets.filter(function (t) { return !t.subs.length; });
    var html = withSubs.map(function (t) {
      var done = t.subs.filter(function (s) { return column(s.status).cat === 'done'; }).length;
      return lane(t.id, icon(t.type) + '<span class="id">' + t.id + '</span><strong style="font-weight:600">' + esc(t.title) + '</strong>', statusEdit(t) + prioEdit(t) + '<span class="spacer"></span><span class="small muted">' + done + ' of ' + t.subs.length + ' sub-tasks done</span>' + pointsEdit(t, 'lane') + assigneeEdit(t),
        cells(function (c) { return t.subs.filter(function (s) { return s.status === c.id; }).map(function (s) { return subCard(t, s); }).join(''); }, ' data-lane="' + t.id + '"'));
    }).join('');
    if (without.length) html += lane('_none', '<strong style="font-weight:600">Tickets without sub-tasks</strong>', '<span class="spacer"></span><span class="small muted">' + without.length + (without.length === 1 ? ' ticket' : ' tickets') + '</span>',
      cells(function (c) { return without.filter(function (t) { return t.status === c.id; }).map(cardHtml).join(''); }, ' data-lane="_none"'));
    return '<main class="main">' + head + '<div class="scroll-x"><div class="lanes"><div class="lane-heads">' + S.columns.map(function (c) { return '<span>' + esc(c.name) + '</span>'; }).join('') + '</div>' + html + '</div></div>' +
      '<p class="small muted">A ticket with sub-tasks gets its own row. Drag a sub-task sideways to change its status. Click a row title to fold it.</p></main>';
  }
  function dayW() { return S.ui.zoom === 'weeks' ? 12 : 28; }
  function timelineView() {
    var W = dayW(), ROW = 40, now = today(), rows = [], all = S.board.concat(S.backlog);
    S.epics.forEach(function (e) {
      var mine = all.filter(function (id) { return ticket(id).epic === e.id; });
      rows.push({ epic: e, count: mine.length });
      if (!S.ui.gFold[e.id]) mine.forEach(function (id) { rows.push({ t: ticket(id) }); });
    });
    var loose = all.filter(function (id) { return !ticket(id).epic; });
    if (loose.length) { rows.push({ none: true, count: loose.length }); if (!S.ui.gFold._none) loose.forEach(function (id) { rows.push({ t: ticket(id) }); }); }
    var min = addDays(now, -7), max = addDays(now, 35);
    all.map(ticket).concat(S.epics).forEach(function (x) { if (x.start && x.start < min) min = x.start; if (x.due && x.due > max) max = x.due; });
    min = addDays(min, -7); max = addDays(max, 14);
    var w0 = new Date(dms(min)).getUTCDay(); min = addDays(min, -((w0 + 6) % 7)); /* start on a Monday */
    var days = diffDays(min, max) + 1, width = days * W, x = function (d) { return diffDays(min, d) * W; };
    T.gantt = { min: min, W: W };
    var months = '', dayRow = '', shade = '', i, d, dt, mStart = 0, fmtM = function (ms) { return new Date(ms).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }); };
    for (i = 0; i < days; i++) {
      d = dms(min) + i * DAY; dt = new Date(d);
      var dow = dt.getUTCDay(), dom = dt.getUTCDate();
      if (dow === 0 || dow === 6) shade += '<div class="g-we" style="left:' + i * W + 'px;width:' + W + 'px"></div>';
      if (dow === 1) shade += '<div class="g-wk" style="left:' + i * W + 'px"></div>';
      if (S.ui.zoom === 'days') dayRow += '<span class="g-day' + (iso(d) === now ? ' now' : '') + '" style="left:' + i * W + 'px;width:' + W + 'px">' + dom + '</span>';
      else if (dow === 1) dayRow += '<span class="g-day" style="left:' + i * W + 'px;width:' + 7 * W + 'px">' + dom + '</span>';
      if (dom === 1 || i === days - 1) { var end = (i === days - 1 && dom !== 1) ? i + 1 : i; if (end > mStart) months += '<span class="g-month" style="left:' + mStart * W + 'px;width:' + (end - mStart) * W + 'px"><span>' + fmtM(dms(min) + mStart * DAY) + '</span></span>'; mStart = i; }
    }
    var left = '', bars = '', pos = {};
    rows.forEach(function (r, n) {
      var top = n * ROW;
      if (r.epic || r.none) {
        var key = r.epic ? r.epic.id : '_none', folded = !!S.ui.gFold[key], c = r.epic ? 'ep-' + (r.epic.color % EPIC_COUNT) : null;
        left += '<button class="g-row g-epic" data-act="g-fold" data-key="' + key + '" aria-expanded="' + (!folded) + '"><span aria-hidden="true" class="muted" style="width:12px">' + (folded ? '▸' : '▾') + '</span>' + (c ? '<span class="dot ' + c + '"></span>' : '<span class="dot none"></span>') + '<strong class="g-name">' + (r.epic ? esc(r.epic.name) : 'No epic') + '</strong><span class="small muted">' + r.count + '</span></button>';
        if (r.epic && r.epic.start && r.epic.due) bars += '<div class="g-bar g-ebar ' + c + '" data-g="e" data-id="' + r.epic.id + '" title="' + esc(r.epic.name) + ': ' + r.epic.start + ' to ' + r.epic.due + '" style="top:' + (top + 12) + 'px;left:' + x(r.epic.start) + 'px;width:' + (diffDays(r.epic.start, r.epic.due) + 1) * W + 'px"><span class="g-label">' + esc(r.epic.name) + '</span><span class="g-handle" data-g-resize="1"></span></div>';
        else if (r.epic) bars += '<button class="btn small g-add" data-act="g-add-epic" data-id="' + r.epic.id + '" style="top:' + (top + 5) + 'px;left:' + (x(now) + 6) + 'px">+ Add dates</button>';
      } else {
        var t = r.t, cat = column(t.status).cat;
        left += '<div class="g-row g-ticket" data-gt="' + t.id + '" data-card="' + t.id + '" tabindex="0">' + icon(t.type) + '<span class="id">' + t.id + '</span><span class="g-name">' + esc(t.title) + '</span>' + prioEdit(t) + statusEdit(t) + assigneeEdit(t) + '</div>';
        if (t.start && t.due) {
          var bx = x(t.start), bw = (diffDays(t.start, t.due) + 1) * W; pos[t.id] = { x1: bx, x2: bx + bw, y: top + ROW / 2 };
          bars += '<div class="g-bar g-tbar g-' + cat + '" data-g="t" data-gt="' + t.id + '" data-card="' + t.id + '" data-id="' + t.id + '" title="' + t.id + ' ' + esc(t.title) + ': ' + t.start + ' to ' + t.due + '" style="top:' + (top + 8) + 'px;left:' + bx + 'px;width:' + bw + 'px"><span class="g-label">' + t.id + (bw >= 150 ? ' <span class="g-title">' + esc(t.title) + '</span>' : '') + '</span><span class="g-handle" data-g-resize="1"></span></div>' +
            (bw < 150 ? '<span class="g-out" data-out="' + t.id + '" style="top:' + (top + 8) + 'px;left:' + (bx + bw + 14) + 'px">' + esc(t.title) + '</span>' : '');
        } else bars += '<button class="btn small g-add" data-act="g-add" data-id="' + t.id + '" style="top:' + (top + 5) + 'px;left:' + (x(now) + 6) + 'px">+ Add dates</button>';
      }
    });
    var arrows = '';
    Object.keys(pos).forEach(function (id) { dependents(id).forEach(function (dep) {
      var a = pos[id], b = pos[dep]; if (!a || !b) return;
      var late = b.x1 < a.x2, mid = a.y + (b.y > a.y ? 1 : -1) * ROW / 2;
      var path = b.x1 >= a.x2 + 16 ? 'M' + a.x2 + ' ' + a.y + 'h8V' + b.y + 'H' + (b.x1 - 2) : 'M' + a.x2 + ' ' + a.y + 'h8V' + mid + 'H' + (b.x1 - 10) + 'V' + b.y + 'h8';
      arrows += '<path d="' + path + '" class="' + (late ? 'late' : '') + '" marker-end="url(#' + (late ? 'ah-late' : 'ah') + ')"/>';
    }); });
    var H = rows.length * ROW;
    return '<main class="main"><div class="row wrap" style="gap:12px"><h1 style="font-size:20px">Timeline</h1><span class="muted">' + all.length + ' tickets</span>' +
      '<div class="seg" role="group" aria-label="Zoom"><button class="' + (S.ui.zoom === 'days' ? 'on' : '') + '" data-act="g-zoom" data-zoom="days">Days</button><button class="' + (S.ui.zoom === 'weeks' ? 'on' : '') + '" data-act="g-zoom" data-zoom="weeks">Weeks</button></div>' +
      '<button class="btn small" data-act="g-today">Today</button><span class="spacer"></span><span class="row small muted"><span class="g-key g-todo"></span>To do<span class="g-key g-prog"></span>In progress<span class="g-key g-done"></span>Done</span></div>' +
      '<section class="panel gantt"><div class="g-left"><div class="g-head g-corner"><span class="spacer">Epics and tickets</span>' + (function () {
        var any = S.epics.map(function (e) { return e.id; }).concat(['_none']).some(function (k) { return S.ui.gFold[k]; }), label = any ? 'Expand all' : 'Collapse all';
        return '<button class="icon-btn" data-act="g-all" aria-label="' + label + '" title="' + label + '" style="width:30px;height:30px;margin:0 -6px -5px 0"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + (any ? 'M4 6l4-4 4 4M4 10l4 4 4-4' : 'M4 2l4 4 4-4M4 14l4-4 4 4') + '"/></svg></button>'; })() + '</div>' + left + '</div>' +
      '<div class="g-right" id="g-scroll"><div class="g-head" style="width:' + width + 'px">' + months + dayRow + '</div>' +
      '<div class="g-body" style="width:' + width + 'px;height:' + H + 'px">' + shade + '<div class="g-now" style="left:' + (x(now) + W / 2) + 'px"></div>' +
      rows.map(function (r, n) { return '<div class="g-line' + (r.t ? '' : ' head') + '" style="top:' + n * ROW + 'px"></div>'; }).join('') +
      '<svg class="g-arrows" width="' + width + '" height="' + H + '" aria-hidden="true"><defs><marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8z"/></marker><marker id="ah-late" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>' + arrows + '</svg>' + bars + '</div></div></section>' +
      '<p class="small muted" style="line-height:1.5">Drag a bar to move it. Drag its right edge to make it longer or shorter. Everything that depends on it moves along. Drag an epic to move all its tickets. Right-click a ticket and pick Depends on to link two tickets. A red arrow means a ticket starts before the one it waits for is done.</p></main>';
  }
  function repoSection() { /* only inside the desktop app, where window.planner exists */
    if (!window.planner) return '';
    var r = T.repo, text = 'No folder chosen yet.';
    if (r) text = esc(r.repo) + ': ' + r.tickets.length + (r.tickets.length === 1 ? ' ticket file' : ' ticket files') + ', ' + r.epics.length + (r.epics.length === 1 ? ' epic' : ' epics') + (r.problems.length ? ', ' + r.problems.length + (r.problems.length === 1 ? ' file with a problem' : ' files with a problem') : '');
    return '<h2 style="font-size:15px;margin-top:12px">Repository</h2><section class="panel" style="padding:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px"><div class="spacer"><strong>Ticket files</strong><p class="small muted" id="repo-info">' + text + '</p><p class="small muted">The screens do not use these files yet. They still keep their data on this computer.</p>' +
      (r && r.problems.length ? '<ul class="small" id="repo-problems" style="margin:8px 0 0;padding-left:18px;color:var(--danger)">' + r.problems.map(function (pr) { return '<li>' + esc(pr.file) + ': ' + esc(pr.message) + '</li>'; }).join('') + '</ul>' : '') +
      '</div><button class="btn" data-act="repo-pick">Choose folder</button></section>';
  }
  function loadRepo() { return window.planner.readRepo().then(function (r) { T.repo = r; render(); }); }
  function settingsView() {
    return  '<main class="main narrow"><h1 style="font-size:20px">Settings</h1><h2 style="font-size:15px">Board columns</h2><p class="muted" style="font-size:14px;line-height:1.5;max-width:60ch">Columns show left to right in this order. Drag a row or use the arrows to reorder. Counts as decides where a column\'s story points go.</p>' +
      '<section class="panel"><div class="set-head"><span class="spacer">Column name</span><span style="width:266px">Counts as</span></div>' +
      S.columns.map(function (c, i) {
        return '<div class="set-row" draggable="true" data-colrow="' + c.id + '"><span class="grip" aria-hidden="true"></span><input class="in" id="cn-' + c.id + '" aria-label="Column name" data-col-name="' + c.id + '" value="' + esc(c.name) + '" style="flex:1 1 200px"><select class="in" id="cc-' + c.id + '" aria-label="Counts as" data-col-cat="' + c.id + '" style="width:130px">' + options([{ id: 'todo', name: 'To do' }, { id: 'prog', name: 'In progress' }, { id: 'done', name: 'Done' }], c.cat) + '</select>' +
          '<button class="icon-btn" data-act="col-move" data-id="' + c.id + '" data-d="-1" aria-label="Move column up"' + (i === 0 ? ' disabled style="opacity:.3"' : '') + '>↑</button><button class="icon-btn" data-act="col-move" data-id="' + c.id + '" data-d="1" aria-label="Move column down"' + (i === S.columns.length - 1 ? ' disabled style="opacity:.3"' : '') + '>↓</button>' +
          '<button class="icon-btn danger" data-act="col-del" data-id="' + c.id + '" aria-label="Delete column ' + esc(c.name) + '"' + (S.columns.length === 1 ? ' disabled style="opacity:.3"' : '') + '><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5"/></svg></button></div>';
      }).join('') + '<div class="add-row"><button class="btn quiet" data-act="col-add">+ Add column</button></div></section>' +
      '<p class="small muted">Changes save right away. Deleting a column moves its tickets to the first column.</p>' +
      repoSection() + '<h2 style="font-size:15px;margin-top:12px">Tickets</h2><section class="panel" style="padding:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px"><div class="spacer"><strong>Open tickets in</strong><p class="small muted">Used on the Backlog, the Board view and the Timeline.</p></div>' +
      '<div class="seg" role="group" aria-label="Open tickets in"><button class="' + (S.settings.openIn !== 'popup' ? 'on' : '') + '" data-act="open-mode" data-mode="sidebar" aria-pressed="' + (S.settings.openIn !== 'popup') + '">Sidebar</button><button class="' + (S.settings.openIn === 'popup' ? 'on' : '') + '" data-act="open-mode" data-mode="popup" aria-pressed="' + (S.settings.openIn === 'popup') + '">Popup</button></div></section>' +
      '<h2 style="font-size:15px;margin-top:12px">Look</h2><section class="panel" style="padding:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px"><div class="spacer"><strong>Theme</strong><p class="small muted">Light, dark, or the same as the computer.</p></div>' +
      '<div class="seg" role="group" aria-label="Theme">' + THEMES.map(function (th) { return '<button class="' + (S.settings.theme === th.id ? 'on' : '') + '" data-act="set" data-key="theme" data-val="' + th.id + '" aria-pressed="' + (S.settings.theme === th.id) + '">' + th.name + '</button>'; }).join('') + '</div></section>' +
      '<section class="panel" style="padding:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px"><div class="spacer"><strong>Comment order</strong><p class="small muted">Which comment shows at the top of a ticket.</p></div>' +
      '<div class="seg" role="group" aria-label="Comment order"><button class="' + (S.settings.commentOrder !== 'newest' ? 'on' : '') + '" data-act="set" data-key="commentOrder" data-val="oldest" aria-pressed="' + (S.settings.commentOrder !== 'newest') + '">Oldest first</button><button class="' + (S.settings.commentOrder === 'newest' ? 'on' : '') + '" data-act="set" data-key="commentOrder" data-val="newest" aria-pressed="' + (S.settings.commentOrder === 'newest') + '">Newest first</button></div></section>' +
      '<section class="panel" style="padding:16px;display:flex;align-items:center;gap:12px"><div class="spacer"><strong>Demo data</strong><p class="small muted">Put all tickets, epics and columns back to how the mockup started.</p></div><button class="btn" data-act="reset" style="color:var(--danger)">Reset demo data</button></section></main>';
  }
  function ticketView(id) {
    var t = ticket(id);
    if (!t) return '<main class="main narrow"><h1 style="font-size:20px">Ticket not found</h1><p>There is no ticket ' + esc(id) + '. <a href="#backlog">Go to the backlog</a>.</p></main>';
    return '<main class="main detail">' + ticketBody(t, true) + '</main>';
  }
  function createDialog() {
    function f(label, id, html, basis) { return '<div class="field"' + (basis ? ' style="flex:1 1 ' + basis + '"' : '') + '><label for="' + id + '">' + label + '</label>' + html + '</div>'; }
    return '<div class="overlay" data-overlay="1"><form class="dialog" role="dialog" aria-labelledby="ct" data-form="create"><div class="row"><h1 id="ct">Create ticket</h1><span class="id">PLN-' + S.next + '</span><span class="spacer"></span><span class="small muted">Esc to close</span></div>' +
      '<div class="fields">' + f('Type', 'c-type', '<select class="in" id="c-type" name="type">' + options(TYPES, 'Task') + '</select>', '140px') + f('Description', 'c-title', '<input class="in" id="c-title" name="title" placeholder="What needs to be done?" autocomplete="off" required>', '340px') + '</div>' +
      f('Details', 'c-desc', '<div class="md-editor">' + MD.toolbar('c-desc') + '<textarea class="md-in" id="c-desc" name="desc" rows="4" placeholder="More detail, if needed"></textarea></div>') +
      '<div class="fields">' + f('Story points', 'c-points', '<input class="in" id="c-points" name="points" type="number" min="0" placeholder="0">') + f('Priority', 'c-prio', '<select class="in" id="c-prio" name="priority">' + options(PRIOS, 'Medium') + '</select>') +
      f('Epic', 'c-epic', '<select class="in" id="c-epic" name="epic">' + epicOptions('') + '</select>') + f('Assignee', 'c-as', '<select class="in" id="c-as" name="assignee">' + peopleOptions('') + '</select>') + '</div>' +
      '<p class="small muted">New tickets land at the bottom of the Backlog.</p><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-act="close-overlay">Cancel</button><button class="btn primary" type="submit">Create ticket</button></div></form></div>';
  }
  function menuHtml() {
    var m = T.menu; if (!m) return '';
    return '<div class="menu" role="menu" style="left:' + m.x + 'px;top:' + m.y + 'px">' + m.items.map(function (it, i) {
      if (it === '-') return '<div class="sep"></div>';
      return '<button role="menuitem" class="' + (it.danger ? 'danger ' : '') + (it.on ? 'on' : '') + '" data-menu="' + i + '">' + (it.html || esc(it.label)) + (it.sub ? '<span aria-hidden="true">›</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  /* ---------- render ---------- */
  var app = document.getElementById('app'), floatEl = document.getElementById('float');
  function render() {
    if (T.desc && (!current() || current().id !== T.desc.id)) finishDesc(true, true); // another ticket opened: keep what was typed
    var r = route(), a = document.activeElement, keep = null, side = document.querySelector('.side'), sideTop = side ? side.scrollTop : 0, y = window.scrollY, gs = document.getElementById('g-scroll'), gLeft = gs ? gs.scrollLeft : 0, po = document.getElementById('t-overlay'), poTop = po ? po.scrollTop : 0;
    var drafts = {}; ['cm', 'c-desc', 'new-sub', 'in-title', 'ne'].forEach(function (id) { var n = document.getElementById(id); if (n) drafts[id] = n.value; });
    if (a && a.id && (app.contains(a) || floatEl.contains(a))) { keep = { id: a.id }; try { keep.s = a.selectionStart; keep.e = a.selectionEnd; } catch (_x) { /* no caret */ } }
    app.innerHTML = header(r) + (r.view === 'board' ? shell(boardView()) : r.view === 'timeline' ? shell(timelineView()) : r.view === 'settings' ? settingsView() : r.view === 'ticket' ? ticketView(r.id) : shell(backlogView()));
    floatEl.innerHTML = ticketPopup() + (T.overlay === 'create' ? createDialog() : '') + menuHtml() + (T.toast ? '<div class="toast" role="status">' + esc(T.toast) + '</div>' : '');
    document.title = (r.view === 'ticket' && ticket(r.id) ? r.id + ' ' + ticket(r.id).title : { board: 'Board', timeline: 'Timeline', settings: 'Settings', backlog: 'Backlog' }[r.view] || 'Backlog') + ' · Planner';
    var ns = document.querySelector('.side'); if (ns) ns.scrollTop = sideTop;
    var np = document.getElementById('t-overlay'); if (np) np.scrollTop = poTop;
    var ng = document.getElementById('g-scroll');
    if (ng) { if (T.ganttInit && gs) ng.scrollLeft = gLeft; else { ng.scrollLeft = Math.max(0, (diffDays(T.gantt.min, today()) - 6) * T.gantt.W); T.ganttInit = true; } } else T.ganttInit = false;
    window.scrollTo(0, y);
    Object.keys(drafts).forEach(function (id) { var n = document.getElementById(id); if (n && drafts[id] && !n.value) n.value = drafts[id]; });
    var target = T.refocus || (keep && keep.id); T.refocus = null;
    var el = target && document.getElementById(target);
    if (el) {
      el.focus({ preventScroll: true });
      try { if (keep && keep.id === target && keep.s !== null && keep.s !== undefined) el.setSelectionRange(keep.s, keep.e); } catch (_e) { /* not a text field */ }
    }
    var menu = floatEl.querySelector('.menu');
    if (menu) { var b = menu.getBoundingClientRect(); if (b.right > innerWidth - 8) menu.style.left = Math.max(8, innerWidth - b.width - 8) + 'px'; if (b.bottom > innerHeight - 8) menu.style.top = Math.max(8, innerHeight - b.height - 8) + 'px'; }
  }
  /* the description is edited in its own editor: Save keeps it, Cancel drops it */
  function finishDesc(keep, quiet) {
    var d = T.desc, t = d && ticket(d.id);
    T.desc = null;
    if (keep && t) { setField(t, 'desc', d.draft.replace(/\s+$/, '')); save(); }
    if (!quiet) commit();
  }
  /* puts the result of the editor bar into the field, so Ctrl+Z can undo it */
  function mdApply(el, r) {
    if (!r) return;
    var a = el.value, b = r.value, p = 0, q = 0, done = false;
    el.focus();
    if (a !== b) {
      while (p < a.length && p < b.length && a[p] === b[p]) p++;
      while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
      var mid = b.slice(p, b.length - q);
      el.setSelectionRange(p, a.length - q);
      try { done = document.execCommand(mid ? 'insertText' : 'delete', false, mid); } catch (_e) { /* not supported here */ }
      if (!done || el.value !== b) { el.value = b; el.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    el.setSelectionRange(r.start, r.end);
  }
  function commit() { fitEpics(); save(); applyTheme(); render(); }
  function current() { var r = route(); return r.view === 'ticket' ? ticket(r.id) : (panelViews() && S.ui.open ? ticket(S.ui.open) : null); }

  /* ---------- menus ---------- */
  function openMenu(x, y, items) { T.menu = { x: x, y: y, items: items }; render(); }
  function back(fn) { return { html: '<span>‹ Back</span>', keep: true, run: fn }; }
  function ticketMenu(id, x, y) {
    var t = ticket(id); if (!t) return;
    function root() {
      openMenu(x, y, [
        { label: 'Open', run: function () { openTicket(id); } },
        { label: 'Open full screen', run: function () { location.hash = 'ticket-' + id; } }, '-',
        { label: 'Move', sub: true, keep: true, run: function () {
          openMenu(x, y, [back(root), { label: 'Board', on: t.where === 'board', run: function () { moveTicket(id, 'board'); commit(); } },
            { label: 'Top of backlog', run: function () { removeFromLists(id); S.backlog.unshift(id); if (t.where !== 'backlog') { t.where = 'backlog'; log(t, 'moved the ticket to the Backlog'); } commit(); } },
            { label: 'Bottom of backlog', run: function () { moveTicket(id, 'backlog'); commit(); } }]);
        } },
        { label: 'Status', sub: true, keep: true, run: function () { openMenu(x, y, [back(root)].concat(S.columns.map(function (c) { return { label: c.name, on: t.status === c.id, run: function () { setField(t, 'status', c.id); commit(); } }; }))); } },
        { label: 'Add to epic', sub: true, keep: true, run: function () { openMenu(x, y, [back(root)].concat(S.epics.map(function (e) { return { label: e.name, on: t.epic === e.id, run: function () { setField(t, 'epic', e.id); commit(); } }; }), [{ label: 'No epic', on: !t.epic, run: function () { setField(t, 'epic', ''); commit(); } }])); } },
        { label: 'Depends on', sub: true, keep: true, run: function () {
          var cur = dependsOn(id);
          openMenu(x, y, [back(root)].concat(Object.keys(S.tickets).filter(function (k) { return k !== id; }).map(function (k) {
            return { label: k + ' ' + ticket(k).title.slice(0, 26), on: cur.indexOf(k) >= 0, run: function () { toggleDependency(id, k); commit(); } }; })));
        } },
        { label: 'Assign to', sub: true, keep: true, run: function () { openMenu(x, y, [back(root)].concat(PEOPLE.map(function (p) { return { label: p.name, on: t.assignee === p.id, run: function () { setField(t, 'assignee', p.id); commit(); } }; }), [{ label: 'Unassigned', on: !t.assignee, run: function () { setField(t, 'assignee', ''); commit(); } }])); } }, '-',
        { label: 'Copy ticket ID', run: function () { try { navigator.clipboard.writeText(id).catch(function () {}); } catch (_e) { /* clipboard may be blocked */ } toast('Copied ' + id); } },
        { label: 'Delete', danger: true, run: function () { deleteTicket(id); save(); toast('Deleted ' + id); } }
      ]);
    }
    root();
  }
  function toggleDependency(id, on) { /* id depends on `on` */
    var t = ticket(id), o = ticket(on);
    if (dependsOn(id).indexOf(on) >= 0) {
      t.links = t.links.filter(function (l) { return !(l.rel === 'is blocked by' && l.id === on); });
      o.links = o.links.filter(function (l) { return !(l.rel === 'blocks' && l.id === id); });
      log(t, 'no longer depends on ' + on);
    } else {
      if (after([id])[on] || id === on) { toast(on + ' already comes after ' + id); return; }
      o.links.push({ rel: 'blocks', id: id }); log(t, 'now depends on ' + on);
      if (t.start && o.due && t.start <= o.due) moveTicketDates(id, diffDays(t.start, o.due) + 1);
    }
  }
  function statusMenu(btn, currentId, pick) {
    var b = btn.getBoundingClientRect();
    openMenu(b.left, b.bottom + 4, S.columns.map(function (c) { return { label: c.name, on: c.id === currentId, run: function () { pick(c.id); commit(); } }; }));
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    if (T.noClick) { T.noClick = false; return; }
    var mi = e.target.closest('[data-menu]');
    if (mi && T.menu) { var it = T.menu.items[Number(mi.dataset.menu)]; if (!it.keep) T.menu = null; it.run(); if (!it.keep) render(); return; }
    if (T.menu && !e.target.closest('.menu')) { T.menu = null; if (!e.target.closest('[data-act]')) { render(); } }
    if (e.target.dataset && e.target.dataset.overlay === 'ticket') { S.ui.open = null; commit(); return; }
    if (e.target.dataset && e.target.dataset.overlay) { T.overlay = null; render(); return; }
    var mdb = e.target.closest('[data-md]');
    if (mdb) { var mf = document.getElementById(mdb.dataset.for); if (mf) mdApply(mf, MD.edit(mf.value, mf.selectionStart, mf.selectionEnd, mdb.dataset.md)); return; }
    var box = e.target.closest('[data-task]');
    if (box && !box.disabled && current()) { var tt = current(); setField(tt, 'desc', MD.toggleTask(tt.desc, Number(box.dataset.task))); commit(); return; }
    var el = e.target.closest('[data-act]'), t = current();
    if (el) {
      var d = el.dataset;
      switch (d.act) {
        case 'open-create': T.overlay = 'create'; T.refocus = 'c-title'; render(); break;
        case 'close-overlay': T.overlay = null; render(); break;
        case 'toggle-epics': S.ui.epicsOpen = !S.ui.epicsOpen; commit(); break;
        case 'pick-epic': S.ui.epic = d.id; commit(); break;
        case 'epic-new': T.newEpic = true; T.refocus = 'ne'; render(); break;
        case 'epic-cancel': T.newEpic = false; render(); break;
        case 'inline-open': T.inline = d.list; T.refocus = 'in-title'; render(); break;
        case 'inline-close': T.inline = null; render(); break;
        case 'close-side': S.ui.open = null; commit(); break;
        case 'user-menu': (function () {
          var b = el.getBoundingClientRect();
          openMenu(b.right - 210, b.bottom + 6, [{ label: 'Settings', on: route().view === 'settings', run: function () { location.hash = 'settings'; } }, '-'].concat(THEMES.map(function (th) {
            return { label: th.name, on: S.settings.theme === th.id, run: function () { S.settings.theme = th.id; commit(); } }; })));
        })(); break;
        case 'details-toggle': S.ui.detailsShut = !S.ui.detailsShut; commit(); break;
        case 'type-menu': (function () { var x = ticket(d.id), b = el.getBoundingClientRect(); openMenu(b.left, b.bottom + 4, TYPES.map(function (ty) { return { html: '<span class="row">' + icon(ty) + ty + '</span>', on: x.type === ty, run: function () { setField(x, 'type', ty); commit(); } }; })); })(); break;
        case 'prio-menu': (function () { var x = ticket(d.id), b = el.getBoundingClientRect(); openMenu(b.left, b.bottom + 4, PRIOS.map(function (pr) { return { html: '<span class="row">' + prio(pr) + pr + '</span>', on: x.priority === pr, run: function () { setField(x, 'priority', pr); commit(); } }; })); })(); break;
        case 'set': S.settings[d.key] = d.val; commit(); break;
        case 'g-all': (function () { var keys = S.epics.map(function (x) { return x.id; }).concat(['_none']), any = keys.some(function (k) { return S.ui.gFold[k]; }); keys.forEach(function (k) { S.ui.gFold[k] = !any; }); commit(); })(); break;
        case 'open': openTicket(d.id); break;
        case 'open-mode': S.settings.openIn = d.mode; commit(); break;
        case 'status-menu': (function () { var x = ticket(d.id) || t; statusMenu(el, x.status, function (id) { setField(x, 'status', id); }); })(); break;
        case 'assign-menu': (function () { var x = ticket(d.id), b = el.getBoundingClientRect(); openMenu(b.left, b.bottom + 4, PEOPLE.map(function (pp) { return { html: '<span class="row">' + avatar(pp.id) + esc(pp.name) + '</span>', on: x.assignee === pp.id, run: function () { setField(x, 'assignee', pp.id); commit(); } }; }).concat([{ label: 'Unassigned', on: !x.assignee, run: function () { setField(x, 'assignee', ''); commit(); } }])); })(); break;
        case 'sub-status': (function () { var f = findSub(d.id); statusMenu(el, f.s.status, function (id) { if (f.s.status !== id) { log(f.t, 'changed sub-task ' + f.s.id + ' to ' + column(id).name); f.s.status = id; } }); })(); break;
        case 'sub-del': (function () { var f = findSub(d.id); f.t.subs.splice(f.i, 1); log(f.t, 'deleted sub-task ' + d.id); commit(); })(); break;
        case 'link-del': t.links.splice(Number(d.i), 1); log(t, 'removed a link'); commit(); break;
        case 'tab': S.ui.tab = d.tab; commit(); break;
        case 'desc-edit':
          if (e.target.closest('a') || String(window.getSelection())) break; // a link, or text being selected
          T.desc = { id: t.id, draft: t.desc || '' }; T.refocus = 'f-desc'; render();
          (function () { var f = document.getElementById('f-desc'); if (f) f.setSelectionRange(f.value.length, f.value.length); })();
          break;
        case 'desc-save': finishDesc(true); break;
        case 'desc-cancel': finishDesc(false); break;
        case 'comment-del': t.comments = t.comments.filter(function (c) { return String(c.id) !== d.id; }); commit(); break;
        case 'comment-reply': (function () { var c = document.getElementById('cm'); if (c) { c.value = '@' + d.name + ' '; c.focus(); } })(); break;
        case 'ticket-del': deleteTicket(d.id); save(); if (route().view === 'ticket') location.hash = 'backlog'; toast('Deleted ' + d.id); break;
        case 'layout': S.ui.lanes = d.lanes === '1'; commit(); break;
        case 'fold': S.ui.folded[d.key] = !S.ui.folded[d.key]; commit(); break;
        case 'col-add': S.columns.push({ id: 'c' + Date.now(), name: 'New column', cat: 'todo' }); T.refocus = 'cn-' + S.columns[S.columns.length - 1].id; commit(); break;
        case 'col-del': (function () {
          if (S.columns.length < 2) return;
          S.columns = S.columns.filter(function (c) { return c.id !== d.id; });
          var first = S.columns[0].id;
          for (var k in S.tickets) { if (S.tickets[k].status === d.id) S.tickets[k].status = first; S.tickets[k].subs.forEach(function (s) { if (s.status === d.id) s.status = first; }); }
          commit();
        })(); break;
        case 'col-move': (function () { var i = S.columns.findIndex(function (c) { return c.id === d.id; }), j = i + Number(d.d); if (j < 0 || j >= S.columns.length) return; var x = S.columns[i]; S.columns[i] = S.columns[j]; S.columns[j] = x; commit(); })(); break;
        case 'g-fold': S.ui.gFold[d.key] = !S.ui.gFold[d.key]; commit(); break;
        case 'g-zoom': S.ui.zoom = d.zoom; T.ganttInit = false; commit(); break;
        case 'g-today': T.ganttInit = false; render(); break;
        case 'g-add': (function () { var x = ticket(d.id); x.start = today(); x.due = addDays(today(), 2); log(x, 'set dates'); commit(); })(); break;
        case 'g-add-epic': (function () { var x = epic(d.id); x.start = today(); x.due = addDays(today(), 13); commit(); })(); break;
        case 'repo-pick': window.planner.pickRepo().then(function (picked) { if (picked) return loadRepo(); }); break;
        case 'reset': S = seed(); T.inline = null; T.ganttInit = false; commit(); toast('Demo data is back'); break;
      }
      return;
    }
    if (e.target.closest('button, a, input, select, textarea, label')) return;
    var row = e.target.closest('[data-row]');
    if (row) { S.ui.open = S.ui.open === row.dataset.row ? null : row.dataset.row; S.ui.tab = 'c'; commit(); return; }
    var card = e.target.closest('[data-card]'); if (card) { openTicket(card.dataset.card); return; }
    var sc = e.target.closest('[data-subcard]'); if (sc) { openTicket(sc.dataset.parent); }
  });
  document.addEventListener('contextmenu', function (e) {
    var el = e.target.closest('[data-row], [data-card], [data-gt]'); if (!el) return;
    e.preventDefault(); ticketMenu(el.dataset.row || el.dataset.card || el.dataset.gt, e.clientX, e.clientY);
  });
  document.addEventListener('submit', function (e) {
    var f = e.target, kind = f.dataset.form; if (!kind) return;
    e.preventDefault();
    var v = function (n) { return f.elements[n] ? String(f.elements[n].value).trim() : ''; }, t = current();
    if (kind === 'create') { if (!v('title')) return; var id = createTicket({ type: v('type'), title: v('title'), desc: v('desc'), points: Math.max(0, Math.round(Number(v('points')) || 0)), priority: v('priority'), epic: v('epic'), assignee: v('assignee') }, 'backlog'); T.overlay = null; save(); toast('Created ' + id + ' at the bottom of the Backlog'); }
    else if (kind === 'inline') { if (!v('title')) return; createTicket({ type: v('type'), title: v('title'), epic: S.ui.epic !== 'all' && S.ui.epic !== 'none' ? S.ui.epic : '' }, f.dataset.list); f.elements.title.value = ''; T.refocus = 'in-title'; commit(); }
    else if (kind === 'epic') { if (!v('name')) return; S.epics.push({ id: 'e' + Date.now(), name: v('name'), color: S.epics.length }); T.newEpic = false; commit(); }
    else if (kind === 'sub' && t) { if (!v('title')) return; var sid = 'PLN-' + S.next++; t.subs.push({ id: sid, title: v('title'), status: S.columns[0].id, assignee: t.assignee }); log(t, 'added sub-task ' + sid); f.elements.title.value = ''; T.refocus = 'new-sub'; commit(); }
    else if (kind === 'link' && t) { t.links.push({ rel: v('rel'), id: v('id') }); log(t, 'linked ' + v('id')); commit(); }
    else if (kind === 'comment' && t) { if (!v('body')) return; t.comments.push({ id: Date.now(), who: 'me', at: new Date().toISOString(), body: v('body') }); t.updated = new Date().toISOString(); f.elements.body.value = ''; S.ui.tab = 'c'; commit(); }
  });
  document.addEventListener('change', function (e) {
    var el = e.target, d = el.dataset, t = current();
    if (d.points) { setField(ticket(d.points), 'points', el.value); commit(); }
    else if (d.f && t) { setField(t, d.f, el.value); commit(); }
    else if (d.where && t) { moveTicket(t.id, el.value); commit(); }
    else if (d.subTitle) { var f = findSub(d.subTitle); if (f && el.value.trim()) f.s.title = el.value.trim(); commit(); }
    else if (d.colName) { var c = column(d.colName); if (el.value.trim()) c.name = el.value.trim(); commit(); }
    else if (d.colCat) { column(d.colCat).cat = el.value; commit(); }
  });
  document.addEventListener('input', function (e) { if (e.target.dataset.input === 'q') { S.ui.q = e.target.value; commit(); } else if (e.target.id === 'f-desc' && T.desc) T.desc.draft = e.target.value; });
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if (e.target.classList && e.target.classList.contains('md-in') && !e.altKey && !e.isComposing) {
      var mk = (e.ctrlKey || e.metaKey) && !e.shiftKey ? { b: 'bold', i: 'italic', k: 'link' }[String(e.key).toLowerCase()] : null;
      var mr = mk ? MD.edit(e.target.value, e.target.selectionStart, e.target.selectionEnd, mk)
        : e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.shiftKey ? MD.newline(e.target.value, e.target.selectionStart, e.target.selectionEnd) : null;
      if (mr) { e.preventDefault(); mdApply(e.target, mr); return; }
      if (e.target.id === 'f-desc' && T.desc && (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey)))) { e.preventDefault(); finishDesc(true); return; }
    }
    if (e.key === 'Escape') {
      if (T.menu) { T.menu = null; render(); } else if (T.overlay) { T.overlay = null; render(); } else if (typing) { e.target.blur(); }
      else if (T.inline || T.newEpic) { T.inline = null; T.newEpic = false; render(); } else if (S.ui.open && panelViews()) { S.ui.open = null; commit(); }
      return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id === 'cm') { e.preventDefault(); e.target.form.requestSubmit(); return; }
    if (e.key === 'Enter' && (tag === 'input' || e.target.id === 'f-title') && (e.target.dataset.f || e.target.dataset.points || e.target.dataset.subTitle || e.target.dataset.colName)) { e.target.blur(); return; }
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.card) { openTicket(e.target.dataset.card); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey || T.overlay || document.getElementById('t-overlay')) return;
    if (e.key === 'c' || e.key === 'C') { e.preventDefault(); T.overlay = 'create'; T.refocus = 'c-title'; render(); }
    else if ((e.key === 'e' || e.key === 'E') && route().view === 'backlog') { e.preventDefault(); S.ui.epicsOpen = !S.ui.epicsOpen; commit(); }
  });
  document.addEventListener('pointerdown', function (e) {
    var grip = e.target.closest('.side-grip'), side = document.querySelector('.side'); if (!grip || !side || e.button !== 0) return;
    e.preventDefault(); var x0 = e.clientX, w0 = side.getBoundingClientRect().width;
    document.body.classList.add('resizing');
    function mv(ev) { setSide(w0 + x0 - ev.clientX); }
    function up() { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.body.classList.remove('resizing'); save(); }
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
  });
  document.addEventListener('dblclick', function (e) { if (e.target.closest('.side-grip')) { setSide(SIDE_DEF); save(); } });
  document.addEventListener('keydown', function (e) {
    if (e.target.id !== 'side-grip') return;
    var step = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0;
    if (step) setSide(sideW(S.ui.sideW) + step); else if (e.key === 'Home') setSide(SIDE_DEF); else return;
    e.preventDefault(); save();
  });
  /* the editor bar: a click keeps the cursor in the text, and the arrow keys move between its buttons */
  document.addEventListener('mousedown', function (e) { if (e.target.closest('.md-bar button')) e.preventDefault(); });
  document.addEventListener('keydown', function (e) {
    var bar = e.target.closest && e.target.closest('.md-bar'); if (!bar) return;
    var bs = [].slice.call(bar.querySelectorAll('button')), i = bs.indexOf(e.target), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: bs.length - 1 }[e.key];
    if (n === undefined || i < 0) return;
    e.preventDefault();
    n = (n + bs.length) % bs.length;
    bs.forEach(function (b, k) { b.tabIndex = k === n ? 0 : -1; });
    bs[n].focus();
  });
  window.addEventListener('hashchange', function () { T.ganttInit = false; T.menu = null; T.overlay = null; S.ui.open = null; S.ui.tab = 'c'; window.scrollTo(0, 0); render(); });

  /* ---------- drag and drop ---------- */
  function clearMarks() { document.querySelectorAll('.drop-before, .drop-after, .over, .drop').forEach(function (n) { n.classList.remove('drop-before', 'drop-after', 'over', 'drop'); }); }
  function half(el, e) { var b = el.getBoundingClientRect(); return e.clientY > b.top + b.height / 2; }
  document.addEventListener('dragstart', function (e) {
    var el = e.target.closest('[data-row], [data-card], [data-subcard], [data-colrow]'); if (!el) return;
    if (e.target.closest('input, select, textarea')) { e.preventDefault(); return; }
    var d = el.dataset;
    T.drag = d.row ? { kind: 'ticket', id: d.row } : d.card ? { kind: 'ticket', id: d.card } : d.subcard ? { kind: 'sub', id: d.subcard, parent: d.parent } : { kind: 'col', id: d.colrow };
    e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', T.drag.id); } catch (_x) { /* some browsers refuse */ }
    setTimeout(function () { el.classList.add('dragging'); }, 0);
  });
  function dropTarget(e) {
    var g = T.drag; if (!g) return null;
    var q = function (s) { return e.target.closest(s); };
    if (g.kind === 'ticket') {
      var ep = q('[data-epic-drop]'); if (ep && ep.dataset.epicDrop !== 'all') return { el: ep, mark: 'drop', run: function () { setField(ticket(g.id), 'epic', ep.dataset.epicDrop === 'none' ? '' : ep.dataset.epicDrop); } };
      var row = q('[data-row]'); if (row) { if (row.dataset.row === g.id) return null; var after = half(row, e); return { el: row, mark: after ? 'drop-after' : 'drop-before', run: function () { moveTicket(g.id, row.dataset.list, row.dataset.row, after); } }; }
      var list = q('[data-drop-list]'); if (list) return { el: list.querySelector('.empty') || list, mark: 'drop', run: function () { moveTicket(g.id, list.dataset.dropList); } };
      var card = q('[data-card]'), col = q('[data-col]');
      if (col && col.dataset.lane && col.dataset.lane !== '_none') return null;
      if (card && col) { if (card.dataset.card === g.id) return null; var aft = half(card, e); return { el: card, mark: aft ? 'drop-after' : 'drop-before', run: function () { setField(ticket(g.id), 'status', col.dataset.col); moveTicket(g.id, 'board', card.dataset.card, aft); } }; }
      if (col) return { el: col, mark: 'over', run: function () { setField(ticket(g.id), 'status', col.dataset.col); moveTicket(g.id, 'board'); } };
    } else if (g.kind === 'sub') {
      var cell = q('[data-col][data-lane]'); if (cell && cell.dataset.lane === g.parent) return { el: cell, mark: 'over', run: function () { var f = findSub(g.id); if (f.s.status !== cell.dataset.col) { f.s.status = cell.dataset.col; log(f.t, 'changed sub-task ' + f.s.id + ' to ' + column(cell.dataset.col).name); } } };
    } else if (g.kind === 'col') {
      var cr = q('[data-colrow]'); if (cr && cr.dataset.colrow !== g.id) { var a2 = half(cr, e); return { el: cr, mark: a2 ? 'drop-after' : 'drop-before', run: function () { var i = S.columns.findIndex(function (c) { return c.id === g.id; }), item = S.columns.splice(i, 1)[0], j = S.columns.findIndex(function (c) { return c.id === cr.dataset.colrow; }); S.columns.splice(j + (a2 ? 1 : 0), 0, item); } }; }
    }
    return null;
  }
  document.addEventListener('dragover', function (e) { var t = dropTarget(e); clearMarks(); if (t) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; t.el.classList.add(t.mark); } });
  document.addEventListener('drop', function (e) { var t = dropTarget(e); if (t) { e.preventDefault(); t.run(); } T.drag = null; commit(); });
  document.addEventListener('dragend', function () { T.drag = null; clearMarks(); document.querySelectorAll('.dragging').forEach(function (n) { n.classList.remove('dragging'); }); });

  /* ---------- timeline drag ---------- */
  document.addEventListener('pointerdown', function (e) {
    var bar = e.target.closest('[data-g]'); if (!bar || e.button !== 0) return;
    var kind = bar.dataset.g, id = bar.dataset.id, resize = !!e.target.closest('[data-g-resize]'), W = T.gantt.W, x0 = e.clientX, w0 = bar.offsetWidth, dx = 0, moved = false;
    var set = {}, epics = {};
    if (kind === 't') { set = after([id]); if (resize) delete set[id]; else set[id] = true; }
    else if (!resize) { epics[id] = true; var own = Object.keys(S.tickets).filter(function (k) { return S.tickets[k].epic === id; }); set = after(own); own.forEach(function (k) { set[k] = true; }); }
    var els = [];
    document.querySelectorAll('.g-out').forEach(function (n) { if (set[n.dataset.out] || (kind === 't' && n.dataset.out === id)) els.push(n); });
    document.querySelectorAll('.g-bar').forEach(function (n) { if (n === bar) return; if ((n.dataset.g === 't' && set[n.dataset.id]) || (n.dataset.g === 'e' && epics[n.dataset.id])) els.push(n); });
    var svg = document.querySelector('.g-arrows');
    e.preventDefault();
    function snap() { var s = Math.round(dx / W); if (resize) s = Math.max(s, 1 - Math.round(w0 / W)); return s; }
    function mv(ev) {
      dx = ev.clientX - x0; if (Math.abs(dx) > 3) moved = true; if (!moved) return;
      var px = snap() * W; if (svg) svg.style.opacity = '0.15'; bar.classList.add('moving');
      if (resize) bar.style.width = (w0 + px) + 'px'; else bar.style.transform = 'translateX(' + px + 'px)';
      els.forEach(function (n) { n.style.transform = 'translateX(' + px + 'px)'; n.classList.add('moving'); });
    }
    function up() {
      document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up);
      if (!moved) return; /* a plain click: let the click handler open the ticket */
      var days = snap();
      T.noClick = true; setTimeout(function () { T.noClick = false; }, 50);
      if (moved && days) {
        if (kind === 't') { if (resize) resizeTicket(id, days); else moveTicketDates(id, days); log(ticket(id), (resize ? 'changed the due date by ' : 'moved the dates by ') + days + (Math.abs(days) === 1 ? ' day' : ' days')); }
        else if (resize) { var ep = epic(id), due = addDays(ep.due, days); ep.due = due < ep.start ? ep.start : due; }
        else moveEpicDates(id, days);
      }
      commit();
    }
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
  });

  load(); applyTheme(); render();
  if (window.planner) loadRepo();
  /* the desktop app says when a new version is downloaded; the note stays until the person picks */
  function updateNote(version) {
    if (!version) return;
    var note = document.getElementById('update-note') || document.body.appendChild(document.createElement('div'));
    note.id = 'update-note'; note.className = 'update-note'; note.setAttribute('role', 'status');
    note.innerHTML = '<div class="spacer"><strong>Planner ' + esc(version) + ' is ready</strong><p class="small muted">It installs when you close the app.</p></div><button class="btn primary" id="update-now">Restart and update</button><button class="btn" id="update-later">Later</button>';
    document.getElementById('update-now').onclick = function () { window.planner.installUpdate(); };
    document.getElementById('update-later').onclick = function () { note.remove(); };
  }
  if (window.planner && window.planner.onUpdateReady) { window.planner.onUpdateReady(updateNote); window.planner.updateReady().then(updateNote); }
})();
