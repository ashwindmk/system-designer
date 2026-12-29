# More Tools: Requirements, Plain Shapes, Lines, Code, Images
Status: 7 Documenting | done

Extends [diagram-editor.md](diagram-editor.md) and [richer-diagrams.md](richer-diagrams.md). Requirement IDs continue from there.

## Requirements

### Problem
A design starts with requirements and often needs a plain box, a loose line, a code sample or a screenshot.
Today those need another tool.

### Functional

**Palette**
- R46: The palette offers exactly these 20 tools, in this order: Requirements, Shape, Boundary, Line, Text, Icon, Client, Load Balancer, Cache, Distributed Cache, Service, Database, Distributed Database, Queue, Object Storage, External System, Format, Code, Table, Image. This replaces the list in R2.
- R47: Given a window too short for all tools, then the palette scrolls, and every tool is reachable by mouse and keyboard.
- R48: Every new tool can be moved, copied, deleted, undone, saved, backed up and exported like existing shapes. All except Line can also be resized and connected with arrows.

**Requirements**
- R49: Given a Requirements block, then it shows a title and a list in which each item has a number, a checkbox and text. Numbers follow the order of the items. Long text wraps.
- R50: Given a Requirements block, when it is double-clicked, then the title can be edited, and items can be added, edited, reordered, ticked and removed. Escape cancels; Save, Ctrl/Cmd+Enter or clicking away saves the whole edit as one undo step. Items without text are dropped.
- R51: Given a Requirements block on the canvas, when a checkbox is clicked, then only that item is ticked or unticked, as one undo step, without opening the editor or moving the block.
- R52: Given items that no longer fit, then the block grows as in R34.

**Box, Round and Cloud**
- R53: Given a Box, Round or Cloud, then it shows a centred label and no icon. Round is an oval, and a circle when its width equals its height.
- R76: The Shape tool adds a Box labelled "Shape". Given a selected Box, Round or Cloud, when another of the three is chosen, as for a boundary (R55), then only its shape changes; its text, arrows and lines stay. It grows if it is smaller than the new shape allows.
- R54: Given an arrow to a Round or Cloud, then it ends at the visible outline, not at the rectangle around it.

**Boundary outline**
- R55: Given a selected boundary, when its outline is changed to Box, Round or Cloud, then only the outline changes; its contents, title and attach button keep working. New boundaries are Box. The choice is shown with words directly above a boundary or plain shape that is selected on its own, and in the toolbar.
- R56: For every outline, a shape is inside a boundary when it lies within the rectangle around that boundary.

**Line**
- R57: Given the Line tool is dropped on the canvas, then a straight line appears there. Dragging either end moves that end; dragging the line itself moves all of it.
- R58: Given a line end is dropped on a shape, then it sticks at that point and follows when the shape is moved or resized. On a boundary it sticks only near the border, so lines can be drawn inside. Lines never stick to text or to other lines. A highlight shows where the end will stick, and holding Alt/Option prevents it.
- R59: Given a stuck end, when it is dragged away, or the whole line is dragged on its own, then it comes loose.
- R60: Given a shape is deleted, then lines stuck to it stay in place, with that end loose.
- R61: Given a selected line, when its style is changed, then it shows as solid or dashed, and with no arrowhead, one or two. New lines are solid without arrowheads.
- R62: Every line has an optional label, which works as in R24.
- R63: Given an attached boundary, when it is moved, then lines that lie entirely inside it move with it.

**Format and Code**
- R64: The Format tool replaces JSON and offers JSON, HTML, Protobuf and GraphQL. The Code tool offers JavaScript, TypeScript, Java, Kotlin, Swift, Go and Python. The choice is made in the editor, can be changed later, and shows on the block. New blocks are JSON and JavaScript.
- R65: Both work as described for JSON in R28, R29 and R34. Only JSON is formatted and checked (R30); everything else is kept exactly as typed.

