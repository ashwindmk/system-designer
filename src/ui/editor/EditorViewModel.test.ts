import { beforeEach, describe, expect, test, vi } from 'vitest';
import { EMPTY_CONTENT, MAX_PICTURES_LENGTH, type Picture } from '../../domain/model/diagram';
import { err, ok, type Result } from '../../domain/model/result';
import type { ImportError } from '../../domain/ports/ImageImporter';
import { EditorViewModel } from './EditorViewModel';

const AT = { x: 0, y: 0 };

describe('EditorViewModel', () => {
  let editor: EditorViewModel;
  let imported: Promise<Result<Picture, ImportError>>;
  const state = () => editor.getSnapshot();
  const nodeIds = () => state().content.nodes.map(({ id }) => id);

  beforeEach(() => {
    let next = 0;
    editor = new EditorViewModel(
      () => `id${next++}`,
      () => ({ width: 300, height: 200 }),
      { read: () => imported },
      { draw: () => Promise.reject(new Error('Not used')) },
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

  test('formats every selected text in one undoable step, and grows a text that is edited', () => {
    editor.add('text', AT);
    editor.add('service', AT);
    editor.add('text', AT);
    editor.selectAll();
    editor.setSelectedTextFormats({ style: 'h2', align: 'left' });
    const heading = { style: 'h2', align: 'left', width: 300, height: 200 };
    expect(state().content.nodes).toMatchObject([heading, { type: 'service' }, heading]);
    editor.undo();
    const plain = { style: 'regular', align: 'center', width: 160, height: 40 };
    expect(state().content.nodes).toMatchObject([plain, { type: 'service' }, plain]);

    editor.startEditing('id0');
    editor.finishEditing('Orders');
    expect(state().content.nodes[0]).toMatchObject({ label: 'Orders', width: 300, height: 200 });
  });

  test('adds an icon only once it is chosen, in one undoable step', () => {
    editor.add('icon', AT);
    expect(state()).toMatchObject({
      content: EMPTY_CONTENT,
      adding: { type: 'icon', at: AT },
      canUndo: false,
    });
    editor.cancelAdding();
    editor.addIcon('redis');
    expect(state()).toMatchObject({ content: EMPTY_CONTENT, adding: null });

    editor.add('icon', AT);
    editor.addIcon('redis');
    expect(state().content.nodes).toMatchObject([{ type: 'icon', icon: 'redis', label: '' }]);
    expect(state().adding).toBeNull();
    expect(state().selection.size).toBe(1);
    editor.undo();
    expect(state()).toMatchObject({ content: EMPTY_CONTENT, canUndo: false });
  });

  test('opening another diagram forgets an icon being chosen', () => {
    editor.add('icon', AT);
    editor.open(EMPTY_CONTENT);
    expect(state().adding).toBeNull();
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

  test('adds and changes a drawing in one undo step each', () => {
    const drawing = (text: string) => ({
      label: 'Login',
      text,
      picture: { source: text, width: 10, height: 5 },
    });
    editor.add('mermaid', AT);
    expect(state()).toMatchObject({ content: EMPTY_CONTENT, adding: { type: 'mermaid' } });
    editor.saveDrawing(drawing('pie'));
    expect(state().adding).toBeNull();
    expect(state().content.nodes).toMatchObject([{ type: 'mermaid', text: 'pie', label: 'Login' }]);
    editor.startEditing('id0');
    editor.saveDrawing(drawing('gantt'));
    expect(state()).toMatchObject({ editing: null, content: { nodes: [{ text: 'gantt' }] } });
    editor.undo();
    expect(state().content.nodes).toMatchObject([{ text: 'pie' }]);
    editor.undo();
    expect(state()).toMatchObject({ content: EMPTY_CONTENT, canUndo: false });
  });

  describe('adding an image', () => {
    const FILE = new Blob();
    const picture = (length = 10): Picture => ({
      source: 'x'.repeat(length),
      width: 10,
      height: 5,
    });

    test('takes one undo step, once a file is chosen', async () => {
      imported = Promise.resolve(ok(picture()));
      expect(await editor.addImage(FILE)).toBeNull();
      editor.add('image', AT);
      expect(state()).toMatchObject({ content: EMPTY_CONTENT, canUndo: false });
      expect(await editor.addImage(FILE)).toBeNull();
      expect(state()).toMatchObject({ adding: null, content: { nodes: [{ type: 'image' }] } });
      expect([...state().selection]).toEqual(nodeIds());
      editor.undo();
      expect(state()).toMatchObject({ content: EMPTY_CONTENT, canUndo: false });
    });

    test('keeps waiting for another file when one is refused', async () => {
      imported = Promise.resolve(err({ kind: 'unreadable' }));
      editor.add('image', AT);
      expect(await editor.addImage(FILE)).toEqual({ kind: 'unreadable' });
      expect(state().adding).toEqual({ type: 'image', at: AT });
    });

    test.each<[string, () => void]>([
      ['cancelling', () => editor.cancelAdding()],
      ['opening another diagram', () => editor.open(EMPTY_CONTENT)],
      [
        'cancelling and starting again',
        () => {
          editor.cancelAdding();
          editor.add('image', AT);
        },
      ],
    ])('drops a picture that arrives after %s', async (_case, interrupt) => {
      imported = Promise.resolve(ok(picture()));
      editor.add('image', AT);
      const added = editor.addImage(FILE);
      interrupt();
      await added;
      expect(state().content).toBe(EMPTY_CONTENT);
    });

    test('is refused when the diagram would hold too many, as is a copy', async () => {
      const add = async (length: number): Promise<void> => {
        imported = Promise.resolve(ok(picture(length)));
        editor.add('image', AT);
        await editor.addImage(FILE);
      };
      await add(MAX_PICTURES_LENGTH - 5);
      expect(state().tooManyPictures).toBe(false);
      await add(6);
      expect(state().tooManyPictures).toBe(true);
      editor.dismissTooManyPictures();
      editor.duplicateSelection();
      expect(state().tooManyPictures).toBe(true);
      expect(nodeIds()).toHaveLength(1);
      editor.move(state().selection, { x: 10, y: 0 });
      expect(state().content.nodes).toMatchObject([{ x: -10 }]);
    });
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
