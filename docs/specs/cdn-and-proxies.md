# CDN, Proxies, More Components and Panel Sections
Status: 7 Documenting | done

## Requirements

A design often has a CDN, a proxy or a reverse proxy, and today each has to be a plain shape with a typed name. The left panel is one list of 21 entries, which mixes drawing shapes with system components.

### Components
- R107: The left panel offers CDN, Proxy and Reverse Proxy. Each is dragged or clicked onto the canvas, and is named, resized, connected, copied, undone, saved and exported like Service.
- R108: Each has its own symbol, readable at 18 px in both themes. CDN is a globe with four edge locations around it. Proxy is several clients going through a box and out. Reverse Proxy is one request coming into a box and spreading to several servers.

- R121: The left panel also offers API Gateway, Worker and Search Index, which work in the same way. Their symbols are an open door, a cog, and lines of text with a magnifier. They came after the first release of the others.

### Icons
- R109: The icon picker offers CDN, a symbol in the colour of the other symbols, and Claude, a logo in its own colours. Searching "cdn" finds CDN, Cloudflare and Amazon CloudFront. Searching "claude", "anthropic" or "ai" finds Claude.

Cloudflare is already in the icon picker and does not change.

### Panel
- R110: The left panel has four sections with a line between them. Their names are not shown, but screen readers announce them:

| Section | Entries, in order |
|---|---|
| Notes | Requirements, Text |
| Shapes | Shape, Boundary, Line, Icon, Image |
| Components | Client, CDN, Proxy, Reverse Proxy, Load Balancer, API Gateway, Cache, Distributed Cache, Service, Worker, Database, Distributed Database, Search Index, Queue, Object Storage, External System |
| Code and data | Table, Format, Code, Mermaid |

- R111: Every entry can be reached by mouse and keyboard in a short window. The version line stays visible.

### Existing diagrams
- R112: Existing diagrams and backup files open unchanged. An earlier version of the app asks for a reload instead of opening a diagram saved by this one (R45).

### Out of scope
- Sections that can be folded, reordered or searched
- A separate Cloudflare component; the logo can be placed on or beside a CDN
- Logos of other proxies. NGINX is already there

### Assumptions
- "Proxy" is a forward proxy, on the side of the clients.

## High-Level Design

| Decision | Choice | Rejected |
|---|---|---|
| D34: How are the new components stored? | As three node types, like the other components | One type with a variant: less obvious in the panel, and unlike everything else |
| D35: Where do the symbols come from? | Drawn by us, like the queue and distributed ones, because Lucide has none for these | The nearest Lucide symbols: Proxy, Reverse Proxy and Load Balancer would be hard to tell apart |
| D36: Where does the Claude logo come from? | The CC0 collection of the other logos, through `scripts/importLogos.mjs` | Copying it by hand |

No new dependency. Logos remain trademarks of their owners, as for the existing ones.

## Low-Level Design

- `domain/model/nodeTypes.ts`: `cdn`, `proxy` and `reverseProxy`, with the size of the other components.
- `domain/model/tools.ts`: `TOOL_SECTIONS`, a list of `{ label, tools }`; `TOOLS` is every tool in them.
- `domain/model/iconNames.ts`: symbol `cdn`, logo `claude`.
- `ui/shapes/TrafficIcons.tsx`: `CdnIcon`, `ProxyIcon`, `ReverseProxyIcon`, used in `toolIcons.ts`; `CdnIcon` also in `iconSet.ts`.
- `ui/shapes/palette.ts`: colours for the three types. The proxies share the purple of Load Balancer; CDN is cyan.
- `ui/shapes/logoSet.ts`, `logoArt.ts`, `scripts/importLogos.mjs`: the Claude logo. The other logos must come out of the import unchanged.
- `ui/editor/ShapePalette.tsx`: one labelled group for each section.
- `data/schema.ts`: `SCHEMA_VERSION` becomes 9, and 10 with R121, because earlier versions do not know the new types and icons. Nothing is converted. Going back needs a backup made before.

### Tasks

- T1: Node types, symbols, colours, version 9 → verify: unit tests for drawing and the backup round trip, a version 8 file opens unchanged
- T2: CDN and Claude in the icon picker → verify: unit tests for searching; the import changes only the Claude line
- T3: Sections in the panel → verify: every tool is in exactly one section (unit); order, sections, short window and accessibility (browser)
- T4: README, changelog, all checks, a look in both themes and at an export → verify: every suite passes

### Tests

| Requirement | Unit | Browser |
|---|---|---|
| R107 | Backup round trip | Add each, rename one; look at an export |
| R108 | Each draws its symbol | Look at both themes |
| R109 | Search words | Look at both icons |
| R110, R111 | Each tool in one section | Order, sections, short window, accessibility check |
| R112 | Version 8 file | |

## Traceability

UI tests are in `tests/e2e/`. Other tests sit beside the code.

| Requirement | Code | Test |
|---|---|---|
| R107 | `domain/model/nodeTypes.ts` | `edit.test.ts`, `BackupCodecJson.test.ts`, `editor.spec.ts` |
| R121 | `domain/model/nodeTypes.ts`, `ui/shapes/toolIcons.ts` | `tools.test.ts`, `BackupCodecJson.test.ts`, `editor.spec.ts` |
| R108 | `ui/shapes/TrafficIcons.tsx`, `ui/shapes/palette.ts` | `shapes.test.tsx`, `editor.spec.ts` |
| R109 | `ui/shapes/iconSet.ts`, `ui/shapes/logoSet.ts` | `shapes.test.tsx` |
| R110, R111 | `domain/model/tools.ts`, `ui/editor/ShapePalette.tsx` | `tools.test.ts`, `editor.spec.ts`, `quality.spec.ts` |
| R112 | `data/schema.ts` | `BackupCodecJson.test.ts`, `DiagramRepositoryIndexedDb.test.ts` |
