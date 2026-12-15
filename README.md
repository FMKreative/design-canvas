# Design Canvas

Keep design iterations side by side while you work with a coding agent. Each exploration gets a local HTML file. Open it in a browser, compare the screens, and ask for the next round by ID.

![Cairn onboarding, round two. Three directions share the same canvas.](example/preview.jpg)

## Try the example

[Download the repository](https://github.com/FMKreative/design-canvas/archive/refs/heads/main.zip), unzip it, and open [example/canvas.html](example/canvas.html) in a browser. Keep the whole example folder together. The board starts on the newest round. Press ↑ to see the two original flows, then ↓ to return. Use **Open ↗** above 02B to try its prototype.

Viewing works offline with no build, server, or package install.

## Install the skill

Give your agent this prompt.

> Install the design-canvas skill from https://github.com/FMKreative/design-canvas by copying the design-canvas subfolder into my personal skills directory. Keep invocation explicit.

For a manual Codex install, copy the inner [design-canvas](design-canvas/) folder into `~/.codex/skills/` or your custom Codex skills directory. Start a new session. With another agent, point it at [SKILL.md](design-canvas/SKILL.md) and keep the template beside that file. Skill discovery and screenshot capabilities vary by agent.

## Work in rounds

> $design-canvas Explore three onboarding directions for a hiking app.

Open the returned canvas file. Review the first row, then continue in the same conversation.

> Keep the typography of 01B. Try two layouts with a larger illustration.

Refresh the tab to see 02A and 02B. Earlier rounds keep their own images. To resume in a new conversation, invoke the skill and name the exploration.

## Navigate

| Action | Gesture or key |
| --- | --- |
| Pan | Drag or scroll with two fingers |
| Zoom | Pinch, Ctrl + scroll, or + / − |
| Previous or next round | ↑ / ↓ |
| Step through the round | ← / → |
| Fit all rounds | 1 |
| Zoom to a frame | Double-click it |
| Return to the current round | Esc or 2 |
| View at 100% | 0 or click the zoom percentage |

## Layout

A round reads left to right. New rounds appear below it. For a responsive audit, each page gets one ID shared by its desktop and mobile captures. Ask for “01B mobile” to refine just that screen. Continue the audit with a design exploration on the same board.

The canvas leaves 100 px between related frames, 400 px between groups, 200 px plus label space between explicit rows, and 1,000 px between rounds. Wide rounds open at the left with about three desktop screens or two desktop/mobile pairs in view on a typical laptop. Pan horizontally for the rest.

## Long pages

Website audits and broad explorations default to one full-page image per viewport size. Long pages open at the top at up to 100% zoom. Pan down to compare sections across variants. Press **1** for the full overview, then **Esc** to return to the current round. For focused refinements the agent can capture just the relevant section or component.

Existing boards keep their own viewer. To update one, replace only its `canvas.html` with a copy of [template.html](design-canvas/template.html). Keep the board data and captures in place.

## What gets saved

Each `.design/<exploration>/` folder holds a copy of the viewer, a small `data.js` file, screenshots, and optional HTML prototypes. The agent appends rounds to the data file. Each image has logical dimensions so a 3× capture fits the same space as a 1× capture. A group can contain a single image, responsive sizes, or a sequence of flow screens.

A board preserves what a design looked like. Standalone prototypes can travel with the folder. Links to a running project may change or stop working. Keep private boards out of version control and only open boards you trust, since the viewer loads local JavaScript. The viewer itself makes no external requests. Your agent and linked prototypes may use online services.