**Image**
- R66: Given the Image tool is dropped on the canvas, then a dialog asks for a file. Choosing a PNG, JPG, WebP or SVG file places the picture there, with its proportions kept. Closing the dialog adds nothing.
- R67: Given an image, when it is resized, then it keeps its proportions. A label below it is optional and empty at first.
- R68: Given a file that is over 10 MB, of another type or damaged, then the dialog says why and nothing is added.
- R69: Given an accepted file, then it is stored as a new picture at most 2000 px on its longest side. Nothing else from the file is kept, such as location data or scripts in an SVG.

**Existing work**
- R70: Given a diagram or backup from an earlier version, when it is opened, then it looks as before. JSON blocks become Format blocks set to JSON, and boundaries have the Box outline.

### Non-functional
- N1 still holds: 200 nodes and 300 arrows at 50 fps or better while dragging a node.
- N3 still holds: uploaded pictures never leave the browser.
- N4 still holds, including keyboard use of the new editors and of checkboxes through the editor.
- N6: No new runtime dependency.

### Assumptions
- A Requirements block is one block holding many items, not one block per item.
- A new line is placed like any other tool and then adjusted by its ends; there is no separate drawing mode.
- Arrows stay as they are. An arrow is deleted with its shape (R10); a line is not (R60).
- Pictures count towards browser storage; R17 covers a full one.

### Out of scope
Colour highlighting of code (added later in [code-highlighting.md](code-highlighting.md)), running or checking code, formatting anything but JSON, curved or bent lines,
cropping or editing pictures, animated pictures, dropping or pasting picture files onto the canvas,
nested requirement items, linking requirements to shapes.

## High-Level Design

### Approach
| Question | Chosen | Rejected |
|---|---|---|
| D14: What is a line? | Its own list in the diagram, with two ends. An end is either a free point or a place on a shape | A node with a rectangle: position and ends could disagree. An arrow with optional shapes: every arrow rule would need a second case |
| D15: How does the canvas show a line? | As a React Flow node around both ends, where only the stroke, label and end handles react to the pointer | A React Flow edge: it cannot exist without a shape at both ends. Our own layer: selection, group dragging and arrow keys would have to be written again |
| D16: Where are pictures stored? | As text inside the diagram, at most about 1 MB each | A separate store: needs clean-up of unused pictures, a database upgrade and special cases in copy, undo and backup |
| D17: How is an upload made safe? | The browser draws it, and only the resulting PNG or JPEG is kept | Keeping the file and removing unsafe parts: easy to miss one |
| D18: How are Format and Code built? | Two node types sharing one drawing, one editor and one edit | One type with 11 languages: the palette has two tools with separate lists |
| D19: How is a cloud drawn? | A fixed list of circles in a unit square, stretched to the shape. The same list gives the outline and the point where an arrow meets it | A picture path: arrows could not find its edge |

### Tried before deciding
A throwaway script ran in Chromium, Firefox and WebKit:
- Eight pictures embedded in one exported SVG were drawn every time, in 10 of 10 tries per engine.
- Saving a diagram with 40 MB of pictures blocks the page for 3 to 19 ms, so D16 needs no separate store.
- An SVG containing HTML, as draw.io exports, can only be read back when loaded from a `data:` address, not a `blob:` one.
- Firefox draws an SVG without a size wrongly when it is scaled. Writing a width and height into it first fixes this.
- WebKit cannot write WebP, so only PNG and JPEG are produced.

### Components
| Component | Layer | Responsibility | Requirements |
|---|---|---|---|
| `model/nodeTypes.ts`, `model/tools.ts`, `model/diagram.ts` | domain | New node types, palette order, lines | R46, R48, R53, R57, R64 |
| `edit/lines.ts`, `edit/lineEnds.ts` | domain | Add, move, loosen and style lines; where their ends are | R57-R63 |
| `edit/boundaries.ts` | domain | What a boundary carries: unchanged for shapes, extended to lines | R56, R63 |
| `edit/details.ts` | domain | Change requirements, code, outline and picture label | R50-R52, R55, R64, R65, R67 |
| `ports/ImageImporter.ts` | domain | Contract for reading a picture file | R68, R69 |
| `image/ImageImporterBrowser.ts` | data | Check, redraw and shrink a file | R68, R69 |
| `schema.ts`, `backup/`, `repository/` | data | Format version 4, validation, upgrade | R70 |
| `shapes/outline.ts` | ui | Outline of Box, Round and Cloud, and where an arrow meets it | R53-R55 |
| `shapes/RequirementsShape.tsx`, `CodeShape.tsx`, `ArrowShape.tsx`, `PictureShape.tsx` | ui | Drawing and fitting sizes | R49, R52, R61, R65, R67 |
| `canvas/LineNode.tsx`, `canvas/stickTo.ts`, `canvas/ItemCheckboxes.tsx` | ui | Dragging line ends, where they stick, ticking items | R51, R57-R59 |
| `editor/RequirementsDialog.tsx`, `CodeDialog.tsx`, `ImageDialog.tsx`, `ShapePalette.tsx`, `Toolbar.tsx` | ui | Editors, palette, style buttons | R47, R50, R55, R61, R64, R66 |

