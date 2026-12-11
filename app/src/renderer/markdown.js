/* Markdown for the text of tickets and comments, and the editor bar that writes it.
   A small, safe part of Markdown: headings, bold, italic, strikethrough, code, links, lists, task lists, quotes and rules.
   Everything is escaped first, so only the tags made here reach the page. Links go to http and https only.
   Plain JavaScript with no build step. The same file is mockups/markdown.js and app/src/renderer/markdown.js;
   app/tests/unit/markdown.test.js tests it and checks that the two copies are the same. */
(function (root) {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }

  /* ---------- reading: Markdown to HTML ---------- */

  var FENCE = /^\s{0,3}(`{3,}|~{3,})/;
  var HEAD = /^\s{0,3}(#{1,6})\s+(.*)$/;
  var RULE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
  var QUOTE = /^\s{0,3}>\s?(.*)$/;
  var ITEM = /^( *)([-*+]|\d{1,9}[.)])(?:\s+(.*))?$/;
  var TASK = /^\[([ xX])\](?:\s+([\s\S]*))?$/;
  var OPEN = '\uE000', SHUT = '\uE001', HELD = /\uE000(\d+)\uE001/g, HAS_HELD = /\uE000\d+\uE001/;

  function link(url, html) { return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + html + '</a>'; }

  function emph(h) {
    return h
      .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<strong>$2</strong>')
      .replace(/\*(?=\S)([^*]*?\S)\*/g, '<em>$1</em>')
      .replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, '$1<em>$2</em>')
      .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  }

  /* One line of text. Code, links and escaped characters are put aside first, so nothing inside them is read again. */
  function inline(s) {
    var held = [];
    function hold(html) { held.push(html); return OPEN + (held.length - 1) + SHUT; }
    s = String(s).replace(/[\uE000\uE001]/g, '')
      .replace(/\\([\\`*_[\]()#+\-.!~>|])/g, function (_m, c) { return hold(esc(c)); })
      .replace(/`([^`]+)`/g, function (_m, c) { return hold('<code>' + esc(c) + '</code>'); })
      .replace(/\[([^\]]+)\]\(\s*(https?:\/\/[^\s)]+)\s*\)/g, function (_m, text, url) { return hold(link(url, emph(esc(text)))); })
      .replace(/https?:\/\/[^\s<>\uE000\uE001]*[^\s<>.,:;!?"')\]\uE000\uE001]/g, function (url) { return hold(link(url, esc(url))); });
    s = emph(esc(s));
    while (HAS_HELD.test(s)) s = s.replace(HELD, function (_m, n) { return held[Number(n)]; });
    return s;
  }

  function starts(t) {
    var m = t.match(ITEM);
    return FENCE.test(t) || HEAD.test(t) || RULE.test(t) || QUOTE.test(t) || !!(m && (/^[-*+]$/.test(m[2]) || /^1[.)]$/.test(m[2])));
  }

  function indent(t) { return t.match(/^ */)[0].length; }

  /* A list, from line i on. Gives the HTML and the line after the list. */
  function list(lines, i, st) {
    var first = lines[i].t.match(ITEM), base = first[1].length, ordered = /\d/.test(first[2]), items = [], cur = null;
    while (i < lines.length) {
      var t = lines[i].t, m = t.match(ITEM), ind = indent(t);
      if (!t.trim()) {
        var j = i + 1;
        while (j < lines.length && !lines[j].t.trim()) j++;
        if (j >= lines.length) break;
        var nm = lines[j].t.match(ITEM), nind = indent(lines[j].t);
        if (nind >= cur.col) cur.kids.push(lines[i]);
        else if (!(nm && nind < base + 2 && /\d/.test(nm[2]) === ordered && !RULE.test(lines[j].t))) break;
        i++;
      } else if (m && ind < base + 2) {
        if (/\d/.test(m[2]) !== ordered || RULE.test(t)) break;
        cur = { line: lines[i], text: m[3] || '', col: ind + m[2].length + 1, kids: [] };
        items.push(cur);
        i++;
      } else if (ind >= cur.col || (m && ind >= base + 2)) {
        cur.kids.push({ t: t.replace(new RegExp('^ {0,' + cur.col + '}'), ''), n: lines[i].n });
        i++;
      } else if (lines[i - 1].t.trim() && !starts(t)) {
        if (cur.kids.length) cur.kids.push({ t: t.trim(), n: lines[i].n }); else cur.text += '\n' + t.trim();
        i++;
      } else break;
    }
    var html = items.map(function (it) {
      var tm = it.text.match(TASK), body;
      var lines2 = function (x) { return x.split('\n').map(inline).join('<br>'); };
      if (tm) {
        var k = st.n++;
        st.lines[k] = it.line.n;
        body = '<input type="checkbox" data-task="' + k + '"' + (tm[1] === ' ' ? '' : ' checked') + (st.tasks ? '' : ' disabled') + ' aria-label="' + esc((tm[2] || '').replace(/\s+/g, ' ')) + '"> ' + lines2(tm[2] || '');
      } else body = lines2(it.text);
      return '<li' + (tm ? ' class="task"' : '') + '>' + body + blocks(it.kids, st) + '</li>';
    }).join('');
    var tag = ordered ? 'ol' : 'ul', start = ordered ? parseInt(first[2], 10) : 1;
    return { html: '<' + tag + (start !== 1 ? ' start="' + start + '"' : '') + '>' + html + '</' + tag + '>', i: i };
  }

  /* Lines are { t: text, n: line number in the source }, so a task can be found again in the source. */
  function blocks(lines, st) {
    var out = '', i = 0, m;
    while (i < lines.length) {
      var t = lines[i].t;
      if (!t.trim()) { i++; continue; }
      if ((m = t.match(FENCE))) {
        var close = new RegExp('^\\s*' + (m[1][0] === '`' ? '`' : '~') + '{' + m[1].length + ',}\\s*$'), code = [];
        for (i++; i < lines.length && !close.test(lines[i].t); i++) code.push(lines[i].t);
        i++;
        out += '<pre><code>' + esc(code.join('\n')) + '</code></pre>';
      } else if ((m = t.match(HEAD))) {
        var lvl = Math.min(6, m[1].length + 3); // the ticket already uses h1 to h3
        out += '<h' + lvl + '>' + inline(m[2].replace(/\s+#+\s*$/, '')) + '</h' + lvl + '>';
        i++;
      } else if (RULE.test(t)) {
        out += '<hr>';
        i++;
      } else if (QUOTE.test(t)) {
        var q = [];
        while (i < lines.length && (m = lines[i].t.match(QUOTE))) { q.push({ t: m[1], n: lines[i].n }); i++; }
        out += '<blockquote>' + blocks(q, st) + '</blockquote>';
      } else if (ITEM.test(t)) {
        var l = list(lines, i, st);
        out += l.html;
        i = l.i;
      } else {
        var p = [];
        while (i < lines.length && lines[i].t.trim() && !(p.length && starts(lines[i].t))) { p.push(inline(lines[i].t.trim())); i++; }
        out += '<p>' + p.join('<br>') + '</p>';
      }
    }
    return out;
  }

  function split(src) {
    var text = src === null || src === undefined ? '' : String(src);
    return text.replace(/\r\n?/g, '\n').split('\n').map(function (t, n) {
      return { t: t.replace(/^\t+/, function (tabs) { return '    '.repeat(tabs.length); }), n: n };
    });
  }

  /**
   * Markdown to HTML. With { tasks: true } the checkboxes of a task list can be clicked;
   * each has data-task="<number>", counted from 0 in the order they appear.
   */
  function render(src, opts) {
    return blocks(split(src), { n: 0, lines: [], tasks: !!(opts && opts.tasks) });
  }

  /** The source with task number k checked or unchecked. */
  function toggleTask(src, k) {
    var st = { n: 0, lines: [], tasks: true }, text = src === null || src === undefined ? '' : String(src);
    blocks(split(text), st);
    var n = st.lines[k];
    if (n === undefined) return text;
    var rows = text.replace(/\r\n?/g, '\n').split('\n');
    rows[n] = rows[n].replace(/^([\s>]*(?:[-*+]|\d{1,9}[.)])\s+)\[([ xX])\]/, function (_m, pre, c) { return pre + (c === ' ' ? '[x]' : '[ ]'); });
    return rows.join('\n');
  }

  /* ---------- writing: the editor bar ---------- */

  var MARKS = { bold: ['**', 'bold text'], italic: ['_', 'italic text'], strike: ['~~', 'struck text'], code: ['`', 'code'] };
  var PREFIX = { heading: '## ', bullet: '- ', number: '1. ', task: '- [ ] ', quote: '> ' };
  var IS = { heading: /^#{1,6}\s+/, bullet: /^[-*+]\s+(?!\[[ xX]\])/, number: /^\d{1,9}[.)]\s+/, task: /^[-*+]\s+\[[ xX]\]\s*/, quote: /^>\s?/ };
  var ANY = /^(#{1,6}\s+|[-*+]\s+\[[ xX]\]\s*|[-*+]\s+|\d{1,9}[.)]\s+)/;

  /* The start and end of the whole lines that the selection s..e touches. */
  function lineSpan(v, s, e) {
    var a = s === 0 ? 0 : v.lastIndexOf('\n', s - 1) + 1;
    var b = v.indexOf('\n', e > s && v[e - 1] === '\n' ? e - 1 : e);
    return [a, b < 0 ? v.length : b];
  }

  function wrap(v, s, e, mark, word) {
    var sel = v.slice(s, e), k = mark.length;
    if (s >= k && v.slice(s - k, s) === mark && v.slice(e, e + k) === mark) {
      return { value: v.slice(0, s - k) + sel + v.slice(e + k), start: s - k, end: e - k };
    }
    if (sel.length >= 2 * k && sel.slice(0, k) === mark && sel.slice(-k) === mark) {
      var inner = sel.slice(k, -k);
      return { value: v.slice(0, s) + inner + v.slice(e), start: s, end: s + inner.length };
    }
    var core = sel.trim(), lead = core ? sel.match(/^\s*/)[0] : sel, trail = core ? sel.match(/\s*$/)[0] : '';
    if (!core) core = word;
    var at = s + lead.length + k;
    return { value: v.slice(0, s) + lead + mark + core + mark + trail + v.slice(e), start: at, end: at + core.length };
  }

  function fence(v, s, e) {
    var r = lineSpan(v, s, e), body = v.slice(r[0], r[1]);
    return { value: v.slice(0, r[0]) + '```\n' + body + '\n```' + v.slice(r[1]), start: r[0] + 4, end: r[0] + 4 + body.length };
  }

  function linkText(v, s, e) {
    var sel = v.slice(s, e);
    if (/^https?:\/\/\S+$/.test(sel)) return { value: v.slice(0, s) + '[link text](' + sel + ')' + v.slice(e), start: s + 1, end: s + 10 };
    var text = sel || 'link text', at = s + text.length + 3;
    var value = v.slice(0, s) + '[' + text + '](https://)' + v.slice(e);
    return sel ? { value: value, start: at, end: at + 8 } : { value: value, start: s + 1, end: s + 1 + text.length };
  }

  function prefix(v, s, e, kind) {
    var r = lineSpan(v, s, e), old = v.slice(r[0], r[1]), rows = old.split('\n'), n = 0;
    var filled = rows.filter(function (l) { return l.trim(); });
    var all = filled.length > 0 && filled.every(function (l) { return IS[kind].test(l.replace(/^\s*/, '')); });
    var out = rows.map(function (l) {
      if (!l.trim() && rows.length > 1) return l;
      var ind = l.match(/^\s*/)[0], rest = l.slice(ind.length);
      if (all) return ind + rest.replace(IS[kind], '');
      if (kind !== 'quote') rest = rest.replace(ANY, '');
      n++;
      return ind + (kind === 'number' ? n + '. ' : PREFIX[kind]) + rest;
    }).join('\n');
    var value = v.slice(0, r[0]) + out + v.slice(r[1]);
    if (s === e && rows.length === 1) {
      var c = Math.max(r[0], s + out.length - old.length);
      return { value: value, start: c, end: c };
    }
    return { value: value, start: r[0], end: r[0] + out.length };
  }

  /**
   * One button of the editor bar on text v with the selection s..e.
   * Gives { value, start, end }: the new text and what to select. A second press undoes the first.
   */
  function edit(v, s, e, kind) {
    v = String(v);
    s = Math.max(0, Math.min(s, v.length));
    e = Math.max(s, Math.min(e, v.length));
    if (kind === 'code' && v.slice(s, e).indexOf('\n') >= 0) return fence(v, s, e);
    if (MARKS[kind]) return wrap(v, s, e, MARKS[kind][0], MARKS[kind][1]);
    if (kind === 'link') return linkText(v, s, e);
    if (PREFIX[kind]) return prefix(v, s, e, kind);
    return null;
  }

  var CONT = /^(\s*(?:>\s?)*\s*)([-*+]\s+\[[ xX]\]\s+|[-*+]\s+|(\d{1,9})([.)])\s+)/;

  /**
   * Enter inside a list item: the next line starts the next item. Enter on an empty item ends the list.
   * Gives null when Enter should just make a new line.
   */
  function newline(v, s, e) {
    v = String(v);
    if (s !== e) return null;
    var a = s === 0 ? 0 : v.lastIndexOf('\n', s - 1) + 1, b = v.indexOf('\n', s);
    if (b < 0) b = v.length;
    var m = v.slice(a, b).match(CONT);
    if (!m || s < a + m[0].length) return null;
    // an empty item ends the list, with a blank line so the next text is not read as part of the list
    if (!v.slice(a + m[0].length, b).trim()) return { value: v.slice(0, a) + '\n' + v.slice(b), start: a + 1, end: a + 1 };
    var next = m[3] ? (Number(m[3]) + 1) + m[4] + ' ' : m[2].replace(/\[[xX]\]/, '[ ]');
    var add = '\n' + m[1] + next;
    return { value: v.slice(0, s) + add + v.slice(s), start: s + add.length, end: s + add.length };
  }

  var ICON = {
    heading: 'M4 3v10M12 3v10M4 8h8',
    bold: 'M5 3h4.5a2.5 2.5 0 010 5H5zM5 8h5.5a2.5 2.5 0 010 5H5z',
    italic: 'M7 3h5M4 13h5M10 3L7 13',
    strike: 'M3 8h10M10.8 4.6C10.3 3.6 9.3 3 8 3 6.3 3 5.2 3.9 5.2 5.1c0 .7.3 1.3.9 1.7M5.2 11.2c.4 1.1 1.5 1.8 2.9 1.8 1.7 0 2.9-.9 2.9-2.1 0-.5-.2-.9-.5-1.3',
    bullet: 'M6.5 4h7M6.5 8h7M6.5 12h7M2.5 4h1M2.5 8h1M2.5 12h1',
    number: 'M6.5 4h7M6.5 8h7M6.5 12h7M2.5 2.8l1-.5v3.2M2.3 7.4c.3-.5 1.9-.6 1.9.4 0 .7-1.9 1.4-1.9 2h2',
    task: 'M2.5 3h3v3h-3zM2.5 10h3v3h-3zM8 4.5h5.5M8 11.5h5.5M3.2 4.5l.6.6 1.2-1.3',
    link: 'M6.8 9.2l2.4-2.4M7.6 4.6l1-1a2.6 2.6 0 013.7 3.7l-1 1M8.4 11.4l-1 1a2.6 2.6 0 01-3.7-3.7l1-1',
    code: 'M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5',
    quote: 'M3 3.5v9M6.5 5h7M6.5 8h7M6.5 11h5',
  };
  var BAR = [['heading', 'Heading'], ['bold', 'Bold (Ctrl+B)'], ['italic', 'Italic (Ctrl+I)'], ['strike', 'Strikethrough'], null,
    ['bullet', 'Bulleted list'], ['number', 'Numbered list'], ['task', 'Checklist'], null,
    ['link', 'Link (Ctrl+K)'], ['code', 'Code'], ['quote', 'Quote']];

  /** The editor bar for the text field with this id. One button is a tab stop; the arrow keys move between them. */
  function toolbar(id) {
    var first = true;
    return '<div class="md-bar" role="toolbar" aria-label="Formatting" aria-controls="' + esc(id) + '">' + BAR.map(function (b) {
      if (!b) return '<span class="md-sep" aria-hidden="true"></span>';
      var html = '<button type="button" data-md="' + b[0] + '" data-for="' + esc(id) + '" tabindex="' + (first ? '0' : '-1') + '" aria-label="' + b[1] + '" title="' + b[1] + '">' +
        '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICON[b[0]] + '"/></svg></button>';
      first = false;
      return html;
    }).join('') + '</div>';
  }

  root.PlannerMarkdown = { render: render, toggleTask: toggleTask, edit: edit, newline: newline, toolbar: toolbar };
})(window);
