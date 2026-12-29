# Icons, JSON, Tables, Alignment Guides, Nested Boundaries, GitHub Pages
Status: 7 Documenting | done, except the first deploy, which needs a public repository

Extends [diagram-editor.md](diagram-editor.md). Requirement IDs continue from there.

## Requirements

### Problem
Boxes alone cannot show what a message contains, how data is stored, or which network sits inside which.
Lining shapes up by eye is slow.

### Functional

**New palette items**
- R25: The palette also offers Icon, JSON and Table. All three can be moved, resized, connected, copied, deleted, undone and exported like other shapes.

**Icon**
- R26: Given the Icon item is dropped on the canvas, then a searchable dialog opens, and the chosen icon appears where it was dropped, 4 x 4 grid steps large and without a box around it. Closing the dialog adds nothing. Text under the icon is optional and empty at first; adding or removing it leaves the picture as it is.
- R27: Given a selected icon, when the user opens the icon picker and types, then matching icons from a built-in set of almost 200, including logos of common technologies, are listed, and choosing one replaces the icon. "No icons found" shows when nothing matches.

**JSON**
- R28: Given a JSON block, then it shows a title and its text in a fixed-width font, with line breaks and indentation kept.
- R29: Given a JSON block, when it is double-clicked, then its title and text are editable. Enter adds a line, Tab indents, Escape cancels, and Save, Ctrl/Cmd+Enter or clicking away saves.
- R30: Given valid JSON is saved, then it is formatted with 2-space indentation. Given invalid JSON, then the text is kept exactly as typed and the editor shows what is wrong. The block is never blocked from saving, so shortened examples such as `{ "id": 1, ... }` work.

**Table**
- R31: Given a table, then it shows its name and one row per column: key marker (PK, FK, both or none), column name and type.
- R32: Given a table, when it is double-clicked, then the name can be edited, and columns can be added, edited, reordered and removed. Escape cancels; Save, Ctrl/Cmd+Enter or clicking away saves the whole edit as one undo step.
- R33: Given a column without a name, when the table is saved, then that column is dropped.

**JSON and table size**
- R34: Given saved content that no longer fits, then the block grows to show all of it, up to 60 lines or columns. Beyond that, or when the user makes it smaller, the last visible line says how many more there are. It grows up to 600 px wide; longer lines end in "…" until the user widens it.

**Alignment guides**
- R35: Given a node is dragged, when its left, centre or right, or its top, middle or bottom, comes within 5 screen pixels of the same line of another node on screen, then it snaps to that line and a guide is drawn through both. Guides disappear on drop.
- R36: Given several nodes are dragged together, then the box around all of them is aligned. Nodes being dragged are never aligned to each other.
- R37: A guide takes priority over the grid. Given Alt/Option is held, then neither guides nor grid apply.

**Nested boundaries**
- R38: Given an attached boundary, when it is moved, then the boundaries inside it move too, together with everything inside them, at any depth.
- R39: Given a boundary inside another, when the inner one is dragged, then it moves alone or with its contents, depending on its own attach button. The outer one stays.
- R40: A boundary is inside another only when it fits entirely within it. A boundary is never inside itself or inside something it contains. Inner boundaries are drawn above outer ones.
- R41: Given a boundary is deleted, then the boundaries and nodes inside stay in place and join the next attached boundary around them, if any.

**Existing work**
- R42: Given a diagram or backup file from the current version, when it is opened, then it looks as before. A boundary that lies within an attached one now moves with it (R38).

**Online version**
- R43: Given a commit on `main` whose CI checks all pass, then the app is published at https://ashwindmk.github.io/system-designer/. A failed check publishes nothing. While the repository is private, publishing is skipped without failing CI.
- R44: The README links to the online version and still explains how to run the app locally.
- R45: Given a tab still running an older version, when a diagram was saved by a newer one, then the old tab asks the user to reload instead of opening it wrongly.

### Non-functional
- N1 still holds: 200 nodes and 300 arrows at 50 fps or better while dragging a node, now with guides on.
- N3 and N4 still hold, including keyboard use of the icon picker and both editors.
- N5: The icon set adds at most 75 kB (compressed) to the first load. Raised from 40 kB when logos were added.

### Assumptions
- Symbols come from Lucide, the open-source set (ISC licence) the app already uses, and keep one colour, matching the theme.
- Logos come from the CC0 collection gilbarbara/logos and keep their own colours. Those with dark parts get a light tile on the dark canvas.
- Arrows connect to whole tables, not to single rows.
- Text and Boundary cannot be turned into other types; there is no "change type" feature.
- Resizing does not show guides.

