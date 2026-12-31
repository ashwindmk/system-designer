<img src="public/icon.svg" alt="" width="72" height="72">

# System Designer

A small browser-based editor for system design diagrams: drag in services, databases and queues, connect them, and export the result for a design doc.

**[Open System Designer](https://ashwindmk.github.io/system-designer/)**, or [run it locally](#run-it-locally).

Everything stays in your browser. There is no account, server or tracking.

## Features

- A list of tools you can search
- Numbered requirements with checkboxes, next to the design they lead to
- Shapes for clients, services, workers, single and distributed databases and caches, queues, CDNs, proxies, reverse proxies, load balancers, API gateways, search indexes, object storage and external systems
- Plain boxes, ovals and clouds
- Text written as markdown, with headings, bold, italic, code and lists, aligned left, centre or right
- Almost 200 icons to place on their own, with or without text: users, devices and clouds, and logos such as AWS, Azure, Cloudflare, Redis, Kafka and Claude
- Arrows that stay attached: solid for synchronous, dashed for asynchronous, one-way or two-way
- Free lines, solid or dashed, with or without arrowheads, whose ends stick to a shape when dropped on one
- Boundaries, such as a subnet in a VPC in a region, that move alone or carry their contents, drawn as a box, oval or cloud
- Plain shapes that can be a box, oval or cloud
- Database tables with columns, types and keys
- Payloads in JSON, HTML, Protobuf or GraphQL, and code in JavaScript, TypeScript, Java, Kotlin, Swift, Go or Python, coloured by language
- Mermaid diagrams, written as text with a live preview
- Pictures from PNG, JPG, WebP and SVG files
- Guides that line shapes up as you drag
- Several diagrams, saved automatically in the browser
- Export to PNG, SVG and PDF, and to a backup file you can open again
- Light and dark themes

## Your data

Diagrams are stored in this browser, on this device. The online version and a local one keep separate lists. **Clearing the browser's site data deletes them**, and Safari may do so by itself after 7 days without a visit. To keep a diagram safe or move it, use Export > Backup file.

## Controls

| Action | How |
|---|---|
| Add a shape | Drag it from the list, or click it |
| Connect | Drag from a dot on a shape's edge to another shape |
| Move a line, or one end of it | Drag the line, or select it and drag a round handle |
| Edit a label | Double-click; Enter saves, Escape cancels |
| Write a text | Double-click and type markdown; Enter starts a new line, Ctrl/Cmd + Enter saves, Escape cancels |
| Align a text | Select it, then use the buttons above it |
| Add or remove the text of an icon or image | Double-click it |
| Tick a requirement | Click its checkbox |
| Edit requirements, a table, a format, code or Mermaid | Double-click, or the pencil button; Ctrl/Cmd + Enter saves, Escape cancels |
| Select several | Drag a box on empty canvas, or Shift-click |
| Place freely, without guides, grid or sticking | Hold Alt/Option while dragging |
| Pan | Scroll, or hold Space and drag |
| Zoom | Pinch, or Ctrl/Cmd + scroll |
| Undo, redo | Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z |
| Copy, paste, duplicate | Ctrl/Cmd + C, V, D |
| Select all | Ctrl/Cmd + A |
| Move the selection | Arrow keys |

## Run it locally

Needs Node.js 24.

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist/`, which any static web host can serve.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

Symbols come from [Lucide](https://lucide.dev) (ISC). Logos come from [gilbarbara/logos](https://github.com/gilbarbara/logos) (CC0) and remain trademarks of their owners; showing them implies no endorsement.

The build lists the licences of all bundled libraries in `dist/licenses.txt`, which is published with the app.
