# Search and Views in the List of Tools
Status: 7 Documenting | done

## Requirements

The list on the left has 24 tools, and in a window 789 px high the last six need scrolling.

- R113: A search field stays above the list, however far the list is scrolled.
- R114: Given words in the field, only tools whose name or related words contain all of them are shown, in any case. Sections without a match are hidden.

| Tool | Related words |
|---|---|
| Requirements | list checkbox functional |
| Shape | box rectangle round oval circle cloud |
| Boundary | group region vpc subnet container |
| Line | arrow connector |
| Text | markdown heading title note |
| Icon | logo aws symbol |
| Image | picture photo png svg |
| Client | browser user mobile web app |
| CDN | content delivery edge |
| Proxy | forward gateway |
| Reverse Proxy | gateway nginx |
| Load Balancer | lb elb traffic |
| Cache, Distributed Cache | redis memcached memory |
| Service | server api backend microservice |
| Database, Distributed Database | db sql nosql |
| Queue | kafka message broker stream event |
| Object Storage | s3 blob bucket file |
| External System | third party internet |
| Table | database schema column entity |
| Format | json html protobuf graphql payload |
| Code | snippet program |
| Mermaid | diagram sequence flowchart |

- R115: Given at least one match, Enter adds the first one in the middle of the view, as a click does, and empties the field. Given no match, Enter does nothing.
- R116: Escape empties the field. Clicking or dragging a tool keeps the words.
- R117: With no match, "No tools found" is shown and announced by screen readers. Keys such as Delete and Ctrl/Cmd+Z act on the words, not on the diagram, while the field has focus.

- R118: Beside the field, one button switches between a list, which is the default, and icons. Like the theme button, it shows what it switches to. The choice is remembered in the browser.
- R119: As icons, each section shows its tools in two columns, each with its name in small letters below it, on two lines if needed. Everything else works as in the list. They need less height than the list. On a Mac all 24 tools fit in a window 789 px high; systems with wider letters put more names on two lines, and may scroll a little.
- R120: The list is tighter: tools are 28 px high instead of 34, without gaps, and a thin line takes the place of each heading.

### Out of scope
- Searching the icons from this field; the Icon tool has its own search
- A shortcut to reach the field, folding sections, recently used tools

## High-Level Design

| Decision | Choice | Rejected |
|---|---|---|
| D37: How are tools found? | By name and related words, as in the icon picker | By name only: "db", "redis" or "s3" would find nothing |
| D38: Where are the words in the field kept? | In the list itself. They are not part of the diagram | In `EditorViewModel` |
| D39: Where is the view remembered? | With the theme, in `SettingsStore` | In the diagram: it is a habit of the user, not part of a drawing |
| D40: How are names shown with icons? | Always, below the icon | Only on hover, as first built: finding a tool meant going over the icons one by one |

No new dependency, and no change to stored diagrams.

## Low-Level Design

- `domain/model/tools.ts`: the related words, and `searchTools(query): readonly ToolSection[]`, without empty sections.
- `ui/editor/ShapePalette.tsx`: the field, outside the part that scrolls, and the message. It looks like the field of the icon picker.
- `domain/ports/SettingsStore.ts`, `data/settings/SettingsStoreLocal.ts`: `toolView` and `setToolView`, `'list' | 'icons'`.
- `ui/editor/ToolListViewModel.ts`: holds the view and saves it, like `ThemeViewModel`.
- `ui/app.css`: both views use the same buttons.
- `ui/editor/shortcuts.ts` already leaves keys typed in a field alone.

### Tasks

- T1: `searchTools` → verify: unit tests for names, related words, several words, no match and an empty query
- T2: The field → verify: browser tests with mouse and keyboard in a short window, accessibility check in both themes
- T3: The two views and the tighter list → verify: unit test for remembering; browser tests for names below the icons, a reload, and less height than the list
- T4: README, changelog, all checks, a look in both themes → verify: every suite passes

## Traceability

| Requirement | Code | Test |
|---|---|---|
| R113, R115, R116, R117 | `ui/editor/ShapePalette.tsx` | `toolList.spec.ts` |
| R114 | `domain/model/tools.ts` | `tools.test.ts`, `toolList.spec.ts` |
| R118 | `ui/editor/ToolListViewModel.ts`, `data/settings/SettingsStoreLocal.ts` | `SettingsStoreLocal.test.ts`, `toolList.spec.ts` |
| R119 | `ui/editor/ShapePalette.tsx`, `ui/app.css` | `toolList.spec.ts` |
| R120 | `ui/app.css` | Looked at in both themes |

UI tests are in `tests/e2e/`. Other tests sit beside the code.