### Out of scope
Changing the icon of existing shapes, uploading icons, colour highlighting in JSON,
indexes and constraints in tables, plain grids, equal-spacing guides, importing SQL.

## High-Level Design

### Approach
| Question | Chosen | Rejected |
|---|---|---|
| D8: Where do icon name, JSON text and table columns live? | On the node, as a union of node types, so a table without columns cannot exist in the code | Optional fields on every node: allows impossible combinations. Encoding them in the label: breaks editing and search |
| D9: How do guides hook into dragging? | React Flow reports raw positions during a drag; our own pure function snaps them | React Flow's built-in grid: it rounds first, so a guide between grid lines is missed |
| D10: Where are tables and JSON edited? | In a dialog | On the canvas: too small to use when zoomed out |
| D11: How is JSON tidied? | By changing only the spacing between its parts | `JSON.parse` then `JSON.stringify`: silently changes large numbers, `1.0` and repeated keys |
| D12: How do boundaries nest? | `boundaryId` may also be set on a boundary. An outer boundary must be strictly larger, so a loop cannot form | A separate tree: a second source of truth |
| D13: How is the site published? | GitHub's own Pages actions, as a last job in the existing CI | A `gh-pages` branch: build output in the repository history |

D9 and the size of the icon set were tried in a throwaway copy. Snapping works in Chromium, Firefox and WebKit; 107 symbols add about 12 kB compressed; the 85 logos added later bring the total to about 70 kB.

### Components
| Component | Layer | Responsibility | Requirements |
|---|---|---|---|
| `model/diagram.ts`, `model/nodeTypes.ts`, `model/iconNames.ts` | domain | Node union, new types, icon names | R25, R26, R28, R31 |
| `edit/boundaries.ts`, `edit/nodes.ts`, `edit/arrows.ts` | domain | Nested membership, moving at any depth | R38-R41 |
| `edit/details.ts` | domain | Change icon, JSON and table contents | R27, R29, R32-R34 |
| `edit/formatJson.ts` | domain | Tidy valid JSON, explain invalid JSON | R30 |
| `schema.ts`, `backup/`, `repository/` | data | Format version 3, validation, upgrade | R42, R45 |
| `shapes/` | ui | Draw the new shapes; size that fits their content | R26, R28, R31, R34 |
| `canvas/alignDrag.ts`, `canvas/GuideLines.tsx` | ui | Snap a drag and draw its guides | R35-R37 |
| `editor/IconPicker.tsx`, `editor/TableDialog.tsx`, `editor/JsonDialog.tsx` | ui | Editing dialogs | R27, R29, R30, R32 |
| `.github/workflows/ci.yml` | | Publish after all checks pass | R43 |

Dependencies still point inward, no library is added, and there is no new external service at run time. If publishing fails, the previous version stays online.

## Low-Level Design

### Model
```ts
interface NodeBase extends Rect {
  readonly id: NodeId;
  readonly label: string;                 // icon label, JSON title, table name
  readonly attached: boolean;             // as before: true only for boundaries
  readonly boundaryId: NodeId | null;     // now also allowed on boundaries
}
type PlainType = Exclude<NodeType, 'icon' | 'json' | 'table'>;
type DiagramNode =
  | (NodeBase & { readonly type: PlainType })
  | (NodeBase & { readonly type: 'icon'; readonly icon: IconName })
  | (NodeBase & { readonly type: 'json'; readonly text: string })            // up to 20,000 characters
  | (NodeBase & { readonly type: 'table'; readonly columns: readonly Column[] });  // up to 200

type ColumnKey = 'none' | 'primary' | 'foreign' | 'both';
interface Column { readonly name: string; readonly dataType: string; readonly key: ColumnKey }  // text up to 100
```
`ICON_NAMES` is a closed list in the domain: symbols, then logos. `SYMBOL_SET`, `LOGO_SET` and `LOGO_ART` in `ui/shapes` fail to compile when an entry is missing. `LOGO_ART` is generated by `scripts/importLogos.mjs` as plain data, so no markup is injected; the script refuses tags other than drawing ones, and outside links. Adding an icon later raises the format version.

