# Mermaid Block and Version Line
Status: 7 Documenting | done

Extends [more-tools.md](more-tools.md). Requirement and decision IDs continue from the earlier specs.

## Requirements

### Problem
Sequence, state and class diagrams are quicker to write as text than to draw, and many teams already have them in Mermaid.
Today they need another tool. The app also does not show which version is running, or who made it.

### Functional

**Mermaid block**
- R77: The palette offers Mermaid after Code, which makes 21 tools. This extends R46.
- R78: Given the Mermaid tool is dropped or clicked, then a dialog opens with a short example. Save places the block there; Cancel or Escape adds nothing.
- R79: Given the dialog, when the text changes, then a preview follows within half a second of the last key press. An older result never replaces a newer one.
- R80: Given text that Mermaid cannot draw, then the dialog says why, with the line number when Mermaid gives one, keeps the last good preview, and Save is not available.
- R81: Given a Mermaid block, when it is double-clicked or its pencil button is pressed, then the dialog opens with its text. Save replaces the picture in one undo step and keeps the block's width; the height follows the new proportions.
- R82: A new block has the size Mermaid gives it, but at most 640 px on its longest side. Resizing keeps its proportions, and the picture stays sharp at any size.
- R83: The block has an optional title, edited in the dialog and shown below the picture.
- R84: A block can be moved, copied, deleted, undone, connected with arrows, saved, backed up and exported to PNG, SVG and PDF, like an image.
- R85: Flowchart, sequence, class, state, ER, block and requirement drawings have the colours of the app and follow its light and dark theme at once, without loading Mermaid. Exports are light, like everything else in them.
- R90: Given a drawing of another kind, one whose text names a theme or sets colours, or one saved by version 1.1.0, then it keeps its colours and is shown on a light card in the dark theme. Saving a block from 1.1.0 again gives it the colours of the app.
- R86: Given that Mermaid cannot be loaded, for example offline, then the dialog says so and can try again. Existing blocks are still shown and exported.
- R87: Text is limited to 20,000 characters, like code. A drawing over 1.5 million characters is refused with a message.

**Version line**
- R88: A line below the list of shapes shows the version and the copyright: `2026.12.29 · © 2026 Ashwin Dinesh`. It stays visible while the list scrolls.
- R89: The version is the one in `package.json`. The line is never part of an export.

### Non-functional
- N1 still holds: 200 nodes and 300 arrows at 50 fps or better while dragging a node.
- N2 still holds: Chrome, Safari, Firefox and Edge.
- N3 still holds: the text never leaves the browser, and nothing is loaded from other sites, even when the text names an outside picture.
- N4 still holds, including keyboard use of the dialog and the contrast of the version line.
- N6 gets one exception: `mermaid` 13 (MIT) becomes a runtime dependency.
- N7: Mermaid is downloaded only when its dialog is opened. The first load of the app grows by at most 5 kB (compressed).

### Assumptions
- "Version" means the version of this app, not of Mermaid.
- The version already published counts as 1.0.0. This feature makes it 1.1.0. Later versions are release dates, as yyyy.mm.dd.
- A block is one picture. Arrows connect to the block, not to a box inside it.

### Out of scope
Turning Mermaid into shapes or shapes into Mermaid, importing `.mmd` files, choosing a Mermaid theme in the app, 
clickable links inside a drawing, colouring Mermaid text in the dialog, Mermaid as a language of the Code block.

## High-Level Design

| Question | Chosen | Rejected |
|---|---|---|
| D22: What is stored? | The text and the finished picture | Only the text: every open and export would first load Mermaid and wait for it, fail offline, and could look different after a Mermaid update |
| D23: Which kind of picture? | SVG | PNG, as for images: a trial with a tall flowchart gave 88 x 1000 px, which cannot be read |
| D24: How is the SVG shown? | As an image, where browsers run no scripts and load nothing | Placed in the page as markup: a changed backup file could then bring in active content |
| D26: How does a drawing follow the theme? | Stored once in light colours. For the dark theme, the app puts its colours into the variables that Mermaid writes into each picture | Two stored pictures: twice the size, and a new format version. Drawing again: needs Mermaid whenever a diagram is opened |
| D25: Can broken text be saved? | No | Yes, as with code: there would be no picture to show |

