import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// The screens load markdown.js as a plain script that puts PlannerMarkdown on the window. Here it runs the same way.
const FILE = new URL('../../src/renderer/markdown.js', import.meta.url);
const code = readFileSync(FILE, 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(code, sandbox);
const md = sandbox.window.PlannerMarkdown;
// Objects made inside the sandbox are compared by their fields.
const plain = (x) => JSON.parse(JSON.stringify(x));
const edit = (...a) => plain(md.edit(...a));
const newline = (...a) => plain(md.newline(...a));

test('the mockup and the app use the same markdown.js', () => {
  assert.equal(readFileSync(new URL('../../../mockups/markdown.js', import.meta.url), 'utf8'), code);
});

test('render: HTML in the text is shown as text, never run', () => {
  assert.equal(md.render('<script>alert(1)</script>'), '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  assert.equal(md.render('<img src=x onerror=alert(1)>'), '<p>&lt;img src=x onerror=alert(1)&gt;</p>');
});

test('render: bold, italic, strikethrough and code', () => {
  assert.equal(md.render('**b** _i_ *i* ~~s~~ `c`'), '<p><strong>b</strong> <em>i</em> <em>i</em> <del>s</del> <code>c</code></p>');
  assert.equal(md.render('`**not bold** <b>`'), '<p><code>**not bold** &lt;b&gt;</code></p>');
  assert.equal(md.render('snake_case_name and 2 * 3 * 4'), '<p>snake_case_name and 2 * 3 * 4</p>');
  assert.equal(md.render('\\*not italic\\*'), '<p>*not italic*</p>');
});

test('render: links go to http and https only', () => {
  assert.equal(md.render('[docs](https://x.y/a?b=1&c=2)'), '<p><a href="https://x.y/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">docs</a></p>');
  assert.equal(md.render('see https://x.y/a.'), '<p>see <a href="https://x.y/a" target="_blank" rel="noopener noreferrer">https://x.y/a</a>.</p>');
  assert.ok(!md.render('[x](javascript:alert(1))').includes('<a'));
  assert.ok(!md.render('[x](https://x.y/"onmouseover="alert(1))').includes('"onmouseover'));
});

test('render: headings sit under the h3 of the ticket', () => {
  assert.equal(md.render('# A\n## B\n### C ###\n#nope'), '<h4>A</h4><h5>B</h5><h6>C</h6><p>#nope</p>');
});

test('render: paragraphs, line breaks, quotes, rules and code blocks', () => {
  assert.equal(md.render('a\nb\n\nc'), '<p>a<br>b</p><p>c</p>');
  assert.equal(md.render('> hi\n> **there**'), '<blockquote><p>hi<br><strong>there</strong></p></blockquote>');
  assert.equal(md.render('a\n\n---\n\nb'), '<p>a</p><hr><p>b</p>');
  assert.equal(md.render('```js\nif (a < b) **x**\n```'), '<pre><code>if (a &lt; b) **x**</code></pre>');
});

test('render: lists, numbered lists and lists inside lists', () => {
  assert.equal(md.render('- a\n- b'), '<ul><li>a</li><li>b</li></ul>');
  assert.equal(md.render('1. a\n2. b'), '<ol><li>a</li><li>b</li></ol>');
  assert.equal(md.render('3. a\n4. b'), '<ol start="3"><li>a</li><li>b</li></ol>');
  assert.equal(md.render('- a\n  - b\n- c'), '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>');
  assert.equal(md.render('text\n- a'), '<p>text</p><ul><li>a</li></ul>');
});

test('render: task lists can be clicked only when asked for', () => {
  const html = md.render('- [ ] one\n- [x] two', { tasks: true });
  assert.equal(html.split('</li>')[0], '<ul><li class="task"><input type="checkbox" data-task="0" aria-label="one"> one');
  assert.match(html, /data-task="1" checked aria-label="two">/);
  assert.match(md.render('- [ ] one'), /data-task="0" disabled aria-label="one">/);
});

test('toggleTask: checks the right task, and skips what only looks like one', () => {
  const src = 'Intro\n\n```\n- [ ] not a task\n```\n- [ ] one\n  - [x] two\n\n> - [ ] three';
  assert.equal(md.toggleTask(src, 0), src.replace('- [ ] one', '- [x] one'));
  assert.equal(md.toggleTask(src, 1), src.replace('- [x] two', '- [ ] two'));
  assert.equal(md.toggleTask(src, 2), src.replace('> - [ ] three', '> - [x] three'));
  assert.equal(md.toggleTask(src, 9), src);
});

test('edit: bold, italic, strikethrough and code wrap the selection, and a second press takes it off', () => {
  assert.deepEqual(edit('a b c', 2, 3, 'bold'), { value: 'a **b** c', start: 4, end: 5 });
  assert.deepEqual(edit('a **b** c', 4, 5, 'bold'), { value: 'a b c', start: 2, end: 3 });
  assert.deepEqual(edit('a **b** c', 2, 7, 'bold'), { value: 'a b c', start: 2, end: 3 });
  assert.deepEqual(edit('a b ', 2, 4, 'italic'), { value: 'a _b_ ', start: 3, end: 4 });
  assert.deepEqual(edit('', 0, 0, 'bold'), { value: '**bold text**', start: 2, end: 11 });
  assert.deepEqual(edit('x', 0, 1, 'strike'), { value: '~~x~~', start: 2, end: 3 });
  assert.deepEqual(edit('x', 0, 1, 'code'), { value: '`x`', start: 1, end: 2 });
  assert.deepEqual(edit('a\nb', 0, 3, 'code'), { value: '```\na\nb\n```', start: 4, end: 7 });
});

test('edit: lists, checklists, headings and quotes work on every line of the selection', () => {
  assert.deepEqual(edit('a\nb', 0, 3, 'bullet'), { value: '- a\n- b', start: 0, end: 7 });
  assert.deepEqual(edit('- a\n- b', 0, 7, 'bullet'), { value: 'a\nb', start: 0, end: 3 });
  assert.deepEqual(edit('a\n\nb', 0, 4, 'number'), { value: '1. a\n\n2. b', start: 0, end: 10 });
  assert.deepEqual(edit('1. a', 0, 0, 'bullet'), { value: '- a', start: 0, end: 0 });
  assert.deepEqual(edit('- a', 3, 3, 'task'), { value: '- [ ] a', start: 7, end: 7 });
  assert.deepEqual(edit('x\ntitle', 4, 4, 'heading'), { value: 'x\n## title', start: 7, end: 7 });
  assert.deepEqual(edit('a', 1, 1, 'quote'), { value: '> a', start: 3, end: 3 });
  assert.deepEqual(edit('', 0, 0, 'task'), { value: '- [ ] ', start: 6, end: 6 });
});

test('edit: a link selects what still needs typing', () => {
  assert.deepEqual(edit('see docs', 4, 8, 'link'), { value: 'see [docs](https://)', start: 11, end: 19 });
  assert.deepEqual(edit('', 0, 0, 'link'), { value: '[link text](https://)', start: 1, end: 10 });
  assert.deepEqual(edit('https://x.y', 0, 11, 'link'), { value: '[link text](https://x.y)', start: 1, end: 10 });
});

test('newline: Enter in a list starts the next item, and Enter on an empty item ends the list', () => {
  assert.deepEqual(newline('- a', 3, 3), { value: '- a\n- ', start: 6, end: 6 });
  assert.deepEqual(newline('1. a', 4, 4), { value: '1. a\n2. ', start: 8, end: 8 });
  assert.deepEqual(newline('- [x] a', 7, 7), { value: '- [x] a\n- [ ] ', start: 14, end: 14 });
  assert.deepEqual(newline('  > - a', 7, 7), { value: '  > - a\n  > - ', start: 14, end: 14 });
  assert.deepEqual(newline('- a\n- ', 6, 6), { value: '- a\n\n', start: 5, end: 5 });
  assert.equal(md.newline('plain', 5, 5), null);
  assert.equal(md.newline('- a', 0, 0), null);
  assert.equal(md.newline('- a', 2, 3), null);
});

test('toolbar: one button per action, for the right field, one tab stop', () => {
  const html = md.toolbar('f-desc');
  for (const a of ['heading', 'bold', 'italic', 'strike', 'bullet', 'number', 'task', 'link', 'code', 'quote']) assert.ok(html.includes('data-md="' + a + '" data-for="f-desc"'), a);
  assert.equal(html.match(/tabindex="0"/g).length, 1);
});