| Type | Starts as | Size | Minimum |
|---|---|---|---|
| Icon | Chosen in the dialog, no text | 40 x 40 | 40 x 40 |
| JSON | "Payload", `{ "id": 1 }` tidied | 240 x 100 | 120 x 60 |
| Table | "table_name", one `id` column of type `uuid`, PK | 240 x 60 | 120 x 60 |

### Edits
```ts
setIcon(c: DiagramContent, id: NodeId, icon: IconName): DiagramContent
setIconLabel(c: DiagramContent, id: NodeId, label: string, fittingSize: FittingSize): DiagramContent
setJson(c: DiagramContent, id: NodeId, next: { label: string; text: string }, fittingSize: FittingSize): DiagramContent
setTable(c: DiagramContent, id: NodeId, next: { label: string; columns: readonly Column[] }, fittingSize: FittingSize): DiagramContent
formatJson(text: string): { readonly text: string; readonly problem: string | null }
```
- As with every edit, an unknown ID, the wrong type or an unchanged value returns the same object.
- `FittingSize` is `(node: DiagramNode, before: DiagramNode) => Size`: the size that shows all content. Tables and JSON grow to it and never shrink by themselves. An icon takes exactly that size, which keeps the picture as large as in `before`. Measuring text belongs to `ui/shapes`, so `EditorViewModel` receives the function through its constructor.
- `formatJson` checks with `JSON.parse`, then rewrites only the whitespace outside strings. Invalid text, and text that would pass 20,000 characters once tidied, is returned as typed.

### Nested boundaries
- `isInside(outer, node)`: a boundary must fit entirely within `outer` and have a smaller area; any other node needs its centre within, as before.
- `assignBoundaries` gives each chosen node, now including boundaries, to the smallest attached boundary it is inside.
- `withContents` follows `boundaryId` to any depth, so moving and copying include everything.
- `remove` and detaching hand released nodes to the next attached boundary around them.
- Moving still captures nothing it passes over, and moved contents keep their boundary.
- Arrows cannot join a boundary to anything inside it, including another boundary.
- Canvas and export draw boundaries from largest to smallest. This also gives React Flow parents before children. `liveRects` and `toMove` follow parents to any depth.

### Alignment guides
```ts
interface Guide { readonly axis: 'x' | 'y'; readonly at: number; readonly from: number; readonly to: number }
alignDrag(moving: Rect, others: readonly Rect[], options: { tolerance: number; free: boolean }):
  { readonly delta: Point; readonly guides: readonly Guide[] }
```
- `moving` is the box around everything dragged. `others` are the nodes on screen that are not moving, directly or with a boundary. `tolerance` is 5 / zoom.
- Each axis is separate: the closest matching line wins; a tie goes to the nearer node. Without a match, the axis snaps to the grid. With `free` (Alt/Option), positions are only rounded to whole pixels.
- React Flow's own grid is off during a drag, and stays on for resizing and arrow keys.
- On drop, React Flow reports the unsnapped position again. The canvas aligns it the same way, which gives the position last shown.
- Guides are drawn above everything in the diagram's coordinates, one screen pixel wide, and are canvas state only: never saved or exported.

### Drawing
- `MeasureText` takes an optional font: normal (default), bold or fixed-width. Only system fonts are used, as before.
- JSON keeps indentation by drawing leading spaces as non-breaking spaces, which SVG viewers do not collapse. A tab counts as two spaces.
- When not everything fits, the last line reads "+ 12 more".

### Editing dialogs
- The existing `Modal` gains an optional `onSave`, called by pressing outside it or by Ctrl/Cmd+Enter. Escape and the close button cancel.
- Double-click, or "Edit contents" in the toolbar, opens the JSON or table dialog; other types keep the label field.
- Adding an icon sets `iconSpot` in `EditorViewModel`, which opens the picker; `addIcon` then adds it as one undo step. A selected icon shows "Change icon" in the toolbar, which opens the same picker: a search field and a grid of buttons, reachable by Tab, each named after its icon.
- Table rows have fields for name, type and key, plus Move up, Move down and Remove buttons, so no dragging is needed.
- The JSON dialog says while typing whether the text is valid, and what is wrong if not. Tab indents, so Shift+Tab is the way out of the field by keyboard; the dialog says so.
- One save is one undo step.

### Format version 3
- Version 1 and 2 content is upgraded when loaded: only the membership of boundaries is recalculated, giving R38 to older diagrams.
- Backup files are checked for the new fields and limits. A `boundaryId` must name an attached boundary, and following it must never loop.
- The database itself does not change. `load` returns a new `newerVersion` error for content above version 3. The session then reports `outdated`: saving pauses, and the app offers a reload, or keeping changes as a copy.
- Rollback: older code cannot read version 3 diagrams, so a problem is fixed forward. No earlier version was published.

