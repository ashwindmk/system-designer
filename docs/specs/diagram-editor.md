# System Designer: Diagram Editor
Status: 7 Documenting | done

## Requirements

### Problem
Engineers sketching system designs find draw.io cluttered and Excalidraw too freeform.
They need a small tool that makes a clean, labelled architecture diagram in minutes and exports it for a design doc.

### Functional

**Canvas and nodes**
- R1: Given an open diagram, when a shape is dragged from the palette onto the canvas, then a node of that type, with its icon and a default label, appears at the drop point.
- R2: The palette offers exactly: Client, Service, Database, Cache, Queue, Load Balancer, Object Storage, External System, Text, Boundary, and the types added by [richer-diagrams.md](richer-diagrams.md).
- R3: Given a node, when it is dragged or resized, then it follows the pointer, snaps to the grid and cannot shrink below its minimum size.
- R4: Given a node or arrow, when it is double-clicked, then its label is editable where it is drawn (for a boundary, at its title); Enter or clicking away saves, Escape cancels.
- R5: Given several nodes, when they are shift-clicked or box-selected, then they move, duplicate and delete together.
- R6: Given an open diagram, when the user scrolls, pinches or uses the zoom controls, then the canvas pans or zooms between 10% and 400%; "Fit" shows the whole diagram.

**Arrows**
- R7: Given two nodes, when the user drags from the edge handle of one to the other, then an arrow connects them. Dropping on empty canvas creates nothing.
- R8: Given a connected node, when it moves or resizes, then its arrows stay attached.
- R9: Given a selected arrow, when its style is changed, then it shows as solid (synchronous) or dashed (asynchronous), and one-way or two-way.
- R24: Every arrow has a label, empty at first. Given an arrow without text, when it is hovered or selected, then an "Add text" spot appears on it, and clicking the spot edits the label. The spot never appears in exports.
- R10: Given a connected node, when it is deleted, then its arrows are deleted too, and one undo restores all of them.

**Boundaries**
- R11: Given a boundary, which is detached at first, when it is moved, then it moves alone. Given it is attached with the button at its top right, then the nodes inside move with it, nodes dropped inside join, and nodes dragged out leave.
- R12: Given a boundary with contents, when it is deleted, then its contents stay in place on the canvas.

**Editing**
- R13: Given any change to the diagram, when undo or redo is used, then exactly that change is reversed or reapplied, for at least 100 steps. A whole drag counts as one step.
- R14: Shortcuts work: undo, redo, select all, copy, paste, duplicate, delete. They do not fire while a label is being edited.

**Diagrams and storage**
- R15: Given the diagram list, the user can create, rename, switch and delete diagrams. Deleting asks for confirmation.
- R16: Given a change, when 1 second passes, then it is saved in the browser; reloading restores the last open diagram.
- R17: Given the browser refuses a save (storage full or blocked), then a persistent warning appears and offers the file backup; the diagram on screen is not lost.
- R18: Given the same diagram open in two tabs, when one tab saves, then the other warns instead of silently overwriting.

**Files and export**
- R19: Given a non-empty diagram, when it is exported as PNG, SVG or PDF, then the file contains the whole diagram, not just the visible area, without grid or selection marks, on a light background.
- R20: Given an empty diagram, then export is disabled.
- R21: Given a diagram, when it is saved as a JSON file and reopened, then an identical diagram is added to the list; existing diagrams are never overwritten.
- R22: Given an invalid, corrupt or newer-version JSON file, when it is opened, then a clear error appears and nothing changes.

**Appearance**
- R23: The interface follows the system light or dark theme on first visit; a toggle overrides it and is remembered.

### Non-functional
- N1: With 200 nodes and 300 arrows, dragging a node stays at 50 fps or better on a recent laptop.
- N2: Works in current Chrome, Safari, Firefox and Edge at window widths of 1024 px and up.
- N3: Diagram content never leaves the browser: no backend, no analytics.
- N4: All toolbar and menu actions are reachable by keyboard and have accessible names; text contrast meets WCAG AA.

