import { type ReactElement, type ReactNode, useMemo, useRef, useSyncExternalStore } from 'react';
import { isEmpty } from '../../domain/model/diagram';
import { type CanvasActions, type CanvasHandle, DiagramCanvas } from '../canvas/DiagramCanvas';
import { Modal } from '../Modal';
import type { Palette } from '../shapes/palette';
import type { MeasureText } from '../shapes/text';
import { CodeDialog } from './CodeDialog';
import type { EditorViewModel } from './EditorViewModel';
import { IconPicker } from './IconPicker';
import { ImageDialog } from './ImageDialog';
import { MermaidDialog } from './MermaidDialog';
import { RequirementsDialog } from './RequirementsDialog';
import { ShapePalette } from './ShapePalette';
import { useShortcuts } from './shortcuts';
import { TableDialog } from './TableDialog';
import { Toolbar } from './Toolbar';
import type { ToolListViewModel } from './ToolListViewModel';

interface EditorScreenProps {
  readonly editor: EditorViewModel;
  readonly toolList: ToolListViewModel;
  /** Identifies the open diagram; the canvas starts fresh, fitted to view, when it changes. */
  readonly diagramKey: string;
  readonly palette: Palette;
  readonly measure: MeasureText;
  readonly toolbarStart?: ReactNode;
  readonly toolbarEnd?: ReactNode;
  readonly notice?: ReactNode;
}

export function EditorScreen(props: EditorScreenProps): ReactElement {
  const { editor, toolList, diagramKey, palette, measure, toolbarStart, toolbarEnd, notice } =
    props;
  const state = useSyncExternalStore(editor.subscribe, editor.getSnapshot);
  const canvas = useRef<CanvasHandle>(null);
  useShortcuts(editor);

  const actions = useMemo<CanvasActions>(
    () => ({
      onAdd: (tool, at) => editor.add(tool, at),
      onMove: (ids, delta) => editor.move(ids, delta),
      onResize: (id, rect) => editor.resize(id, rect),
      onSetAttached: (id, attached) => editor.setAttached(id, attached),
      onSetOutline: (outline) => editor.setSelectedOutlines(outline),
      onSetTextAlign: (align) => editor.setSelectedTextAligns(align),
      onToggleItem: (id, index) => editor.toggleItem(id, index),
      onMoveLineEnd: (id, which, to) => editor.moveLineEnd(id, which, to),
      onConnect: (source, target) => editor.connect(source, target),
      onSelect: (changes) => editor.changeSelection(changes),
      onStartEditing: (id) => editor.startEditing(id),
      onFinishEditing: (label) => editor.finishEditing(label),
      onCancelEditing: () => editor.cancelEditing(),
    }),
    [editor],
  );

  const edited = state.content.nodes.find(({ id }) => id === state.editing);

  return (
    <div className="editor">
      <Toolbar editor={editor} state={state} start={toolbarStart} end={toolbarEnd} />
      <ShapePalette
        toolList={toolList}
        palette={palette}
        onAdd={(tool) => editor.addNear(tool, canvas.current?.viewCentre() ?? { x: 0, y: 0 })}
      />
      <main className="editor-main">
        {notice}
        <DiagramCanvas
          key={diagramKey}
          ref={canvas}
          content={state.content}
          selection={state.selection}
          editing={state.editing}
          palette={palette}
          measure={measure}
          actions={actions}
        />
        {isEmpty(state.content) && (
          <p className="empty-hint">Drag a shape here, or click one to add it</p>
        )}
      </main>
      {state.adding?.type === 'icon' && (
        <IconPicker
          title="Choose an icon"
          onPick={(icon) => editor.addIcon(icon)}
          onClose={() => editor.cancelAdding()}
        />
      )}
      {state.adding?.type === 'image' && (
        <ImageDialog
          onChoose={(file) => editor.addImage(file)}
          onClose={() => editor.cancelAdding()}
        />
      )}
      {(state.adding?.type === 'mermaid' || edited?.type === 'mermaid') && (
        <MermaidDialog
          block={edited?.type === 'mermaid' ? edited : null}
          palette={palette}
          createPreview={editor.createPreview}
          onSave={(drawing) => editor.saveDrawing(drawing)}
          onCancel={() => (edited ? editor.cancelEditing() : editor.cancelAdding())}
        />
      )}
      {state.tooManyPictures && (
        <Modal title="Too many pictures" onClose={() => editor.dismissTooManyPictures()}>
          <p>
            A diagram can hold about 50 MB of pictures. Nothing was added. Remove some pictures, or
            start another diagram.
          </p>
        </Modal>
      )}
      {(edited?.type === 'format' || edited?.type === 'code') && (
        <CodeDialog
          block={edited}
          palette={palette}
          onSave={(code) => editor.finishEditingCode(code)}
          onCancel={() => editor.cancelEditing()}
        />
      )}
      {edited?.type === 'requirements' && (
        <RequirementsDialog
          requirements={edited}
          onSave={(requirements) => editor.finishEditingRequirements(requirements)}
          onCancel={() => editor.cancelEditing()}
        />
      )}
      {edited?.type === 'table' && (
        <TableDialog
          table={edited}
          onSave={(table) => editor.finishEditingTable(table)}
          onCancel={() => editor.cancelEditing()}
        />
      )}
    </div>
  );
}