Dependencies still point inward. No library and no external service is added (N6).

### Failure and trust
- An uploaded file and a backup file are the only untrusted input. Neither ever becomes markup: a picture is only used as the address of an `<image>`, which must match `data:image/png` or `data:image/jpeg` with base64 text.
- SVG files are drawn as images, where browsers run no scripts and load nothing from outside. The existing security policy already allows `data:` and `blob:` pictures and needs no change.
- A file that cannot be drawn gives an error in the dialog. A full browser storage is reported as today (R17).

## Low-Level Design

### Model
```ts
const TOOLS = [ /* the 20 tools in the order of R46 */ ] as const;
type Tool = NodeType | 'line';

type Outline = 'box' | 'round' | 'cloud';
type FormatLanguage = 'json' | 'html' | 'protobuf' | 'graphql';
type CodeLanguage = 'javascript' | 'typescript' | 'java' | 'kotlin' | 'swift' | 'go' | 'python';
interface Requirement { readonly text: string; readonly done: boolean }   // up to 500 characters

// Added to DiagramNode. `json` is gone; Box, Round and Cloud are plain nodes.
type BoundaryNode     = NodeBase & { readonly type: 'boundary'; readonly outline: Outline };
type RequirementsNode = NodeBase & { readonly type: 'requirements'; readonly items: readonly Requirement[] }; // up to 100
type FormatNode       = NodeBase & { readonly type: 'format'; readonly language: FormatLanguage; readonly text: string };
type CodeNode         = NodeBase & { readonly type: 'code'; readonly language: CodeLanguage; readonly text: string };
type ImageNode        = NodeBase & { readonly type: 'image'; readonly source: string };       // data: address

type LineEnd =
  | { readonly kind: 'free'; readonly x: number; readonly y: number }
  | { readonly kind: 'stuck'; readonly nodeId: NodeId; readonly across: number; readonly down: number }; // 0 to 1
interface Line {
  readonly id: LineId;
  readonly start: LineEnd;
  readonly end: LineEnd;
  readonly label: string;
  readonly line: ArrowLine;                      // solid or dashed
  readonly heads: 'none' | 'end' | 'both';
  readonly boundaryId: NodeId | null;            // the attached boundary that carries it
}
interface DiagramContent { /* nodes, arrows */ readonly lines: readonly Line[] }
```

| Type | Starts as | Size | Minimum |
|---|---|---|---|
| Requirements | "Requirements", one item "First requirement" | 320 x 80 | 160 x 60 |
| Box | "Shape" | 160 x 80 | 40 x 40 |
| Round (from Box) | "Shape" | 160 x 80 | 40 x 40 |
| Cloud (from Box) | "Shape" | 160 x 80 | 80 x 60 |
| Format, Code | "Payload" / "Code", a short sample | 240 x 100 | 120 x 60 |
| Image | No label, proportions of the file | At most 320 on the longest side | 40 x 40 |
| Line | Level, no label | 160 long | |

