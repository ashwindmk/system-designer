# Text Styles
Status: 7 Documenting | done

The styles were replaced by markdown before the next release; see `markdown-text.md`. Alignment and growing still work as described here.

## Requirements

A text on the canvas can only be small and centred, so a diagram has no way to show a title or the name of a section.

### Style
- R91: Given one or more texts are selected, when the user picks Regular or Heading 1 to 5, then all of them get that style. Regular looks as text does today.

| Style | Size | Weight |
|---|---|---|
| Heading 1 | 32 px | Bold |
| Heading 2 | 26 px | Bold |
| Heading 3 | 22 px | Bold |
| Heading 4 | 18 px | Bold |
| Heading 5 | 16 px | Bold |
| Regular | 14 px | Normal |

- R92: Given a text gets another style or other words, when it no longer fits, then its box grows until all of it shows: first wider, up to 600 px, then taller. It never shrinks by itself. The side the text is aligned to stays in place.

### Alignment
- R93: Given one or more texts are selected, when the user picks left, centre or right, then every line of them starts at the left edge, is centred, or ends at the right edge of its box. The box does not move.

### Both
- R94: The controls are above a selected text, like the outline buttons of a shape, and in the toolbar. They show the current choice, or none when the selected texts differ.
- R95: While a text is being edited, the field has its size, weight and alignment.
- R96: Style and alignment can be undone, are copied with the text, are saved, and are in backup files and in PNG, SVG and PDF exports.
- R97: Given a diagram or backup file from an earlier version, when it is opened, then its texts look as before: Regular and centred. New texts start that way too.

### Out of scope
- A style for part of a text, such as one bold word
- Italic, colours, lists, or a size of the user's own
- Style and alignment for the labels of other shapes

### Assumption
- "Indent left, center, right" means the alignment of the text within its box, not moving it in by steps.

## High-Level Design

| Decision | Choice | Rejected |
|---|---|---|
| D27: Where is the choice kept? | Two fields on the text node, `style` and `align` | A separate node type per heading: changing the style would change the type, and the list of shapes would grow by five |
| D28: Is a style a name or a size? | A name, `regular` or `h1` to `h5`. The size belongs to the drawing code, so it can be tuned later without touching saved diagrams | A size in pixels |
| D29: How is a style picked? | One list with six entries, and three buttons for alignment | Six buttons: too wide above a small text |

No new dependency and no new trust boundary. The two fields are checked against their lists when a backup file is read.

## Low-Level Design

- `domain/model/diagram.ts`: `TEXT_STYLES`, `TEXT_ALIGNS`, and `TextNode` with `style` and `align`.
- `domain/edit/details.ts`: `setTextFormat(content, id, { style?, align? }, fittingSize)`. `setText` changes the words. Both grow the box when needed (R92).
- `ui/shapes/text.ts`: `MeasureText` takes a font size, 14 by default. `TEXT_LOOKS`, in `TextShape.tsx`, holds the size, line height and font of each style.
- `ui/shapes/TextLines.tsx`: takes a font size and line height, with today's values as defaults.
- `ui/shapes/TextShape.tsx`: draws a text, and `fitText` gives the size it needs, used by `createFittingSize`.
- `ui/editor/TextFormatControls.tsx`: the list and three buttons, used by the toolbar and by `ui/canvas/TextFormatBar.tsx`, the bar above a text.
- `SCHEMA_VERSION` becomes 7. `upgradeNode` gives older texts `style: 'regular'` and `align: 'center'`. Earlier versions of the app ask for a reload instead of opening such a diagram (R45), so going back needs a backup made before.

### Tasks

- T1: Model, upgrade and backup file → verify: unit tests with files of version 6 and with wrong values
- T2: Drawing and growing → verify: unit tests for each style and alignment
- T3: Controls and the edit field → verify: browser tests with the mouse and keyboard, accessibility check in both themes
- T4: Exports, documentation, all checks, a look at it in both themes → verify: every suite passes

### Tests

| Requirement | Unit | Browser |
|---|---|---|
| R91, R93, R94 | One, several and mixed selections | Pick each from the canvas and the toolbar |
| R92 | Growth per alignment, the 600 px limit, no shrinking | A long Heading 1 shows in full |
| R95 | | Look of the field against the drawn text |
| R96, R97 | Undo, copy, backup round trip, files of version 6 | Reload; SVG export |

## Traceability

UI tests are in `tests/e2e/`. Other tests sit beside the code.

| Requirement | Code | Test |
|---|---|---|
| R91, R93 | `domain/edit/details.ts`, `ui/shapes/TextShape.tsx` | `edit.test.ts`, `shapes.test.tsx`, `EditorViewModel.test.ts`, `text.spec.ts` |
| R92 | `domain/edit/details.ts`, `ui/shapes/TextShape.tsx` | `edit.test.ts`, `shapes.test.tsx`, `text.spec.ts` |
| R94 | `ui/editor/TextFormatControls.tsx`, `ui/canvas/TextFormatBar.tsx` | `text.spec.ts`, `quality.spec.ts` |
| R95 | `ui/canvas/ShapeNode.tsx` | `text.spec.ts` |
| R96, R97 | `data/schema.ts`, `data/backup/` | `BackupCodecJson.test.ts`, `text.spec.ts` |
