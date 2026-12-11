# Planner

A small task planner that lives in a repository. Backlog, board, epics, sub-tasks and comments.

## Clickable mockup

Open `mockups/index.html` in a browser. No install and no build step.

It is also online at https://erikdekamps.github.io/planner/ once GitHub Pages is switched on (Settings > Pages > Source: GitHub Actions). Every push to `main` puts the `mockups` folder there.

What works in the mockup:

- **Backlog page**: Board list on top, Backlog list under it. Drag rows up and down, or across the line.
- **Right-click a row or card**: open, move, set status, add to epic, assign, copy ID, delete.
- **Ticket panel**: click a row. Edit every field, add sub-tasks, link tickets, comment, see history. The description and comments are Markdown, written with an editor bar. A checkbox in the description is checked with one click.
- **Board view**: columns or swimlanes. Drag cards and sub-tasks to change status.
- **Timeline**: a Gantt chart. Tickets and epics have a start and a due date. Drag a bar to move it, drag its right edge to resize it. Tickets can depend on each other. Move one and everything after it moves too.
- **Epics**: filter by epic, create an epic, drag a ticket onto an epic.
- **Settings**: under the user icon, top right. Add, rename, reorder and delete board columns. Pick if tickets open in a sidebar or a popup, the order of comments, and the theme.
- **Dark mode**: Light, Dark, or the same as the computer. Also under the user icon.
- **Create**: inline under each list, with the Create button, or with the `C` key.

Keys: `C` create, `E` show or hide epics, `Esc` close.

Data is saved in the browser (localStorage). Use **Settings > Reset demo data** to start over.

## Desktop app

`app/` holds the Electron app: the same screens in a real window, with tests. GitHub builds the Windows installer. See `app/README.md`.

## For AI agents

- `llms.txt`: how Planner works and how ticket files are written, as user stories in Markdown.
- `AGENTS.md`: a short pointer to `llms.txt` and a very short rule list. The AI owns that list: it decides when a rule is worth adding, and each one costs $1.

## Design

The design boards, style guide and components are in `design/`. See `design/README.md`.

Files of the mockup:

- `mockups/index.html`: the page
- `mockups/planner.css`: the styles
- `mockups/planner.js`: the data and all behaviour