### Edits
```ts
// lines.ts
addLine(c, { id, at }: { id: LineId; at: Point }): DiagramContent
moveLineEnd(c, id: LineId, which: 'start' | 'end', to: LineEnd): DiagramContent
styleLine(c, id: LineId, style: Partial<Pick<Line, 'line' | 'heads'>>): DiagramContent
// lineEnds.ts
endPoint(end: LineEnd, rects: ReadonlyMap<NodeId, Rect>): Point
// ui/canvas/stickTo.ts: beside the outlines it needs, which are drawn by ui
stickTo(at: Point, nodes: readonly DiagramNode[], tolerance: number): { end: LineEnd; at: Point; node: DiagramNode } | null
// details.ts
setRequirements(c, id, next: { label: string; items: readonly Requirement[] }, fittingSize): DiagramContent
toggleRequirement(c, id, index: number): DiagramContent
setCode(c, id, next: { label: string; language: FormatLanguage | CodeLanguage; text: string }, fittingSize): DiagramContent  // replaces setJson
setOutline(c, id, outline: Outline): DiagramContent
// nodes.ts
addImage(c, { id, at, picture }: { id: NodeId; at: Point; picture: Picture }): DiagramContent
```
- As with every edit, an unknown ID, the wrong type, a language of the other type or an unchanged value returns the same object.
- `setIconLabel` becomes `setPictureLabel` and serves icons and images.

### Line rules
- `stickTo` takes the topmost shape under the point, leaving out Text. A point within `tolerance` (10 screen pixels) of an outline moves onto it, from inside or outside. Deeper inside, the end stays exactly where it was dropped. A boundary sticks only within `tolerance` of its outline. For Round and Cloud the visible outline counts.
- `moveNodes` receives node and line IDs:

| Line | End is free | End is stuck |
|---|---|---|
| Moved itself | Moves | Stays stuck if its shape moves too, otherwise comes loose and moves |
| Carried by a moved boundary | Moves | Follows its shape |
| Not moved | Stays | Follows its shape |

- `remove` replaces ends stuck to a removed shape with free ends at the same place, and hands lines of a removed boundary to the next one around them.
- `boundaryId` is set like that of a shape: when a line is added, dropped or gets a new end, it joins the smallest attached boundary around both ends. Attaching, detaching or resizing a boundary sets it again. A boundary passing over a line does not capture it.
- `copy` takes selected lines, lines carried by copied boundaries, and lines with both ends stuck to copied shapes. An end stuck to a shape that is not copied becomes free. A line can be copied on its own.

### Lines on the canvas
- `projection.ts` adds a node of type `line` per line: the box around both ends plus 10 px on every side, so a level line still has an area that box selection can catch. The wrapper gets `pointerEvents: 'none'` through its style, which React Flow applies after its own; a wide invisible stroke, the label and the end handles turn it back on.
- During a drag, ends stuck to moving shapes are recalculated from `liveRects`, as arrows are. A line that did not change keeps its object, so only affected lines are drawn again (N1).
- Lines are left out of alignment guides for other shapes. A line dragged alone aligns by the box around its ends.
- Lines are drawn above arrows and shapes, on the canvas and in exports, so an end placed on a shape stays visible.
- Two round handles show on a selected line. While one is dragged, the canvas keeps the new end in its own state and outlines the shape it would stick to; releasing calls `onMoveLineEnd` once, giving one undo step. Escape cancels. Without sticking, the end snaps to the grid; with Alt/Option it does neither.
- Double-click edits the label, using the editor and "Add text" spot that arrows have.
- The arrowhead of `ArrowShape` is generalised to any angle and shared.

### Outlines
```ts
outlinePath(outline: Outline, size: Size): string
meetOutline(outline: Outline, rect: Rect, from: Point): Point   // walking straight in from a point on the rectangle
nearestOnOutline(outline: Outline, rect: Rect, to: Point): Point
```
- `CLOUD` is a list of circles that touch all four sides of the unit square. The outline joins them where neighbours cross; stretched circles are ellipses, which SVG arcs draw exactly.
- `routeArrows` ends every arrow on the visible outline of its shapes, using `distanceToOutline` for Round, Cloud and boundaries with these outlines.
- Round and Cloud labels wrap within the largest rectangle that fits inside. A Round or Cloud boundary has its title centred near the top. The attach button stays at the corner of the rectangle, so it is always in the same place.

