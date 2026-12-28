# Contributing

For anything larger than a small fix, please open an issue first.

## Set up

```bash
npm install
npx playwright install chromium firefox webkit
```

## Checks

All of these must pass:

| Check | Command |
|---|---|
| Types, lint and layer rules | `npm run check` |
| Unit tests | `npm test` |
| UI tests | `npm run test:e2e` |

`npm run format` fixes formatting.

CI runs the same checks on every pull request, except the speed test (`tests/e2e/speed.spec.ts`), which needs a real graphics card. Run that one locally when you change the canvas or arrow routing.

## Where things go

Dependencies point inward, and `npm run check` enforces it:

| Folder | Holds | May import |
|---|---|---|
| `src/domain` | Diagram rules and interfaces | Nothing outside `domain` |
| `src/data` | Browser storage, files and images | `domain` |
| `src/ui` | Screens and their state | `domain` |
| `src/di` | Creates and connects objects | Everything |

React Flow is imported only in `src/ui/canvas`. The reasons are in the [high-level design](docs/high-level-design.md).

Use [Conventional Commits](https://www.conventionalcommits.org), and add user-visible changes to [CHANGELOG.md](CHANGELOG.md).
