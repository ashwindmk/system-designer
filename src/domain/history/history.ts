import type { DiagramContent } from '../model/diagram';

export const HISTORY_LIMIT = 100;

export interface History {
  readonly past: readonly DiagramContent[];
  readonly present: DiagramContent;
  /** Next redo first. */
  readonly future: readonly DiagramContent[];
}

export const startHistory = (present: DiagramContent): History => ({
  past: [],
  present,
  future: [],
});

export function record(history: History, next: DiagramContent): History {
  if (next === history.present) return history;
  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
  };
}

export function undo(history: History): History {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redo(history: History): History {
  const [next, ...future] = history.future;
  if (!next) return history;
  return { past: [...history.past, history.present], present: next, future };
}