```mermaid
flowchart LR
  Dialog[MermaidDialog] --> Editor[EditorViewModel]
  Editor --> Port([DiagramDrawer])
  Drawer[DiagramDrawerMermaid] -. implements .-> Port
  Drawer -->|on demand| Library[mermaid]
```

| Component | Layer | Responsibility | Requirements |
|---|---|---|---|
| `model/`, `edit/` | domain | `mermaid` type, add and change a block, size limits | R77, R81, R82, R84, R87 |
| `ports/DiagramDrawer.ts` | domain | Interface: text in, picture or reason out | R79, R80, R86 |
| `diagram/DiagramDrawerMermaid.ts` | data | Loads and sets up Mermaid, returns a safe picture | R80, R86, R87, N3, N7 |
| `schema.ts`, `backup/` | data | Format version 6, checks | R84 |
| `image/ImageEncoderBrowser.ts` | data | Prepares pictures before drawing an export | R84 |
| `editor/MermaidDialog.tsx`, `editor/DrawingPreview.ts` | ui | Text, preview, messages | R78-R81, R83, R86 |
| `shapes/PictureShape.tsx` | ui | Draws the picture, on a light card when it has its own colours | R82, R83, R85, R90 |
| `editor/ShapePalette.tsx` | ui | Tool and version line | R77, R88, R89 |

**When something fails**
- Mermaid does not load: a message and a retry (R86).
- Mermaid refuses the text: its message is shown as plain text (R80).
- Storage is full: as today (R17). Mermaid pictures count towards the limit for pictures in a diagram.

**Trust boundary.** Mermaid text and backup files may come from someone else. Mermaid runs with its `stricter` security level, which the text itself cannot change. It allows no scripts and no links or pictures from other sites. Mermaid 13 no longer has HTML labels. The result is only used as an image, and the security policy of the app stays as it is.

### Checked in a trial
A throwaway project used the app's security policy in Chromium, Firefox and WebKit.
- Flowchart, sequence, ER, state and class diagrams were drawn correctly. The download was about 280 kB (compressed) for these.
- A script in a label, a `javascript:` link and a script in an SVG shown as an image did not run, and an address inside that SVG was not requested.
- **Firefox left the pictures out of the first PNG export.** Decoding every picture before the export cured this in all runs. It needs a test of its own.
- WebKit logs a refused style when the app's importer for SVG files reads a drawing. The drawing itself is right. The block does not use that importer.

## Low-Level Design

### Model
```ts
type MermaidNode = NodeBase & {
  readonly type: 'mermaid';
  readonly text: string;     // at most MAX_CODE_LENGTH
  readonly source: string;   // data:image/svg+xml, at most MAX_PICTURE_LENGTH
};

interface Drawing { readonly text: string; readonly picture: Picture }

type DrawError =
  | { readonly kind: 'unavailable' }                            // Mermaid did not load
  | { readonly kind: 'tooLarge' }
  | { readonly kind: 'invalid'; readonly message: string };

interface DiagramDrawer {
  draw(text: string): Promise<Result<Picture, DrawError>>;
}
```
- `picturesLength` also counts Mermaid pictures.
- `addDrawing` adds a block. `setDrawing(content, id, { label, text, picture }, fittingSize)` changes text, picture and title together, which makes it one undo step.

### Drawing
- `import('mermaid')` runs on the first call. A failed load is not remembered, so the next call tries again.
- Settings: `startOnLoad: false`, `securityLevel: 'stricter'` and `suppressErrorRendering: true`. Drawings that follow the app use Mermaid's `base` theme, which has no fixed colours, with the light colours of the app. All others use its default theme.
- Calls run one after another, because Mermaid keeps its settings and measuring element in the page.
- A drawing follows the app when its kind is one of those in R85, its text names no theme, and the finished SVG has no fixed colour. It is then marked with `data-colours="app"`, which is all that `recolour` in `ui/shapes/mermaidColours.ts` looks for. The mark is part of the picture, so the format version stays 6.
- The `viewBox` gives the size, which is written into the SVG as `width` and `height`; browsers disagree on how to scale an SVG without them.
- `DrawingPreview` waits 300 ms after a key press, and drops a result that is not for the latest text.
- The finished picture is loaded once before it is accepted, which finds the rare text that gives a damaged one.

