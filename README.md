# Design Canvas

Compare your coding agent’s designs side by side in a local HTML file. Each round gets a new row, so you can revisit earlier versions and ask for changes by ID.

![Three onboarding designs for Cairn in the second round](example/preview.jpg)

## Try the example

[Download the ZIP](https://github.com/FMKreative/design-canvas/archive/refs/heads/main.zip), unzip it, and open `example/canvas.html` in your browser. It works offline without a build or server.

Press ↑ to see the first round or click **Open ↗** above a second-round design to try its prototype.

## Install

Send this prompt to your coding agent.

> Copy the `design-canvas` subfolder from https://github.com/FMKreative/design-canvas into my personal skills directory. Keep invocation explicit.

Or install manually by copying the [design-canvas folder](design-canvas/) into your agent’s skills directory.

| Agent | Install to | Invoke with |
| --- | --- | --- |
| Codex | `~/.codex/skills/design-canvas/` | `$design-canvas` |
| Claude Code | `~/.claude/skills/design-canvas/` | `/design-canvas` |
| Cursor | `~/.cursor/skills/design-canvas/` | `/design-canvas` |
| Antigravity / T3 Code | Your configured skills directory | `/design-canvas` or mention the skill |

The optional [helper script](design-canvas/scripts/canvas.mjs) requires Node.js 18+.

## Start a design round

Start a new session after installation. In Codex, try this prompt.

> $design-canvas Explore three onboarding designs for a hiking app.

Open the canvas and click a design’s ID to copy it. In the same chat, ask for changes.

> Keep the typography from 01B. Try two layouts with a larger illustration.

Refresh the browser to compare `02A` and `02B` with the originals. To resume in a new chat, invoke the skill and name the exploration.

**Shortcuts** · ← → move between designs · ↑ ↓ switch rounds · `1` shows all rounds · `Esc` returns to the current round

## Save and move boards

Each `.design/<exploration>/` folder contains the viewer, data, screenshots, and any local prototypes. Copy the whole folder to move a board. Links to a running app still need that app.

Keep private boards out of version control. Only open boards you trust because they run local JavaScript.
