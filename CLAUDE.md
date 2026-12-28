# System Designer

Browser-based editor for system design diagrams. No backend.
Requirements: `docs/specs/diagram-editor.md`. Designs: `docs/high-level-design.md`, `docs/low-level-design.md`.

| Purpose             | Command            |
| ------------------- | ------------------ |
| Build               | `npm run build`    |
| Lint and type-check | `npm run check`    |
| Unit tests          | `npm test`         |
| UI tests            | `npm run test:e2e` |
| Run locally         | `npm run dev`      |

Dependencies point inward: `ui` and `data` import `domain`; only `di` and `main.tsx` import everything. `npm run check` enforces this.
React Flow is imported only in `src/ui/canvas`.
