---
name: design-canvas
description: "Only when explicitly invoked, start or resume a local HTML canvas of design iterations. After activation, keep adding finished visual alternatives and flows to that exploration through follow-up turns."
disable-model-invocation: true
---

# Design Canvas

Use the user's existing design workflow and tools. This skill records outcomes and leaves the medium and aesthetic to the brief. During an active exploration, capture each completed visual iteration without another invocation. Skip debugging shots, work in progress and nonvisual changes. Honor explicit requests to capture or skip a state. Stop collecting when the user finishes, switches tasks or moves to implementation. In a new conversation, resume on explicit invocation.

## Start or resume

- Work in the project's `.design/<exploration-slug>/`. Check for existing boards first. Match by title or slug, asking only if the target is ambiguous. A different topic gets a separate folder. Keep generated boards local and never publish them as part of this workflow.
- Use the bundled zero-dependency Node helper `scripts/canvas.mjs` (in **this skill's directory**) whenever Node 18+ is available:
  - New board: `node <skill-dir>/scripts/canvas.mjs init .design/<slug> --title "<Title>"` (creates `screenshots/`, copies `template.html` to `canvas.html`, initializes `data.js`, and adds `.design/` via `git rev-parse --git-path info/exclude`, which works in both standard repos and git worktrees).
  - Add round: pipe a round JSON object into `node <skill-dir>/scripts/canvas.mjs add-round .design/<slug> --dpr <scale>` (auto-assigns missing IDs, reads logical dimensions from image headers when omitted, validates paths/files/ratios, and writes `data.js` atomically).
  - Validate or upgrade: `validate .design/<slug>` checks syntax, IDs, files, and oversized captures; `upgrade .design/<slug>` refreshes `canvas.html` without touching data.
- If Node is unavailable, copy `template.html` verbatim to `canvas.html`, keep `data.js` as a single `window.board = <strict JSON>;` assignment, and add `.design/` to `git rev-parse --git-path info/exclude`.
- For an existing board read `data.js` as data, never execute it. Resolve references like `01B` against the actual images. For a refinement, inspect the referenced frames and relevant source before designing. Historical screenshots represent past appearances, not recoverable app versions.

## Record one round per review

Capture all alternatives from one request in the same round. Use original generated images directly, or capture the rendered result from the actual browser, simulator or device. Settle fonts and assets. Match viewport, data, state, scroll and theme across alternatives unless intentionally varying them. Check the captures. If capture is unavailable explain what is missing instead of inventing an image.

Capture the scope under review. For focused refinements capture the relevant section or component. For website audits and broad explorations, capture one full-page image per viewport size by default, without duplicate first-viewport captures. Keep the intended browser viewport, scroll through the page to load deferred content, then return to the top and let the layout settle. Use full-page capture and record the full document height in CSS pixels. Check the top, middle and bottom for blank content, repeated sticky elements or clipping. For infinite feeds use a consistent finite cutoff and note it. Honor requests for a component, viewport or specific scroll state instead. If a full capture fails, disclose the missing extent.

Save unique local images such as `screenshots/02A-1.webp` or `.jpg` (prefer JPEG/WebP over large uncompressed PNGs on multi-round full-page audits, and keep pixel heights under 16,384 px using 1× or 2× scale when pages are very tall). Record **logical** width and height (a 1170 × 2532 capture at 3× is 390 × 844); `add-round --dpr` computes this automatically from image headers if omitted. Put flow screens in reading order within one variant. Preserve small standalone interactive HTML files in `prototypes/` under unique names; local prototype links may include `#state` or `?query` (for example `prototypes/02B.html#full`), and individual screens may set their own `prototype` override. Optionally link a running app with an HTTP(S) URL without secrets. Never copy an entire app or overwrite earlier files.

## Arrange groups

- Follow the primary user journey, preserving the site's content order. Place secondary pages and exceptional states last. A site audit can be round 01. Continue the same board when exploring a redesign, without automatically repeating the original.
- Each entry in `variants` is one independent group. For responsive work, group by page or design direction. Put Desktop and Mobile in the same `screens` array in that order with a shared ID. For example, "01B mobile" refers to the Mobile screen in group 01B. Keep names short. The viewer supplies slashes in **01B** / Homepage / Mobile. Omit middle dots, redundant dimensions and repeated group names.
- Groups continue horizontally without wrapping. Only for a requested row break set `"newRow": true` on the group starting the next row.

## Data format

`data.js` uses a single assignment with strict JSON after the prefix—no comments, trailing commas, imports or other code:

```js
window.board = {
  "title": "Onboarding",
  "rounds": [
    {
      "title": "Initial directions",
      "basedOn": ["01A"],
      "variants": [
        {"id": "01A", "name": "Compact", "screens": [
          {"src": "screenshots/01A.png", "width": 390, "height": 844}
        ]},
        {"id": "01B", "name": "Guided", "prototype": "prototypes/01B.html#guided", "screens": [
          {"src": "screenshots/01B-1.png", "width": 390, "height": 844, "name": "Welcome"},
          {"src": "screenshots/01B-2.png", "width": 390, "height": 844, "name": "Choose interests"}
        ]}
      ]
    }
  ]
};
```

Number rounds by array position starting at `01` and variants starting at `A` (`02A`, `02B`, …). Optionally include `"basedOn": ["01B", "01C"]` on a round to show clickable lineage in the viewer. Keep earlier IDs stable and store relative paths using forward slashes.

Before handoff, run `validate` (or parse the JSON portion without evaluating JavaScript and verify unique IDs, positive dimensions, and local files). Report new IDs and link the local `canvas.html` (optionally with `#r2` or `#02A`). For an open board suggest refreshing. Keep feedback and decisions in chat.
