import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Picture } from '../../domain/model/diagram';
import { err, ok, type Result } from '../../domain/model/result';
import type { DrawError } from '../../domain/ports/DiagramDrawer';
import { DrawingPreview } from './DrawingPreview';

type Drawn = Result<Picture, DrawError>;

const picture = (source: string): Picture => ({ source, width: 1, height: 1 });
let calls: { readonly text: string; readonly finish: (result: Drawn) => void }[];
let preview: DrawingPreview;

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  preview = new DrawingPreview({
    draw: (text) => new Promise((finish) => calls.push({ text, finish })),
  });
});
afterEach(() => {
  vi.useRealTimers();
});

test('waits for a pause in typing', () => {
  for (const text of ['p', 'pi', 'pie']) {
    preview.change(text);
    vi.advanceTimersByTime(100);
  }
  expect(calls).toEqual([]);
  vi.advanceTimersByTime(300);
  expect(calls.map(({ text }) => text)).toEqual(['pie']);
});

test('drops a result that is older than the text', async () => {
  const first = preview.draw('a');
  const second = preview.draw('b');
  calls[1]?.finish(ok(picture('B')));
  calls[0]?.finish(ok(picture('A')));
  await Promise.all([first, second]);
  expect(preview.getSnapshot().drawing).toEqual({ text: 'b', picture: picture('B') });

  const third = preview.draw('c');
  preview.change('cd');
  calls[2]?.finish(ok(picture('C')));
  await third;
  expect(preview.getSnapshot().drawing?.text).toBe('b');
});

test('keeps the last good picture beside an error, until the text is right again', async () => {
  const draw = async (text: string, result: Drawn): Promise<void> => {
    const done = preview.draw(text);
    calls.at(-1)?.finish(result);
    await done;
  };
  await draw('a', ok(picture('A')));
  await draw('b', err({ kind: 'unavailable' }));
  expect(preview.getSnapshot()).toMatchObject({
    drawing: { text: 'a' },
    error: { kind: 'unavailable' },
  });
  await draw('c', ok(picture('C')));
  expect(preview.getSnapshot()).toMatchObject({ drawing: { text: 'c' }, error: null });
});
