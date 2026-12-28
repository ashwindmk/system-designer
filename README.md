# System Designer

A small browser-based editor for system design diagrams: drag in services, databases and queues, connect them, and export the result for a design doc.

Everything stays in your browser. There is no account, server or tracking.

## Features

- Ten shapes: client, service, database, cache, queue, load balancer, object storage, external system, text and boundary
- Arrows that stay attached: solid for synchronous, dashed for asynchronous, one-way or two-way
- Boundaries, such as a VPC or region, that move alone or carry their contents
- Several diagrams, saved automatically in the browser
- Export to PNG, SVG and PDF, and to a backup file you can open again
- Light and dark themes

## Your data

Diagrams are stored in this browser, on this device. **Clearing the browser's site data deletes them**, and Safari may do so by itself after 7 days without a visit. To keep a diagram safe or move it, use Export > Backup file.

## Controls

| Action | How |
|---|---|
| Add a shape | Drag it from the list, or click it |
| Connect | Drag from a dot on a shape's edge to another shape |
| Edit a label | Double-click; Enter saves, Escape cancels |
| Select several | Drag a box on empty canvas, or Shift-click |
| Place freely, without guides or grid | Hold Alt/Option while dragging |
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
