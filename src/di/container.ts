import { EditorViewModel } from '../ui/editor/EditorViewModel';

export interface Container {
  readonly editor: EditorViewModel;
}

export function createContainer(): Container {
  const newId = (): string => crypto.randomUUID();
  return { editor: new EditorViewModel(newId) };
}
