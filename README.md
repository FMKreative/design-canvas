# Design Canvas

Keep design iterations side by side while you work with a coding agent. Each exploration gets a local HTML file. Open it in a browser, compare the screens, and ask for the next round by ID.

![Cairn onboarding, round two. Three directions share the same canvas.](example/preview.jpg)

## Try the example

[Download the repository](https://github.com/FMKreative/design-canvas/archive/refs/heads/main.zip), unzip it, and open [example/canvas.html](example/canvas.html) in a browser. Keep the whole example folder together. The board starts on the newest round. Press ↑ to see the two original flows, click `01A` or `01B` in the round lineage to jump straight to them, or click any ID badge to copy it. Use **Open ↗** above 02A, 02B, or 02C to try their interactive prototypes.

Viewing works offline with no build, server, or package install.

## Install the skill

Copy the inner [design-canvas](design-canvas/) folder (keeping `SKILL.md`, `template.html`, `scripts/canvas.mjs`, and `agents/openai.yaml` together) into your agent's skills directory, or ask your agent:

> Install the design-canvas skill from https://github.com/FMKreative/design-canvas by copying the design-canvas subfolder into my personal skills directory. Keep invocation explicit.

Common skill locations:

| Agent | Skills directory | Explicit invocation |
| --- | --- | --- |
| Codex | `~/.codex/skills/design-canvas/` | `$design-canvas ...` |
| Claude Code | `~/.claude/skills/design-canvas/` | `/design-canvas ...` |
| Cursor | `~/.cursor/skills/design-canvas/` | `/design-canvas ...` |
| Antigravity / T3 Code | Configured personal or project skills dir | `/design-canvas ...` or mention the skill |

Start a new session after installing. The optional helper script (`scripts/canvas.mjs`) uses Node.js 18+ built-ins with zero dependencies; viewing a board requires only a browser.

## Work in rounds

> Use design-canvas to explore three onboarding directions for a hiking app.

Open the returned canvas file. Review the first row, click any ID to copy it, and continue in the same conversation.

> Keep the typography of 01B. Try two layouts with a larger illustration.

Refresh the tab to see 02A and 02B. Earlier rounds keep their own images. To resume in a new conversation, invoke the skill and name the exploration.

## Navigate

| Action | Gesture or key |
| --- | --- |
| Pan | Drag, two-finger scroll, or Shift + scroll (horizontal) |
| Zoom | Pinch, Ctrl/Cmd + scroll, or + / − |
| Previous or next round | ↑ / ↓ |
| Step through the round | ← / → |
| Fit all rounds | 1 |
| Zoom to a frame | Double-click or double-tap it |
| Return to the current round | Esc or 2 |
| View at 100% | 0 or click the zoom percentage |
| Copy frame ID | Click the ID badge (e.g. `01B`) |
| Light / dark canvas | T or click the theme button |

Deep-link to a specific view with URL hashes such as `canvas.html#02B`, `canvas.html#01B/mobile`, `canvas.html#r2`, or `canvas.html#all`.

## Layout

A round reads left to right. New rounds appear below it. For a responsive audit, each page gets one ID shared by its desktop and mobile captures. Ask for “01B mobile” to refine just that screen. Continue the audit with a design exploration on the same board.

The canvas leaves 100 px between related frames, 400 px between groups, 200 px plus label space between explicit rows, and 1,000 px between rounds. Wide rounds open at the left with about three desktop screens or two desktop/mobile pairs in view on a typical laptop. Pan horizontally for the rest.

## Long pages & large boards

Website audits and broad explorations default to one full-page image per viewport size. Long pages open at the top at up to 100% zoom with tight heading alignment. Pan down to compare sections across variants. Press **1** for the full overview, then **Esc** to return to the current round.

For 5+ round explorations with tall captures, the viewer automatically mounts nearby frames and unloads far-offscreen bitmaps to keep browser memory flat. Existing boards keep their own viewer—run `node design-canvas/scripts/canvas.mjs upgrade <board-dir>` (or replace `canvas.html` with [template.html](design-canvas/template.html)) to update one while keeping data and captures intact.

## What gets saved

Each `.design/<exploration>/` folder holds a copy of the viewer, a small `data.js` file, screenshots, and optional HTML prototypes. Each image has logical dimensions so a 3× capture fits the same space as a 1× capture. A group can contain a single image, responsive sizes, or a sequence of flow screens. Local prototype links may include `#state` or `?query`, and individual screens can override the group prototype.

A board preserves what a design looked like. Standalone prototypes can travel with the folder. Links to a running project may change or stop working. Keep private boards out of version control (the helper excludes `.design/` locally, including in git worktrees) and only open boards you trust, since the viewer loads local JavaScript. The viewer itself makes no external requests. Your agent and linked prototypes may use online services.
