# Markdown Text
Status: 7 Documenting | done

## Requirements

A text on the canvas is one paragraph in one style, so a note with a title, a list or one bold word needs several texts placed by hand. Every text is now read as markdown, and the list with Regular and Heading 1 to 5 goes away. This replaces R91, R94 and R95 of `text-styles.md` where they are about the style.

- R98: Every text is drawn as markdown. The style list is removed from above the text and from the toolbar; the three alignment buttons stay.
- R99: A text shows these, each also inside the others where markdown allows it:

| Typed | Shown |
|---|---|
| `# ` to `##### ` | Bold heading of 32, 26, 22, 18 or 16 px, as Heading 1 to 5 today. `###### ` looks like `##### ` |
| `**bold**`, `*italic*`, `~~struck~~` | Bold, italic, struck through |
| `` `code` `` | Fixed-width letters on a light background |
| `- item`, `1. item`, indented items | Bulleted and numbered lists, with levels |
| Line break, empty line | New line, new paragraph with a gap |

- R100: Given anything else is typed, such as a link, picture, table, quote, code fence or HTML, then it is shown as typed. Nothing is loaded and nothing can be clicked.
- R101: Given a text is being edited, then the field shows the markdown as typed, in regular size, with a short hint below it: `# heading  **bold**  *italic*  - list`. Enter starts a new line. Ctrl+Enter, Cmd+Enter or a click elsewhere saves, and Escape cancels. In the labels of other shapes Enter still saves.
- R102: A text can have 2,000 characters.
- R103: Given a text no longer fits, then its box grows as in R92: wider up to 600 px, then taller. Given the user makes the box too small, then the lines that do not fit are left out, the last one ends in "…", and pointing at it shows the whole text.
- R104: Alignment applies to headings and paragraphs. The items of a list keep a common left edge, and the list as a whole is placed left, centre or right.
- R105: Undo, copy, saving, backup files, both themes, and PNG, SVG and PDF exports work as before.
- R106: Given a diagram or backup file from an earlier version, when it is opened, then its texts look as before. A Heading 1 to 5 becomes the same words after `# ` to `##### `. Characters that would now be read as markdown get a `\` in front, which shows only while editing.

### Out of scope
- Clickable links, pictures, tables, quotes, code blocks and task lists. Table, Code, Image and Requirements shapes cover most of these
- Markdown in the labels of other shapes and of arrows
- Buttons for headings, bold or italic, and a preview while typing

## High-Level Design

| Decision | Choice | Rejected |
|---|---|---|
| D30: Which texts are markdown? | All. One way to make a heading, and no mode to explain | A "Markdown" entry in the style list: two ways to make a heading, and a mode to find first |
| D31: Who reads the markdown? | `marked` (MIT, no dependencies of its own), only its lexer, which returns a list of parts | Our own reader: smaller, but cases such as `snake_case`, `2 * 3 * 4` and nested marks are easy to get wrong |
| D32: How is it drawn? | As SVG text, laid out by our own code like every other shape | HTML inside the SVG: exports to PNG and PDF do not draw it reliably |
| D33: What happens to older texts? | They are converted when opened (R106) | Reading them as markdown unchanged: headings would be lost, and `*` or `#` could change how a text looks |

`marked` is part of the first download, because shapes are drawn at once; the limit is 20 KB compressed. Version 18.4.2 needs 18 KB and is pinned, because 18.4.3 and later need 21 to 24 KB.

Trust boundary: the words may come from someone else's backup file. `marked` never produces HTML here, and React writes every part as plain text, so nothing in the words can run.

## Low-Level Design

- `domain/model/diagram.ts`: `TextNode` loses `style`; `TEXT_STYLES` and `TextStyle` are removed. `MAX_TEXT_LENGTH = 2_000` for texts; other labels keep 500.
- `domain/edit/details.ts`: `setTextFormat` becomes `setTextAlign`. `setText` uses the new limit.
- `data/schema.ts`: `SCHEMA_VERSION` becomes 8. `upgradeNode` uses `textAsMarkdown` to turn `style` into heading marks and escape the words of older texts, which were one paragraph.
- `data/backup/BackupCodecJson.ts`: no `style`, new limit.
- `ui/shapes/markdown.ts`: `readMarkdown(source): readonly Block[]`. A `Block` is a heading, paragraph or list item with its level and marker, and holds `Span`s: `{ text, bold, italic, struck, code }`. Unsupported parts become a span with the text as typed.
- `ui/shapes/markdownLayout.ts`: `layoutMarkdown(blocks, width, measure)` breaks spans into lines and gives each piece its position, and the total size. It takes over the sizes in `TEXT_LOOKS`.
- `ui/shapes/TextShape.tsx`: draws the pieces; `fitText` uses the layout. `cutLayout` leaves out lines that do not fit.
- `ui/shapes/text.ts`: fonts for italic, and bold with italic.
- `ui/canvas/LabelEditor.tsx`: a `markdown` option for the Enter key and the hint (R101), set by `ShapeNode` for texts.
- `ui/editor/TextFormatControls.tsx`: only the alignment buttons.

Earlier versions of the app ask for a reload instead of opening a converted diagram (R45), so going back needs a backup made before.

### Tasks

- T1: Reading and layout → verify: unit tests for each row of R99, R100 and nesting
- T2: Model, conversion of older texts and backup file → verify: unit tests with files of version 6 and 7, each heading, words full of markdown characters, 2,000 and 2,001 characters
- T3: Drawing, growing and cutting off → verify: unit tests for each alignment and a box that is too small
- T4: Remove the style list, change the edit field → verify: browser tests with the mouse and keyboard, accessibility check in both themes
- T5: Exports, documentation, all checks, a look at it in both themes → verify: every suite passes, download size within the limit

### Tests

| Requirement | Unit | Browser |
|---|---|---|
| R98 | | No style list; alignment from the canvas and the toolbar |
| R99, R100, R104 | Each kind, nested marks, HTML and links as typed | Look at a full example |
| R101 | | Enter, Ctrl+Enter, Escape, click elsewhere |
| R102, R106 | Limits; older texts drawn the same before and after | Open a diagram saved by version 7 |
| R103 | Growth, the 600 px limit, cutting off | A long note shows in full |
| R105 | Undo, copy, backup round trip | PNG, SVG and PDF export |

## Traceability

UI tests are in `tests/e2e/`. Other tests sit beside the code.

| Requirement | Code | Test |
|---|---|---|
| R98 | `ui/editor/TextFormatControls.tsx` | `EditorViewModel.test.ts`, `text.spec.ts` |
| R99, R100 | `ui/shapes/markdown.ts`, `ui/shapes/TextShape.tsx` | `markdown.test.ts`, `shapes.test.tsx`, `text.spec.ts` |
| R101 | `ui/canvas/LabelEditor.tsx` | `text.spec.ts`, `quality.spec.ts` |
| R102 | `domain/edit/details.ts`, `data/backup/BackupCodecJson.ts` | `edit.test.ts`, `BackupCodecJson.test.ts` |
| R103, R104 | `ui/shapes/markdownLayout.ts`, `ui/shapes/TextShape.tsx` | `shapes.test.tsx`, `text.spec.ts` |
| R105 | `ui/shapes/TextShape.tsx` | `text.spec.ts`, `EditorViewModel.test.ts` |
| R106 | `data/schema.ts`, `data/textAsMarkdown.ts` | `BackupCodecJson.test.ts`, `di/olderTexts.test.ts`, `text.spec.ts` |