### Requirements block
- Layout is one function, `layOutItems(node, measure)`, giving each item its wrapped lines and checkbox position. `RequirementsShape`, `fitRequirements` and `ItemCheckboxes` all use it, so the button always lies on the drawn box.
- The block grows in height only, because text wraps to the width the user chose. "+ 3 more" counts items. A ticked item keeps its text, in the muted colour.
- `ItemCheckboxes` places a transparent button with the role `checkbox` on each drawn box, marked `nodrag`. It is left out of the Tab order: the editor is the keyboard way, so a long list does not add a hundred stops.
- `RequirementsDialog` has a checkbox, text field and Move up, Move down and Remove buttons per item. Enter in a text field adds the next item. The row buttons are shared with `TableDialog`.

### Format and Code
- `JsonShape`, `JsonDialog` and `setJson` are renamed to `CodeShape`, `CodeDialog` and `setCode`. The dialog gains a language list. Only JSON shows a validity message and is tidied.
- The language name is drawn in the muted colour at the right of the title.

### Images
```ts
interface Picture { readonly source: string; readonly width: number; readonly height: number }
type ImportError = { readonly kind: 'tooLarge' | 'unsupportedType' | 'unreadable' };
interface ImageImporter { read(file: Blob): Promise<Result<Picture, ImportError>> }
```
`ImageImporterBrowser.read`, in order:
1. Refuse files over 10 MB, and types other than PNG, JPEG, WebP and SVG.
2. For an SVG, read it as XML and take its proportions from `viewBox`, else from its size. Write a size of 1000 px on the longest side, and a `viewBox` if there is none.
3. Load it from a `data:` address and draw it at most 2000 px large. This applies the photo's rotation and drops everything else in the file.
4. Encode as PNG. When that is over 1 MB, encode as JPEG at 85% if nothing is transparent. While still over 1 MB, reduce the size by 30% and repeat.

- `EditorViewModel` replaces `iconSpot` with `adding: { type: 'icon' | 'image'; at: Point } | null`. `addImage(file)` reads the file and adds the picture as one undo step. If the dialog was closed or another diagram opened meanwhile, the result is dropped.
- A diagram holds at most 50 MB of pictures; adding, pasting or duplicating beyond that is refused and shows why, since a backup could otherwise become too large to open. `MAX_BACKUP_BYTES` rises from 20 to 100 MB, so that a backup can be opened again.
- Resizing keeps the proportions through React Flow's own option. The picture is drawn whole and centred in the space above its label, so it is never distorted.

### Toolbar and palette
- `ShapePalette` lists `TOOLS`. It already scrolls (R47), and focus scrolls a tool into view.
- Selected boundaries and plain shapes show Box, Round and Cloud buttons. Box, Round and Cloud stay separate node types, so saved diagrams are unchanged; `setOutline` swaps the type. `canvas/OutlineButtons.tsx` shows the same above a node that is selected on its own, since the ones in the toolbar were hard to find. Selected lines show solid, dashed, and no, one or two arrowheads. "Edit contents" also covers Requirements, Format and Code.

### Format version 4
- `schema.ts` gets one function, `upgradeContent(content, version)`, used by both the repository and the backup reader. To reach version 4: `json` becomes `format` with language `json`; boundaries get the `box` outline; `lines` starts empty.
- Backup files are checked for the new fields and limits: at most 10,000 lines, ends stuck to an existing shape other than Text with `across` and `down` from 0 to 1, a `boundaryId` that names an attached boundary, languages that belong to the type, and picture addresses as described above.
- Older tabs already ask for a reload when they meet version 4 (R45).
- Rollback: older code cannot read version 4, so a problem is fixed forward. The app has not been published, and a backup file saved before the update still opens in the old version.

### Format version 5
- Adds the shapes `distributedCache` and `distributedDatabase`. Nothing stored changes, so version 4 needs no upgrade step.
- The version is raised because older code cannot draw the new shapes: older tabs then ask for a reload instead of failing.

