# System Designer: Low-Level Design

Requirement IDs (R1, N1) refer to the [requirements](specs/diagram-editor.md). Icons, tables, guides, nested boundaries and publishing are designed in [richer-diagrams.md](specs/richer-diagrams.md); requirements, plain shapes, lines, code and images in [more-tools.md](specs/more-tools.md); code highlighting in [code-highlighting.md](specs/code-highlighting.md). Decision IDs (D1) refer to the [high-level design](high-level-design.md).

## Source layout
```text
src/
├── domain/
│   ├── model/        diagram.ts, nodeTypes.ts, tools.ts, languages.ts, iconNames.ts, result.ts
│   ├── edit/         nodes.ts, details.ts, formatJson.ts, arrows.ts, lines.ts, lineEnds.ts, boundaries.ts, clipboard.ts
│   ├── history/      history.ts
│   └── ports/        DiagramRepository.ts, BackupCodec.ts, ImageEncoder.ts, ImageImporter.ts, SettingsStore.ts
├── data/
│   ├── repository/   DiagramRepositoryIndexedDb.ts
│   ├── backup/       BackupCodecJson.ts
│   ├── image/        ImageEncoderBrowser.ts, ImageImporterBrowser.ts
│   ├── settings/     SettingsStoreLocal.ts
│   └── schema.ts     format version and upgrades
├── ui/
│   ├── App.tsx       joins the screens
│   ├── canvas/       the only place that imports React Flow
│   ├── shapes/       SVG drawing, outlines, arrow routing, text wrapping, SVG export
│   ├── editor/       EditorViewModel, ToolListViewModel, DocumentSession, toolbar, palette, save warnings
│   ├── library/      LibraryViewModel, diagram list
│   ├── export/       ExportViewModel, export dialog
│   └── theme/        ThemeViewModel
├── di/               container.ts
└── main.tsx
tests/e2e/            Playwright
```
Unit tests sit beside the file they test (`history.test.ts`).

## Domain types
```ts
type NodeId = string;
type ArrowId = string;
type DiagramId = string;

type NodeType =
  | 'client' | 'service' | 'database' | 'distributedDatabase' | 'cache' | 'distributedCache'
  | 'queue' | 'loadBalancer' | 'cdn' | 'proxy' | 'reverseProxy'
  | 'objectStorage' | 'externalSystem' | 'table' | 'format' | 'code' | 'mermaid' | 'requirements'
  | 'box' | 'round' | 'cloud' | 'text' | 'boundary' | 'icon' | 'image';

interface Point { readonly x: number; readonly y: number }
interface Rect extends Point { readonly width: number; readonly height: number }

interface NodeBase extends Rect {           // absolute canvas position (D2)
  readonly id: NodeId;
  readonly label: string;
  readonly attached: boolean;               // boundary carries the nodes inside; false for other types
  readonly boundaryId: NodeId | null;       // the attached boundary carrying this node, if any
}
// DiagramNode is a union by `type`; types with contents of their own add fields (D8).

interface Arrow {
  readonly id: ArrowId;
  readonly source: NodeId;
  readonly target: NodeId;
  readonly label: string;
  readonly line: 'solid' | 'dashed';
  readonly direction: 'oneWay' | 'twoWay';
}

interface DiagramContent {
  readonly nodes: readonly DiagramNode[];
  readonly arrows: readonly Arrow[];
  readonly lines: readonly Line[];          // see more-tools.md
}

type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };
```
`nodeTypes.ts` holds the default label, default size and minimum size for each `NodeType`. The grid is 10 px.

## Edit rules
Pure functions. An edit that is not allowed, names an unknown ID or changes nothing returns the **same object**, so History records nothing.

