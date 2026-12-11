# Planner design boards

These are the source files of the Planner design canvas made in Claude.

- `canvas.json`: the layout of the canvas. Which board sits where, and the sticky notes.
- `Main.dc.html`: Backlog page with the Board list and the Backlog list.
- `Ticket.dc.html`: a ticket open in the split view.
- `Board.dc.html`: Board view with columns and swimlanes.
- `Create.dc.html`: the Create ticket popup.
- `Settings.dc.html`: Board settings for the columns.
- `Detail.dc.html`: the full ticket screen.
- `StyleGuide.dc.html`: colours, type, spacing, corners, shadows and rules.
- `Components.dc.html`: every building block.
- `Header.dc.html` and `Comment.dc.html`: shared parts the screens load.

The `.dc.html` files need the Claude design canvas to draw. They do not open on their own in a browser. For something you can click through in a browser, use `../mockups/index.html`.

The timeline is only in the mockup. It has no design board yet.