### Publishing
- `ci.yml` gains a `publish` job that needs `check` and `ui`. It runs only on `main` in a public repository, and is the only job with `pages: write` and `id-token: write`.
- Actions stay pinned to commits. Asset paths are already relative, so the `/system-designer/` sub-folder needs no change.
- Once, by hand, after making the repository public: Settings > Pages > Source: GitHub Actions, then Actions > CI > Run workflow.

### Tests
| Requirement | Unit | UI |
|---|---|---|
| R25 | Added, copied and drawn; backup round trip | Drop, connect and export each new type |
| R26, R27 | `setIcon`; every name has an icon; search | Search, choose, undo; nothing found; keyboard only |
| R28-R30 | `formatJson`: spacing, large numbers, repeated keys, escapes, invalid text | Edit, save, cancel, invalid text kept |
| R31-R33 | `setTable`; unnamed columns dropped | Add, reorder and remove columns; one undo |
| R34 | `fittingSize`, "+ n more" | Block grows after saving |
| R35-R37 | `alignDrag`: each line, ties, tolerance by zoom, group, free | Guide appears and goes; the drop lands on the line |
| R38-R41 | Three levels: move, copy, delete, detach, resize; equal sizes never loop | Move the outer, then the inner boundary |
| R42, R45 | Version 1, 2 and newer content; loop in a file refused | Reload message |
| R43, R44 | | Build served from a sub-folder; first real deploy checked by hand |
| N1, N5 | | Speed test with guides on; bundle size compared |

### Tasks
Each is one commit that leaves every check green, and can be tried before the next.
- T1: Format version 3 and nested boundaries → verify: unit tests for R38-R42, UI nesting test
- T2: Alignment guides → verify: `alignDrag` tests, UI tests in three engines, speed test
- T3: Icons and picker → verify: unit and UI tests, bundle size
- T4: Tables, with fitting size → verify: unit and UI tests, exported image viewed
- T5: JSON blocks → verify: unit and UI tests, exported image viewed
- T6: Reload message, Pages job, README → verify: tests, build served from `/system-designer/`, CI green with deploy skipped while private

## Traceability
| Requirement | Code | Test |
|---|---|---|
| R25-R27 | `domain/edit/details.ts`, `domain/model/iconNames.ts`, `ui/shapes/iconSet.ts`, `ui/shapes/logoSet.ts`, `ui/shapes/IconShape.tsx`, `ui/editor/IconPicker.tsx` | `edit.test.ts`, `EditorViewModel.test.ts`, `shapes.test.tsx`, `editor.spec.ts`, `quality.spec.ts` |
| R28-R30 | `domain/edit/formatJson.ts`, `domain/edit/details.ts`, `ui/shapes/CodeShape.tsx`, `ui/editor/CodeDialog.tsx` | `formatJson.test.ts`, `edit.test.ts`, `contentBlock.test.tsx`, `editor.spec.ts` |
| R31-R34 | `domain/edit/details.ts`, `ui/shapes/TableShape.tsx`, `ui/shapes/contentBlock.ts`, `ui/editor/TableDialog.tsx` | `edit.test.ts`, `contentBlock.test.tsx`, `editor.spec.ts`, `quality.spec.ts` |
| R35-R37 | `ui/canvas/alignDrag.ts`, `ui/canvas/GuideLines.tsx`, `ui/canvas/DiagramCanvas.tsx` | `alignDrag.test.ts`, `editor.spec.ts`, `speed.spec.ts` |
| R38-R41 | `domain/edit/boundaries.ts`, `domain/edit/nodes.ts`, `ui/canvas/projection.ts` | `edit.test.ts`, `projection.test.ts`, `editor.spec.ts` |
| R43, R44 | `.github/workflows/ci.yml`, `README.md` | Build tried from `/system-designer/`; first deploy still to be checked |
| R45 | `data/repository/`, `ui/editor/DocumentSession.ts`, `ui/editor/SaveNotice.tsx` | `DiagramRepositoryIndexedDb.test.ts`, `savingAndSwitching.test.ts`, `storage.spec.ts` |
| R42 | `data/schema.ts`, `data/backup/`, `data/repository/` | `BackupCodecJson.test.ts`, `DiagramRepositoryIndexedDb.test.ts` |