```ts
addNode(c: DiagramContent, node: { id: NodeId; type: NodeType; at: Point }): DiagramContent
moveNodes(c: DiagramContent, ids: ReadonlySet<NodeId | LineId>, delta: Point): DiagramContent
resizeNode(c: DiagramContent, id: NodeId, rect: Rect): DiagramContent
setLabel(c: DiagramContent, id: NodeId | ArrowId | LineId, label: string): DiagramContent
canConnect(c: DiagramContent, source: NodeId, target: NodeId): boolean
setAttached(c: DiagramContent, id: NodeId, attached: boolean): DiagramContent
connect(c: DiagramContent, arrow: { id: ArrowId; source: NodeId; target: NodeId }): DiagramContent
styleArrow(c: DiagramContent, id: ArrowId, style: Partial<Pick<Arrow, 'line' | 'direction'>>): DiagramContent
remove(c: DiagramContent, ids: ReadonlySet<NodeId | ArrowId | LineId>): DiagramContent
copy(c: DiagramContent, ids: ReadonlySet<NodeId | LineId>): DiagramContent
paste(c: DiagramContent, clip: DiagramContent, offset: Point, newId: () => string): { content: DiagramContent; pasted: ReadonlySet<NodeId | LineId> }
```

**Connecting.** Not allowed: a node to itself, to or from Text, a node to a boundary drawn around it, or a second arrow with the same source and target. A to B plus B to A is allowed and drawn side by side.

**Boundary membership**
- A boundary is detached at first: it owns nothing and moves alone. `setAttached` switches it, taking in the nodes inside or releasing them.
- A node belongs to an attached boundary when its centre is inside; a boundary, when it fits entirely inside and is smaller. If several qualify, the smallest wins.
- Membership is recalculated for nodes that were just added, moved or pasted.
- Resizing an attached boundary recalculates membership for all nodes.
- Moving an attached boundary moves its contents at any depth, each exactly once even if also selected. It does not capture nodes it passes over.
- Removing or detaching a boundary hands its contents to the next attached boundary around them, if any.
- Copying an attached boundary copies its contents. Copying nodes keeps the arrows between them.

## History
```ts
interface History { readonly past: readonly DiagramContent[]; readonly present: DiagramContent; readonly future: readonly DiagramContent[] }
record(h: History, next: DiagramContent): History   // same object: no change; clears future; keeps the last 100
undo(h: History): History
redo(h: History): History
```

## Interfaces owned by the domain
```ts
interface DiagramSummary { readonly id: DiagramId; readonly name: string; readonly updatedAt: number; readonly revision: number }
interface StoredDiagram extends DiagramSummary { readonly content: DiagramContent }

type StorageError =
  | { readonly kind: 'quotaExceeded' }
  | { readonly kind: 'unavailable' }          // blocked, private mode, or unexpected failure
  | { readonly kind: 'notFound' }
  | { readonly kind: 'newerVersion' };        // saved by a newer version of the app
type SaveError = StorageError | { readonly kind: 'conflict' };

interface DiagramRepository {
  list(): Promise<Result<readonly DiagramSummary[], StorageError>>;                 // newest first
  load(id: DiagramId): Promise<Result<StoredDiagram, StorageError>>;
  create(name: string, content: DiagramContent): Promise<Result<StoredDiagram, StorageError>>;
  save(id: DiagramId, content: DiagramContent, expectedRevision: number): Promise<Result<DiagramSummary, SaveError>>;
  rename(id: DiagramId, name: string): Promise<Result<DiagramSummary, StorageError>>; // leaves revision unchanged
  delete(id: DiagramId): Promise<Result<void, StorageError>>;
  onExternalChange(listener: (id: DiagramId) => void): () => void;                  // changes made by other tabs
}

type BackupError =
  | { readonly kind: 'notJson' }
  | { readonly kind: 'newerVersion'; readonly version: number }
  | { readonly kind: 'invalid'; readonly path: string };       // for example "nodes[3].width"

interface Backup { readonly name: string; readonly content: DiagramContent }
interface BackupCodec {
  encode(backup: Backup): string;
  decode(text: string): Result<Backup, BackupError>;
}

interface RenderedSvg { readonly markup: string; readonly width: number; readonly height: number }
type EncodeError = { readonly kind: 'encodingFailed' } | { readonly kind: 'pdfModuleUnavailable' };

interface ImageEncoder {
  toPng(svg: RenderedSvg): Promise<Result<Blob, EncodeError>>;
  toPdf(svg: RenderedSvg): Promise<Result<Blob, EncodeError>>;
}

type ThemeChoice = 'system' | 'light' | 'dark';
interface SettingsStore {                                       // blocked storage: reads give defaults, writes do nothing
  theme(): ThemeChoice;
  setTheme(theme: ThemeChoice): void;
  toolView(): ToolView;                                         // 'list' | 'icons'
  setToolView(view: ToolView): void;
  lastOpened(): DiagramId | null;
  setLastOpened(id: DiagramId): void;
}
```
The name is separate from the content: renaming is not an undo step and cannot conflict with an autosave.

