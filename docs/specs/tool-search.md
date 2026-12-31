# Search and Icons in the List of Tools
Status: 7 Documenting | done

## Requirements

The list on the left had 24 tools when this was written, and in a window 789 px high the last six needed scrolling.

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
| Proxy | forward |
| Reverse Proxy | nginx |
| Load Balancer | lb elb traffic |
| API Gateway | auth rate limit routing entry |
| Cache, Distributed Cache | redis memcached memory |
| Service | server api backend microservice |
| Worker | job task consumer background async cron |
| Database, Distributed Database | db sql nosql |
| Search Index | elasticsearch full text autocomplete |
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
- R118: The tools are always shown as icons. There is no list view, and nothing to choose.
- R119: Each section shows its tools in two columns, each with its name in small letters below it, on two lines if needed. On a Mac all 27 tools fit in a window 835 px high, and shorter ones scroll. Systems with wider letters put more names on two lines, and need a little more.
- R120: Sections are divided by a thin line.

### Out of scope
- Searching the icons from this field; the Icon tool has its own search
- A shortcut to reach the field, folding sections, recently used tools

## High-Level Design

| Decision | Choice | Rejected |
|---|---|---|
| D37: How are tools found? | By name and related words, as in the icon picker | By name only: "db", "redis" or "s3" would find nothing |
| D38: Where are the words in the field kept? | In the list itself. They are not part of the diagram | In `EditorViewModel` |
| D39: Is there a list view too? | No. With names below the icons it showed nothing more, in more height | A button to switch, as first built: one more control, and a setting to keep |
| D40: How are names shown with icons? | Always, below the icon | Only on hover, as first built: finding a tool meant going over the icons one by one |

No new dependency, and no change to stored diagrams.

## Low-Level Design

- `domain/model/tools.ts`: the related words, and `searchTools(query): readonly ToolSection[]`, without empty sections.
- `ui/editor/ShapePalette.tsx`: the field, outside the part that scrolls, and the message. It looks like the field of the icon picker.
- `ui/app.css`: two columns, with names close to their icon and far from the one below.
- `ui/editor/shortcuts.ts` already leaves keys typed in a field alone.

### Tasks

- T1: `searchTools` → verify: unit tests for names, related words, several words, no match and an empty query
- T2: The field → verify: browser tests with mouse and keyboard in a short window, accessibility check in both themes
- T3: Two columns with names → verify: browser tests for the columns and the names below the icons
- T4: README, changelog, all checks, a look in both themes → verify: every suite passes

## Traceability

| Requirement | Code | Test |
|---|---|---|
| R113, R115, R116, R117 | `ui/editor/ShapePalette.tsx` | `toolList.spec.ts` |
| R114 | `domain/model/tools.ts` | `tools.test.ts`, `toolList.spec.ts` |
| R118, R119 | `ui/editor/ShapePalette.tsx`, `ui/app.css` | `toolList.spec.ts` |
| R120 | `ui/app.css` | Looked at in both themes |

UI tests are in `tests/e2e/`. Other tests sit beside the code.