### Exports
`RenderedSvg` lists the pictures of the diagram. `ImageEncoderBrowser` loads each of them before drawing; one that cannot be loaded is left out and does not stop the export. SVG exports contain the picture as a nested image.

### Format version 6
- Adds the type `mermaid`. Nothing stored changes, so version 5 needs no upgrade step.
- Backup files are checked: text and picture within their limits, and a picture that starts with `data:image/svg+xml`. Images still accept only PNG and JPEG.
- Older tabs ask for a reload (R45). Rollback is a fix forward, because older code cannot read version 6.

### Version line
`ShapePalette.tsx` imports only the version from `package.json`, so nothing else of that file is in the build. It adds the leading zeros that npm does not allow, as in 2027.1.5. `CHANGELOG.md` gets the headings 1.0.0, for what is published now, and 1.1.0.

### Tests
| Requirement | Unit | UI |
|---|---|---|
| R77 | `TOOLS` holds every type once | Order; last tool reachable at 1024 x 600 |
| R78, R81, R83 | `setDrawing`: one undo, width kept | Add, cancel, edit, title, keyboard only |
| R79, R80 | Late result dropped | Preview follows typing; message with line number; Save not available |
| R82, R85 | Size limit, proportions | Resize |
| R85, R90 | Recolouring; light card without the mark | Colours after switching the theme, per kind; own colours kept; light export |
| R84 | Copy, delete, backup round trip | Reload; PNG and PDF contain the picture even when the browser has not shown it before |
| R86, R87 | Failed load, then a good one; limits | Blocked download shows the message; an existing block is still shown |
| R88, R89 | Exports contain no version | Text matches `package.json`; visible while the list scrolls |
| N3 | Backup with another kind of address refused | Hostile text and backup: no script runs, nothing is requested |
| N7 | | Mermaid is not requested before the dialog opens |

### Tasks
- T1: Version line, version 1.1.0 and changelog headings → verify: UI test of the line
- T2: `mermaid` type, `setDrawing`, format version 6 → verify: model, edit and backup tests
- T3: `DiagramDrawerMermaid` → verify: hostile text and size tests in all browsers
- T4: Dialog, tool and picture on the canvas → verify: UI tests of add, edit, errors and offline
- T5: Exports → verify: first-export test in all browsers
- T6: README, changelog, licences and this spec → verify: every check, and a look at the app in both themes

## Traceability
UI tests are in `tests/e2e/`. Other tests sit beside the code.

| Requirement | Code | Test |
|---|---|---|
| R77 | `domain/model/tools.ts`, `ui/shapes/toolIcons.ts` | `tools.test.ts`, `editor.spec.ts` |
| R78-R81 | `ui/editor/MermaidDialog.tsx`, `ui/editor/DrawingPreview.ts`, `domain/edit/details.ts` | `DrawingPreview.test.ts`, `EditorViewModel.test.ts`, `edit.test.ts`, `mermaid.spec.ts` |
| R85, R90 | `ui/shapes/mermaidColours.ts`, `data/diagram/DiagramDrawerMermaid.ts` | `shapes.test.tsx`, `mermaid.spec.ts` |
| R82, R83 | `domain/edit/nodes.ts`, `ui/shapes/PictureShape.tsx` | `edit.test.ts`, `shapes.test.tsx`, `mermaid.spec.ts` |
| R84 | `data/backup/`, `data/image/ImageEncoderBrowser.ts` | `BackupCodecJson.test.ts`, `mermaid.spec.ts` |
| R86, R87, N3, N7 | `data/diagram/DiagramDrawerMermaid.ts` | `DiagramDrawerMermaid.test.ts`, `mermaid.spec.ts` (failed load, hostile content, load on demand) |
| R88, R89 | `ui/editor/ShapePalette.tsx` | `quality.spec.ts` |