## Storage
IndexedDB database `system-designer`, version 1.

| Object store | Key | Value |
|---|---|---|
| `summaries` | `id` | `DiagramSummary` |
| `contents` | `id` | `{ id, schemaVersion: 7, content }` |

- Two stores let the list load without reading every diagram.
- `save` uses one read-write transaction over both: read the revision, stop with `conflict` if it differs, otherwise write with revision + 1. IndexedDB runs such transactions one at a time across tabs, so the check is atomic.
- After a commit, the ID is sent on the `system-designer` BroadcastChannel.

**Migration and rollback.** Database version 1 creates both stores; there is no earlier data. Content version 2 added `attached`; version 1 content loads with every boundary detached. Content version 3 added nested boundaries and the icon, table and JSON types. Version 4 added lines, boundary outlines and the other types, and turned JSON into Format. Version 5 added the distributed cache and database, version 6 the Mermaid block, and version 7 the style and alignment of texts. Version 8 made texts markdown: a style became heading marks, and characters with a meaning in markdown got a backslash. Content is upgraded when it is loaded, using `schemaVersion`. Older code refuses newer content and asks for a reload, so a release that raises the version is rolled back by shipping a fix forward, and the JSON backup stays readable throughout.

## Backup file
```json
{ "app": "system-designer", "schemaVersion": 7, "name": "Checkout", "content": { "nodes": [], "arrows": [], "lines": [] } }
```
Checked in order: size (up to 100 MB, checked by `LibraryViewModel` before the file is read), JSON syntax, `app`, version, structure. Structure means correct types; unique IDs; finite positions within 1,000,000 of the origin; sizes between the type's minimum and 10,000; labels up to 500 characters, and texts up to 2,000; at most 5,000 nodes, 10,000 arrows and 10,000 lines; every arrow joining two different nodes that exist and are not Text, at most once per direction; every `boundaryId` naming an attached boundary, without loops; line ends stuck only to shapes that exist and are not Text; pictures embedded as PNG or JPEG; icon names, columns, items, languages and text within their limits. Unknown fields are dropped. An opened file always becomes a new diagram with a new diagram ID.

## ViewModels
Plain classes with `subscribe` and `getSnapshot`, read through React's `useSyncExternalStore`. Repository, codec, encoder, importer, settings and ID generator arrive through the constructor.

| Class | Holds |
|---|---|
| `EditorViewModel` | Content, selection, label editing, clipboard, undo history |
| `DocumentSession` | Which stored diagram is open, autosave, conflicts with other tabs |
| `LibraryViewModel` | Diagram list, switching, backup files |
| `ExportViewModel` | Export progress and errors |
| `ThemeViewModel` | Light or dark |

`DocumentSession` reports:

```ts
type SaveState =
  | { readonly kind: 'saved' } | { readonly kind: 'pending' } | { readonly kind: 'saving' }
  | { readonly kind: 'failed'; readonly error: StorageError }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'deletedElsewhere' }
  | { readonly kind: 'outdated' };                           // stored by a newer version of the app
```

