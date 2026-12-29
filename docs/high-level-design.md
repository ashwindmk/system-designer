# System Designer: High-Level Design

Requirement IDs (R1, N1) refer to the [requirements](specs/diagram-editor.md). Later additions have their own design: [richer diagrams](specs/richer-diagrams.md) and [more tools](specs/more-tools.md).

## Approaches compared
| | A. React Flow + own domain model | B. Hand-built SVG canvas | C. Embed tldraw or Excalidraw |
|---|---|---|---|
| We write | Shapes, rules, storage, export | All of A, plus pan/zoom, drag, resize, box-select, arrow hit-testing | Mostly restrictions on an existing editor |
| Dependency risk | One MIT library | None | tldraw needs a licence key in production; Excalidraw is MIT but hand-drawn by design |
| Fit with requirements | Close: connected nodes are its purpose | Exact | Poor: freeform tools must be hidden, typed nodes added |
| Gives up | Canvas behaviour bounded by the library | Weeks of solved problems and browser edge cases | Control over look, data model and simplicity |

**Chosen: A.** It is also the simplest that meets the requirements.
It gives up full control of canvas interaction. React Flow is confined to `ui/canvas`, so replacing it would not touch rules, storage or files.

## Stack
TypeScript (strict), React, Vite, `@xyflow/react`, `idb`, `jspdf` (loaded only on PDF export), `mermaid` (loaded only by its dialog), `lucide-react` icons.
Tests: Vitest, `fake-indexeddb`, Playwright. Output is static files; any static host works.

## Components
```mermaid
flowchart LR
  subgraph ui
    Screens[Screens: palette, toolbar, diagram list]
    Canvas[Canvas: React Flow adapter]
    Shapes[Shapes: SVG drawing]
    VM[EditorViewModel]
    DS[DocumentSession]
    EVM[ExportViewModel]
    TVM[ThemeViewModel]
    LVM[LibraryViewModel]
  end
  subgraph domain
    Model[Model and edit rules]
    History[History]
    Ports[Interfaces: repository, file codec, image encoder and importer, settings]
  end
  subgraph data
    IDB[IndexedDB repository]
    JSON[JSON file codec]
    IMG[PNG and PDF encoder]
    IMP[Picture importer]
    SET[localStorage settings]
  end
  Screens --> VM
  Screens --> LVM
  Canvas --> VM
  Canvas --> Shapes
  VM --> Model
  VM --> History
  VM --> Ports
  Screens --> EVM
  Screens --> TVM
  DS --> VM
  DS --> Ports
  LVM --> DS
  LVM --> Ports
  EVM --> DS
  EVM --> Shapes
  EVM --> Ports
  TVM --> Ports
  IDB -.implements.-> Ports
  JSON -.implements.-> Ports
  IMG -.implements.-> Ports
  IMP -.implements.-> Ports
  SET -.implements.-> Ports
```
`di` creates the `data` objects and passes them to the ViewModels.

| Component | Layer | One responsibility | Requirements |
|---|---|---|---|
| Model and edit rules | domain | Pure functions: diagram in, new diagram out | R1-R3, R5, R7-R12 |
| History | domain | Undo and redo stacks of diagram snapshots | R13 |
| Interfaces | domain | Contracts for storage, files, images, settings | R15-R23 |
| Canvas | ui | Translate React Flow events to edits, and the diagram to React Flow nodes | R1, R3, R5-R9, R11, N1 |
| Shapes | ui | Draw each node and arrow as SVG, on canvas and in exports | R2, R9, R19 |
| Screens | ui | Palette, toolbar, inline labels, dialogs, warnings, theme | R2, R4, R9, R14, R15, R17, R18, R20, R22, R23, N2, N4 |
| EditorViewModel | ui | Content, selection, clipboard and history of the open diagram | R5, R10, R13, R14 |
| DocumentSession | ui | Autosave, and conflicts with other tabs | R16-R18 |
| ExportViewModel | ui | Turn the open diagram into a file | R19, R20 |
| ThemeViewModel | ui | Follow the system theme or the user's choice | R23 |
| LibraryViewModel | ui | List, create, rename, delete, open and save files | R15, R21, R22 |
| IndexedDB repository | data | Store diagrams; detect conflicting saves; announce saves to other tabs | R15-R18 |
| JSON file codec | data | Read, validate and write backup files | R21, R22 |
| PNG and PDF encoder | data | Turn an SVG string into a PNG or PDF | R19 |
| Picture importer | data | Turn an uploaded file into a new, safe picture | R68, R69 |
| localStorage settings | data | Remember theme and last open diagram | R16, R23 |

