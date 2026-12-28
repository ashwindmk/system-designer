import { useEffect } from 'react';
import type { EditorViewModel } from './EditorViewModel';

const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
const MODIFIER = isMac ? '⌘' : 'Ctrl+';

export const SHORTCUTS = {
  undo: `${MODIFIER}Z`,
  redo: isMac ? '⇧⌘Z' : 'Ctrl+Shift+Z',
  duplicate: `${MODIFIER}D`,
  delete: isMac ? '⌫' : 'Delete',
} as const;

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && target.closest('input, textarea, select, dialog') !== null;

function commandFor(event: KeyboardEvent, editor: EditorViewModel): (() => void) | null {
  const key = event.key.toLowerCase();
  if (!event.metaKey && !event.ctrlKey) {
    return key === 'delete' || key === 'backspace' ? () => editor.deleteSelection() : null;
  }
  switch (key) {
    case 'z':
      return event.shiftKey ? () => editor.redo() : () => editor.undo();
    case 'y':
      return () => editor.redo();
    case 'a':
      return () => editor.selectAll();
    case 'c':
      return () => editor.copySelection();
    case 'v':
      return () => editor.paste();
    case 'd':
      return () => editor.duplicateSelection();
    default:
      return null;
  }
}

export function useShortcuts(editor: EditorViewModel): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.altKey || isTyping(event.target)) return;
      const command = commandFor(event, editor);
      if (!command) return;
      event.preventDefault();
      command();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editor]);
}