```mermaid
stateDiagram-v2
  [*] --> saved
  saved --> pending: edit
  pending --> saving: 500 ms after first unsaved edit
  saving --> saved: success, no newer edit
  saving --> pending: success, edited meanwhile
  saving --> failed: quotaExceeded or unavailable
  saving --> conflict: revision differs
  saving --> deletedElsewhere: notFound
  failed --> pending: edit or Retry
  saved --> conflict: other tab saved while this tab has undo history
  pending --> conflict: other tab saved
  conflict --> saved: Load other version, or Keep mine as a copy
  deletedElsewhere --> saved: Keep mine as a copy
  saved --> outdated: other tab saved with a newer version
  outdated --> saved: Reload, or Keep mine as a copy
```
- The timer starts at the first unsaved edit and is not reset by later ones, so continuous editing still saves within 1 second.
- Only one save runs at a time.
- When storage is unavailable at startup the diagram has no ID, and the first successful save creates it.
- Switching diagram, or hiding the page, saves at once. If that save fails while switching, the user must confirm before leaving.
- If another tab saves and this tab has made no edits, the new version loads silently.

## Canvas
- Boundaries are passed to React Flow first, with contents as children, so contents follow a live drag. The adapter converts positions to relative on the way in and back to absolute on drop.
- A connection can be dropped anywhere on the target node.
- During a drag, `alignDrag` snaps to guides, or else to the grid.
- Drag on empty canvas selects by box; shift-click adds to the selection; scroll pans; pinch or Ctrl/Cmd + scroll zooms; Space + drag or middle-drag pans.
- Clicking a palette item, or pressing Enter on it, adds the shape at the centre of the view. This is the keyboard alternative to dragging.
- Shortcuts are ignored while an input has focus.
- Copy and paste use an in-app clipboard, so they work across diagrams in one tab but not between tabs.

## Shapes and export
- `routeArrows({ nodes, arrows }, rects: ReadonlyMap<NodeId, Rect>): ReadonlyMap<ArrowId, Route>` returns one straight line per arrow, where `Route` is `{ points: readonly Point[]; labelAt: Point }`. Canvas and export both use it.
  - An arrow points from the centre of one node to the centre of the other, and is cut off at the visible outline of both.
  - Arrows between the same two nodes, in either direction, run side by side, up to 20 px apart and closer on small nodes.
  - An arrow between a node and the boundary around it takes the short way from one outline to the other.
  - Routes do not avoid other nodes or arrows.
- SVG has no text wrapping, so `wrapText(text, maxWidth, measure)` breaks labels into lines. Text that does not fit ends with an ellipsis; the full label shows in a tooltip. Texts are markdown, laid out by `markdownLayout.ts`; see `specs/markdown-text.md`.
- Fonts come from the system stack (Helvetica, Arial, sans-serif), because an SVG drawn as an image cannot load web fonts.
- `renderSvg(content): RenderedSvg` draws the same components in the light theme with a 20 px margin around all nodes, arrows, lines and their labels.
- PNG is drawn at 2x and the PDF image at 3x. Scale is reduced so that no side exceeds 8,192 px. PDF pages are capped at 14,400 points a side, the format's customary limit.

## Security
The production build sets a content security policy in a `<meta>` tag, so it works on any static host: `default-src 'self'`, `connect-src 'none'`, `object-src 'none'` and `img-src 'self' blob: data:`. No `dangerouslySetInnerHTML`.

## Dependencies
| Runtime | Development |
|---|---|
| `react`, `react-dom`, `@xyflow/react`, `idb`, `jspdf`, `lucide-react`, `mermaid` | `typescript`, `vite`, `@vitejs/plugin-react`, `@types/react`, `@types/react-dom`, `@types/node`, `vitest`, `fake-indexeddb`, `@playwright/test`, `@axe-core/playwright`, `@biomejs/biome` (lint, format and layer import rules) |