### Assumptions
- One user per browser; no login.
- "Image" export means PNG and SVG.
- PDF export is one page, sized to the diagram.
- The project is open source, in `~/projects/system-designer`.
- Clearing browser data deletes diagrams; the JSON backup is the protection.

### Out of scope
Real-time collaboration, cloud save, share links, freehand drawing, text-to-diagram, auto-layout,
custom or cloud-vendor icons (AWS, GCP, Azure), templates, comments, phone and tablet layouts,
importing draw.io or Excalidraw files.

## High-Level Design
See [high-level-design.md](../high-level-design.md).

## Low-Level Design
See [low-level-design.md](../low-level-design.md).

## Traceability
UI tests are in `tests/e2e/`. Other tests sit beside the code.

| Requirement | Code | Test |
|---|---|---|
| R1, R3 | `domain/edit/nodes.ts`, `ui/canvas/DiagramCanvas.tsx` | `edit.test.ts`, `editor.spec.ts` |
| R2 | `domain/model/nodeTypes.ts`, `ui/editor/ShapePalette.tsx`, `ui/shapes/` | `edit.test.ts`, `shapes.test.tsx`, `editor.spec.ts` |
| R4 | `ui/canvas/LabelEditor.tsx` | `EditorViewModel.test.ts`, `editor.spec.ts` |
| R5 | `ui/editor/EditorViewModel.ts`, `domain/edit/clipboard.ts` | `edit.test.ts`, `editor.spec.ts` |
| R6 | `ui/canvas/DiagramCanvas.tsx` | `editor.spec.ts` |
| R7 | `domain/edit/arrows.ts`, `ui/canvas/DiagramCanvas.tsx` | `edit.test.ts`, `editor.spec.ts` |
| R8 | `ui/shapes/routeArrows.ts`, `ui/canvas/projection.ts` | `routeArrows.test.ts`, `projection.test.ts`, `editor.spec.ts` |
| R9 | `domain/edit/arrows.ts`, `ui/editor/Toolbar.tsx` | `edit.test.ts`, `shapes.test.tsx`, `editor.spec.ts` |
| R24 | `ui/canvas/AddTextSpot.tsx`, `ui/canvas/ArrowEdge.tsx` | `editor.spec.ts`, `export.spec.ts` |
| R10 | `domain/edit/nodes.ts` | `edit.test.ts`, `EditorViewModel.test.ts`, `editor.spec.ts` |
| R11, R12 | `domain/edit/boundaries.ts`, `domain/edit/nodes.ts`, `ui/canvas/AttachButton.tsx` | `edit.test.ts`, `projection.test.ts`, `editor.spec.ts` |
| R13 | `domain/history/history.ts` | `history.test.ts`, `editor.spec.ts` |
| R14 | `ui/editor/shortcuts.ts` | `editor.spec.ts` |
| R15 | `ui/library/`, `data/repository/` | `DiagramRepositoryIndexedDb.test.ts`, `savingAndSwitching.test.ts`, `storage.spec.ts` |
| R16-R18 | `ui/editor/DocumentSession.ts`, `ui/editor/SaveNotice.tsx`, `data/repository/` | `DiagramRepositoryIndexedDb.test.ts`, `savingAndSwitching.test.ts`, `storage.spec.ts` |
| R19, R20 | `ui/shapes/renderSvg.tsx`, `data/image/`, `ui/export/` | `renderSvg.test.ts`, `export.spec.ts` |
| R21, R22 | `data/backup/BackupCodecJson.ts`, `ui/library/` | `BackupCodecJson.test.ts`, `savingAndSwitching.test.ts`, `storage.spec.ts` |
| R23 | `ui/theme/ThemeViewModel.ts`, `data/settings/` | `SettingsStoreLocal.test.ts`, `quality.spec.ts` |
| N1 | `ui/canvas/` | `speed.spec.ts` |
| N2 | | `playwright.config.ts` runs the suite in three engines, and at 1024 px in Chromium |
| N3 | `vite.config.ts` | `quality.spec.ts` |
| N4 | `ui/` | `quality.spec.ts` |