N3 is met by having no network code; a content security policy blocks outgoing connections.

## Data flow
- **Edit:** canvas event -> ViewModel -> edit rule returns a new diagram -> History records it -> screen redraws -> save within 1 second. During a drag only React Flow's state changes; the edit is applied once on release, so it is one undo step.
- **Export:** diagram -> Shapes produce one light-themed SVG string -> saved directly, or encoded as PNG or PDF.

## Sources of truth
| Data | Source of truth |
|---|---|
| Open diagram | EditorViewModel in memory; React Flow holds only a projection and in-progress drags |
| Saved diagrams | IndexedDB, each with a revision number |
| Theme, last open diagram | localStorage |
| Undo history, selection | Memory only; lost on reload |

## External dependencies and failure
| Dependency | Failure | Behaviour |
|---|---|---|
| IndexedDB | Full, blocked or unavailable | Editing continues in memory; persistent warning with file backup button |
| IndexedDB | Revision changed by another tab | Save refused; user picks "Load other version" or "Keep mine as a copy" |
| BroadcastChannel | Message missed | Warning comes later, at the next save, from the revision check; no overwrite |
| localStorage | Blocked | System theme and first diagram in the list are used |
| Image encoding | Canvas too large or out of memory | Scale is reduced to fit browser limits; if it still fails, an error suggests SVG |
| PDF code chunk | Fails to load | Error with retry; other exports still work |

## Trust boundaries
- Opened backup files and uploaded pictures are the only untrusted input. The size, version, types, ranges and references of a backup are validated before use. A picture is redrawn, and only the drawing is kept.
- Labels are always treated as text and escaped in SVG, never inserted as HTML.
- There are no secrets, users or permissions.

## Decisions
| ID | Decision | Reason | Rejected |
|---|---|---|---|
| D1 | Our own versioned diagram format, used in IndexedDB and JSON files | Saved work outlives any library | Storing React Flow objects |
| D2 | Absolute node positions plus an optional `boundaryId` | Deleting a boundary or leaving it changes no coordinates; allows nesting later | Positions relative to the parent |
| D3 | IndexedDB | A transaction makes "check revision, then write" atomic across tabs; larger quota | localStorage: about 5 MB, no transactions |
| D4 | Undo by immutable snapshots | Every edit is reversible with no per-edit undo code; unchanged nodes are shared in memory | Command pattern with inverse operations |
| D5 | PDF contains a high-resolution image | Matches the canvas exactly and supports every language | Vector PDF: sharper with selectable text, but non-Latin labels need embedded fonts |
| D6 | No state library; ViewModels are plain classes | A few small ViewModels do not justify one | Redux, Zustand |
| D7 | MIT licence for this project | Simple and permissive; every shipped dependency is MIT or ISC; test-only tools add Apache-2.0 and MPL-2.0 | Apache-2.0: adds a patent grant, more text; GPL: restricts reuse |

## Risks
- N1 (50 fps at 200 nodes) was measured and met; `speed.spec.ts` guards it. Dragging all 200 nodes at once drops to about 23 fps in Firefox.
- Safari can delete site data after 7 days of browser use without a visit to the site. The app requests persistent storage, but the browser may refuse; the JSON backup remains the protection.