## Commands
| Purpose | Command |
|---|---|
| Build | `npm run build` |
| Lint and type-check | `npm run check` |
| Unit tests | `npm test` |
| UI tests | `npm run test:e2e` |
| Run locally | `npm run dev` |

## Test plan
| Requirement | Unit | UI |
|---|---|---|
| R1 | Node added with type, label and position | Drag from palette; add by keyboard |
| R2 | Every type has a label, size and icon | Palette shows all tools in order |
| R3 | Minimum size | Drag and resize land on the grid |
| R4 | Label set; unknown ID ignored | Enter saves, Escape cancels, click away saves |
| R5 | Move, copy and remove several | Shift-click and box-select |
| R6 | | Zoom limits, pan, Fit |
| R7 | Each disallowed connection | Connect two nodes; drop on empty canvas |
| R8 | Route ends on both nodes' edges | Arrow follows a moved node |
| R9 | Style changes | Dashed and two-way are drawn |
| R10 | Arrows removed; one undo restores all | Delete, then undo |
| R11 | Every membership rule above | Drag in, move boundary, drag out |
| R12 | Contents released in place | |
| R13 | 100-step limit; redo cleared by an edit; no-op not recorded | One undo reverses a whole drag |
| R14 | | Each shortcut, and none while editing a label |
| R15 | Repository create, rename, delete, list order | Full journey with delete confirmation |
| R16 | Autosave timing with a fake clock | Reload restores the diagram |
| R17 | Failed save keeps content; retry works | Warning and backup button when storage is blocked |
| R18 | Stale revision refused; both conflict choices | Two tabs |
| R19 | SVG includes off-screen nodes and escapes labels | PNG, SVG and PDF download, open and look right |
| R20 | | Export disabled when empty |
| R21 | Encode then decode gives equal content | Save, reopen, original still there |
| R22 | One case per `BackupError` and structure rule | Error shown, list unchanged |
| R23 | Settings defaults when storage is blocked | System theme, toggle, reload |
| N1 | | Frame times while dragging, 200 nodes, 300 arrows and 50 lines stuck to the dragged node |
| N2 | | Suite runs in Chromium, Firefox and WebKit at 1440 px, and in Chromium at 1024 px |
| N3 | | No request leaves the origin during a full journey |
| N4 | | Keyboard-only toolbar journey; axe checks in both themes |

Measured on 2026-12-28 with one node dragged among 200 nodes and 300 arrows: 60 fps in Chromium and WebKit, 120 fps in Firefox.
Dragging all 200 nodes at once is outside N1 and slower: 60 fps in Chromium, about 47 in WebKit and 23 in Firefox.

Edge is covered by Chromium and Safari by WebKit; neither browser itself is automated.

## Tasks
| ID | Change | Verify |
|---|---|---|
| T1 | Project setup: tooling, strict TypeScript, layer import rules, MIT `LICENSE`, commands in `CLAUDE.md` | `npm run check && npm test && npm run build`; a deliberate wrong import fails `check` |
| T2 | Domain types, edit rules, history | `npm test`: R1-R5, R7, R9-R13 |
| T3 | Shapes, arrow routing, text wrapping | `npm test`: R2, R8 |
| T4 | Canvas and minimal EditorViewModel; **measure N1 and stop to discuss if it fails** | UI tests: R1, R3, R5-R8, R11; frame-time report |
| T5 | Palette, toolbar, label editing, arrow styling, shortcuts | UI tests: R2, R4, R9, R10, R13, R14 |
| T6 | IndexedDB repository | `npm test`: R15, R16, R18 |
| T7 | Autosave, diagram list, storage warning, conflict handling | Unit and UI tests: R15-R18 |
| T8 | JSON backup | Unit and UI tests: R21, R22 |
| T9 | SVG, PNG and PDF export | Unit and UI tests: R19, R20; open each file |
| T10 | Themes, accessibility, content security policy | UI tests: R23, N2-N4 |
| T11 | README, changelog, contributing guide | Every documented command run |