### Tests
| Requirement | Unit | UI |
|---|---|---|
| R46, R47 | `TOOLS` holds Line and every node type once, except Round and Cloud | Order; last tool reachable by mouse and keyboard at 1024 x 600 |
| R48 | Add, copy, delete, backup round trip and drawing per type | Drop, connect, undo and export each new tool |
| R49-R52 | `setRequirements`, `toggleRequirement`, `layOutItems` | Edit, reorder, cancel; tick on canvas; one undo |
| R53-R56 | `outline.ts`: points lie on the outline, all sides, extreme sizes; membership by rectangle | Arrow ends on the outline; change a boundary's outline |
| R57-R63 | `lines.ts`: every cell of the line table, `stickTo`, delete, copy, boundary | Drag ends, stick, move and resize the shape, Alt, detach, style, label |
| R64, R65 | `setCode`: language of the other type refused, only JSON tidied | Change language, indentation kept |
| R66-R69 | Late result dropped; picture limit | Real PNG, JPG, WebP and SVG files; SVG without size, with HTML, with script; rotated photo; wrong, damaged and large files; proportions; exported PNG and PDF contain the picture |
| R70 | Versions 1, 2 and 3 upgraded, in storage and backup; bad ends and addresses refused | Diagram from the current version opens unchanged |
| N1, N4 | | Speed test with 50 added lines; axe on new dialogs |

### Tasks
Each is one commit that leaves every check green.
- T1: Format version 4, Format and Code blocks → verify: upgrade, backup and `setCode` tests; UI edit test
- T2: Box, Round, Cloud, boundary outlines and arrow ends → verify: `outline.ts` tests; UI tests; export viewed
- T3: Requirements block → verify: unit and UI tests; export viewed
- T4: Lines: model, edits, drawing, canvas → verify: `lines.ts` tests; UI tests in three engines; speed test
- T5: Images → verify: import tests in three engines with real files; export viewed
- T6: Palette order, README, changelog, design docs → verify: order and keyboard tests; full suite

## Traceability
| Requirement | Code | Test |
|---|---|---|
| R46, R47 | `domain/model/tools.ts`, `ui/editor/ShapePalette.tsx` | `tools.test.ts`, `editor.spec.ts` |
| R48 | `domain/edit/nodes.ts`, `domain/edit/clipboard.ts`, `ui/shapes/renderSvg.tsx` | `edit.test.ts`, `lines.test.ts`, `shapes.test.tsx`, `renderSvg.test.ts`, `editor.spec.ts`, `images.spec.ts` |
| R49-R52 | `domain/edit/details.ts`, `ui/shapes/RequirementsShape.tsx`, `ui/canvas/ItemCheckboxes.tsx`, `ui/editor/RequirementsDialog.tsx` | `edit.test.ts`, `contentBlock.test.tsx`, `editor.spec.ts`, `quality.spec.ts` |
| R53-R56, R76 | `domain/edit/details.ts`, `ui/canvas/OutlineButtons.tsx`, `ui/shapes/outline.ts`, `ui/shapes/routeArrows.ts`, `ui/shapes/NodeShape.tsx`, `ui/editor/Toolbar.tsx` | `outline.test.ts`, `routeArrows.test.ts`, `edit.test.ts`, `editor.spec.ts` |
| R57-R63 | `domain/edit/lines.ts`, `domain/edit/lineEnds.ts`, `domain/edit/boundaries.ts`, `ui/canvas/LineNode.tsx`, `ui/canvas/stickTo.ts` | `lines.test.ts`, `stickTo.test.ts`, `editor.spec.ts` |
| R64, R65 | `domain/model/languages.ts`, `domain/edit/details.ts`, `ui/shapes/CodeShape.tsx`, `ui/editor/CodeDialog.tsx` | `edit.test.ts`, `contentBlock.test.tsx`, `editor.spec.ts` |
| R66-R69 | `data/image/ImageImporterBrowser.ts`, `ui/editor/ImageDialog.tsx`, `ui/editor/EditorViewModel.ts`, `ui/shapes/PictureShape.tsx` | `EditorViewModel.test.ts`, `shapes.test.tsx`, `images.spec.ts`, `quality.spec.ts` |
| R70 | `data/schema.ts`, `data/backup/`, `data/repository/` | `BackupCodecJson.test.ts`, `DiagramRepositoryIndexedDb.test.ts` |
| N1 | `ui/canvas/projection.ts` | `speed.spec.ts` |
