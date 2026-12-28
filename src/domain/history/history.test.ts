import { describe, expect, test } from 'vitest';
import { addNode } from '../edit/nodes';
import { type DiagramContent, EMPTY_CONTENT } from '../model/diagram';
import { HISTORY_LIMIT, record, redo, startHistory, undo } from './history';

const step = (content: DiagramContent, id: string): DiagramContent =>
  addNode(content, { id, type: 'service', at: { x: 0, y: 0 } });

describe('history', () => {
  test('undo and redo move through every recorded change', () => {
    const one = step(EMPTY_CONTENT, 'a');
    const two = step(one, 'b');
    const history = record(record(startHistory(EMPTY_CONTENT), one), two);

    expect(undo(history).present).toBe(one);
    expect(undo(undo(history)).present).toBe(EMPTY_CONTENT);
    expect(redo(redo(undo(undo(history)))).present).toBe(two);
  });

  test('undo and redo do nothing at either end', () => {
    const history = startHistory(EMPTY_CONTENT);
    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });

  test('an edit that changes nothing is not recorded', () => {
    const history = startHistory(EMPTY_CONTENT);
    expect(record(history, EMPTY_CONTENT)).toBe(history);
  });

  test('a new edit clears redo', () => {
    const history = undo(record(startHistory(EMPTY_CONTENT), step(EMPTY_CONTENT, 'a')));
    expect(record(history, step(EMPTY_CONTENT, 'b')).future).toEqual([]);
  });

  test('exactly the last 100 changes can be undone', () => {
    const contents = [EMPTY_CONTENT];
    let history = startHistory(EMPTY_CONTENT);
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) {
      const next = step(EMPTY_CONTENT, `n${i}`);
      contents.push(next);
      history = record(history, next);
    }
    for (let i = 0; i < HISTORY_LIMIT; i++) history = undo(history);
    expect(history.present).toBe(contents[5]);
    expect(undo(history)).toBe(history);
  });
});
