import { beforeEach, describe, expect, test, vi } from 'vitest';
import { EMPTY_CONTENT } from '../../domain/model/diagram';
import { EditorViewModel } from './EditorViewModel';

const AT = { x: 0, y: 0 };

describe('EditorViewModel', () => {
  let editor: EditorViewModel;
  const state = () => editor.getSnapshot();
  const nodeIds = () => state().content.nodes.map(({ id }) => id);

  beforeEach(() => {
    let next = 0;
    editor = new EditorViewModel(
      () => `id${next++}`,
      () => ({ width: 300, height: 200 }),
    );
  });

  test('selects a new node and can undo and redo adding it', () => {
    editor.add('service', AT);
    expect([...state().selection]).toEqual(['id0']);
    editor.undo();
    expect(state()).toMatchObject({ content: EMPTY_CONTENT, canUndo: false, canRedo: true });
    expect(state().selection.size).toBe(0);
    editor.redo();
    expect(nodeIds()).toEqual(['id0']);
  });

  test('adds an icon only once it is chosen, in one undoable step', () => {
    editor.add('icon', AT);
    expect(state()).toMatchObject({ content: EMPTY_CONTENT, iconSpot: AT, canUndo: false });
    editor.cancelAddingIcon();
    editor.addIcon('redis');
    expect(state()).toMatchObject({ content: EMPTY_CONTENT, iconSpot: null });

    editor.add('icon', AT);
    editor.addIcon('redis');
    expect(state().content.nodes).toMatchObject([{ type: 'icon', icon: 'redis', label: '' }]);
    expect(state().iconSpot).toBeNull();
    expect(state().selection.size).toBe(1);
    editor.undo();
    expect(state()).toMatchObject({ content: EMPTY_CONTENT, canUndo: false });
  });

  test('opening another diagram forgets an icon being chosen', () => {
    editor.add('icon', AT);
    editor.open(EMPTY_CONTENT);
    expect(state().iconSpot).toBeNull();
  });

  test('adding repeatedly in one place never stacks nodes exactly', () => {
    for (let i = 0; i < 3; i++) editor.addNear('service', AT);
    expect(new Set(state().content.nodes.map(({ x, y }) => `${x},${y}`)).size).toBe(3);
  });

  test('adds, styles, copies and deletes lines like shapes', () => {
    for (let i = 0; i < 2; i++) editor.addNear('line', AT);
    expect(state().content.lines.map(({ start }) => start)).toMatchObject([{ x: -80 }, { x: -60 }]);
    editor.selectAll();
    editor.styleSelectedLines({ heads: 'both' });
    expect(state().content.lines.map(({ heads }) => heads)).toEqual(['both', 'both']);
    editor.copySelection();
    editor.deleteSelection();
    expect(state().content).toEqual(EMPTY_CONTENT);
    editor.paste();
    expect(state().content.lines).toHaveLength(2);
    expect(state().selection.size).toBe(2);
  });

  test('one undo restores a deleted node together with its arrows', () => {
    editor.add('service', AT);
    editor.add('database', { x: 400, y: 0 });
    editor.connect('id0', 'id1');
    editor.changeSelection([
      { id: 'id0', selected: true },
      { id: 'id2', selected: false },
    ]);
    const before = state().content;
    editor.deleteSelection();
    expect(state().content).toMatchObject({ nodes: [{ id: 'id1' }], arrows: [] });
    editor.undo();
    expect(state().content).toBe(before);
  });

  test('styles every selected arrow in one step', () => {
    editor.add('service', AT);
    editor.add('database', { x: 400, y: 0 });
    editor.connect('id0', 'id1');
    editor.connect('id1', 'id0');
    const before = state().content;
    editor.selectAll();
    editor.styleSelectedArrows({ line: 'dashed' });
    expect(state().content.arrows.map(({ line }) => line)).toEqual(['dashed', 'dashed']);
    editor.undo();
    expect(state().content).toBe(before);
  });

  test('finishing an edit saves the label and cancelling does not', () => {
    editor.add('service', AT);
    editor.startEditing('id0');
    editor.cancelEditing();
    editor.finishEditing('ignored');
    expect(state().content.nodes[0]?.label).toBe('Service');
    editor.startEditing('id0');
    editor.finishEditing('Orders');
    expect(state()).toMatchObject({ editing: null, content: { nodes: [{ label: 'Orders' }] } });
  });

  test('repeated pastes land beside each other and are selected', () => {
    editor.add('service', AT);
    editor.copySelection();
    editor.paste();
    editor.paste();
    expect(state().content.nodes.map(({ x }) => x)).toEqual([-80, -60, -40]);
    expect(state().selection).toEqual(new Set([state().content.nodes[2]?.id]));
  });

  test('duplicating leaves the clipboard alone', () => {
    editor.add('service', AT);
    editor.duplicateSelection();
    expect(nodeIds()).toHaveLength(2);
    editor.paste();
    expect(nodeIds()).toHaveLength(2);
  });

  test('the clipboard survives opening another diagram, history does not', () => {
    editor.add('service', AT);
    editor.copySelection();
    editor.open(EMPTY_CONTENT);
    expect(state().canUndo).toBe(false);
    editor.paste();
    expect(nodeIds()).toHaveLength(1);
  });

  test('reports edits, undo and redo, but not opening or edits that change nothing', () => {
    const listener = vi.fn();
    editor.onContentChange(listener);
    editor.open(EMPTY_CONTENT);
    editor.deleteSelection();
    expect(listener).not.toHaveBeenCalled();
    editor.add('service', AT);
    editor.undo();
    editor.redo();
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
