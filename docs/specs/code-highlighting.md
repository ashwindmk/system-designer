# Code Highlighting
Status: 7 Documenting | done

Extends [more-tools.md](more-tools.md), where highlighting was out of scope. Requirement IDs continue from there.

## Requirements

### Problem
Format and Code blocks show all text in one colour, so longer samples are hard to read.

### Functional
- R71: Given a Format or Code block, then its text is coloured by the rules of its language: comments, text in quotes, numbers, keywords, and names (JSON keys, HTML tags and attributes, and types in the other languages). Everything else keeps the normal text colour.
- R72: Given the editor of a block, then its text is coloured in the same way while typing, and changes at once when another language is chosen.
- R73: Given text that is incomplete or not valid in its language, then it is still shown in full, exactly as typed. Only its colours may be wrong. A quote that is not closed colours its own line at most, unless the language allows it to span lines.
- R74: Exports are coloured too, always in the colours of the light theme, like everything else in them.
- R75: Highlighting changes no text, size or line of a block, and nothing is stored: existing diagrams are coloured when opened.

### Non-functional
- N1 still holds: 200 nodes and 300 arrows at 50 fps or better while dragging a node.
- N4 still holds: every colour has a contrast of at least 4.5:1 on its background, in both themes.
- N6 still holds: no new runtime dependency.

### Assumptions
- Highlighting follows spelling, not meaning: a word that starts with a capital counts as a type in the Code languages.

### Out of scope
Choosing colours, switching highlighting off, line numbers, detecting the language, more languages,
code inside other code (scripts and styles in HTML, expressions inside template strings), completing code.

## High-Level Design

| Question | Chosen | Rejected |
|---|---|---|
| D20: What splits the text into coloured parts? | One small reader of our own, with a table of rules per language | A library such as highlight.js: more exact in rare cases, but adds a dependency (N6), more to download, and HTML output that would have to be turned into SVG text |
| D21: How is the editor coloured? | The coloured text lies exactly behind the existing text field, whose own letters are transparent | A code editor component: a large dependency. An editable area of our own: undo, spelling and screen readers would have to be rebuilt |

| Component | Layer | Responsibility | Requirements |
|---|---|---|---|
| `shapes/highlight.ts` | ui | Split text into coloured parts | R71, R73, R75 |
| `shapes/palette.ts` | ui | The five colours per theme | R74, N4 |
| `shapes/CodeShape.tsx`, `shapes/TextLines.tsx` | ui | Draw the parts, on the canvas and in exports | R71, R74 |
| `editor/CodeField.tsx` | ui | Coloured text field | R72 |

Text is only ever drawn as text, never as markup, so a sample containing HTML stays harmless.

## Low-Level Design
```ts
type TokenKind = 'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'name';
interface Token { readonly kind: TokenKind; readonly text: string }
highlight(text: string, language: Language): readonly (readonly Token[])[]   // one list per line
```
- The parts of a line joined together always equal that line. This is what guarantees R73 and R75.
- A language is a list of patterns tried in order at the current place; the first match wins, and a character that matches nothing is plain. Comments and quoted text come first, so a keyword inside them is not coloured. Every pattern moves forward and none repeats inside a repetition, so long text cannot make it hang.
- Quoted text over several lines: template strings in JavaScript and TypeScript, raw strings in Go, `"""` in Java, Kotlin, Swift, Python and GraphQL, and `'''` in Python.
- The text is split as a whole and then into lines, because a comment can span lines. On a block, a line is first cut to the width as today, and its parts are cut to the same length.
- All parts use the same font and weight, so widths and block sizes do not change.
- In the editor, the layer behind is hidden from screen readers, ignores the pointer and follows the scroll position of the field. The caret and selection stay visible. When the system forces its own colours, the field shows its normal text and the layer is hidden.

### Tests
| Requirement | Unit | UI |
|---|---|---|
| R71 | One sample per language with every kind; keyword inside a comment and inside quotes | |
| R72 | | Type, change the language, scroll; field and layer line up in three engines |
| R73, R75 | Joined parts equal the text for all samples, each cut off at every character; 20,000 characters finish quickly | |
| R74, N4 | Contrast of every colour | Exported SVG has the light colours, also from the dark theme; export viewed; axe on the dialog |
| N1 | | Speed test |

### Tasks
Each is one commit that leaves every check green.
- T1: `highlight.ts`, colours, blocks and exports → verify: unit tests; export viewed
- T2: Coloured editor → verify: UI tests in three engines; dialog viewed in both themes
- T3: README, changelog and design docs → verify: full suite

## Traceability
| Requirement | Code | Test |
|---|---|---|
| R71, R73 | `ui/shapes/highlight.ts` | `highlight.test.ts` |
| R72 | `ui/editor/CodeField.tsx`, `ui/editor/CodeDialog.tsx` | `editor.spec.ts` |
| R74 | `ui/shapes/palette.ts`, `ui/shapes/CodeShape.tsx` | `contentBlock.test.tsx`, `export.spec.ts` |
| R75 | `ui/shapes/highlight.ts`, `ui/shapes/CodeShape.tsx` | `highlight.test.ts`, `contentBlock.test.tsx` |
| N1, N4 | `ui/shapes/highlight.ts`, `ui/shapes/palette.ts` | `speed.spec.ts`, `highlight.test.ts`, `quality.spec.ts` |
