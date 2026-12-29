import { connect, styleArrow } from '../../domain/edit/arrows';
import { setAttached } from '../../domain/edit/boundaries';
import { copy, paste } from '../../domain/edit/clipboard';
import {
  type CodeContents,
  type FittingSize,
  type RequirementsContents,
  setCode,
  setIcon,
  setIconLabel,
  setOutline,
  setRequirements,
  setTable,
  type TableContents,
  toggleRequirement,
} from '../../domain/edit/details';
import { addNode, moveNodes, remove, resizeNode, setLabel } from '../../domain/edit/nodes';
import { type History, record, redo, startHistory, undo } from '../../domain/history/history';
import {
  type Arrow,
  type ArrowId,
  type DiagramContent,
  EMPTY_CONTENT,
  type NodeId,
  type Outline,
  type Point,
  type Rect,
  snap,
} from '../../domain/model/diagram';
import type { IconName } from '../../domain/model/iconNames';
import { NODE_TYPE_SPECS, type NodeType } from '../../domain/model/nodeTypes';
import { Observable } from '../Observable';

export interface EditorState {
  readonly content: DiagramContent;
  readonly selection: ReadonlySet<NodeId | ArrowId>;
  /** Node or arrow whose label or contents are being edited. */
  readonly editing: NodeId | ArrowId | null;
  /** Where an icon goes once the user has chosen one. */
  readonly iconSpot: Point | null;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

export interface SelectionChange {
  readonly id: NodeId | ArrowId;
  readonly selected: boolean;
}

const NOTHING: ReadonlySet<string> = new Set();
const PASTE_OFFSET: Point = { x: 20, y: 20 };

/** The open diagram: its content, selection, label editing and undo history. */
export class EditorViewModel extends Observable<EditorState> {
  private history: History = startHistory(EMPTY_CONTENT);
  private clipboard: DiagramContent = EMPTY_CONTENT;
  private readonly contentListeners = new Set<() => void>();

  constructor(
    private readonly newId: () => string,
    private readonly fittingSize: FittingSize,
  ) {
    super({
      content: EMPTY_CONTENT,
      selection: NOTHING,
      editing: null,
      iconSpot: null,
      canUndo: false,
      canRedo: false,
    });
  }

  /** Replaces the open diagram and forgets its history. The clipboard is kept. */
  open(content: DiagramContent): void {
    this.history = startHistory(content);
    this.setState({
      content,
      selection: NOTHING,
      editing: null,
      iconSpot: null,
      canUndo: false,
      canRedo: false,
    });
  }

  /** Called after every edit, undo and redo, but not after `open`. */
  onContentChange(listener: () => void): () => void {
    this.contentListeners.add(listener);
    return () => {
      this.contentListeners.delete(listener);
    };
  }

  /** Icons are added by `addIcon`, after the user has chosen one. */
  add(type: NodeType, at: Point): void {
    if (type === 'icon') {
      this.setState({ iconSpot: at });
      return;
    }
    const id = this.newId();
    this.apply(addNode(this.content, { id, type, at }), new Set([id]));
  }

  addIcon(icon: IconName): void {
    const { iconSpot: at } = this.getSnapshot();
    if (at === null) return;
    const id = this.newId();
    this.setState({ iconSpot: null });
    this.apply(setIcon(addNode(this.content, { id, type: 'icon', at }), id, icon), new Set([id]));
  }

  cancelAddingIcon(): void {
    this.setState({ iconSpot: null });
  }

  /** Adds near `at`, stepping aside so that repeated adds do not hide each other. */
  addNear(type: NodeType, at: Point): void {
    const { nodes } = this.content;
    const { size } = NODE_TYPE_SPECS[type];
    const taken = (point: Point): boolean =>
      nodes.some(
        (node) =>
          node.x === snap(point.x - size.width / 2) && node.y === snap(point.y - size.height / 2),
      );
    let spot = at;
    while (taken(spot)) spot = { x: spot.x + PASTE_OFFSET.x, y: spot.y + PASTE_OFFSET.y };
    this.add(type, spot);
  }

  move(ids: ReadonlySet<NodeId>, delta: Point): void {
    this.apply(moveNodes(this.content, ids, delta));
  }

  resize(id: NodeId, rect: Rect): void {
    this.apply(resizeNode(this.content, id, rect));
  }

  setAttached(id: NodeId, attached: boolean): void {
    this.apply(setAttached(this.content, id, attached));
  }

  toggleItem(id: NodeId, index: number): void {
    this.apply(toggleRequirement(this.content, id, index));
  }

  connect(source: NodeId, target: NodeId): void {
    const id = this.newId();
    const next = connect(this.content, { id, source, target });
    if (next !== this.content) this.apply(next, new Set([id]));
  }

  styleSelectedArrows(style: Partial<Pick<Arrow, 'line' | 'direction'>>): void {
    const { selection } = this.getSnapshot();
    this.apply(
      [...selection].reduce((content, id) => styleArrow(content, id, style), this.content),
    );
  }

  setSelectedIcons(icon: IconName): void {
    const { selection } = this.getSnapshot();
    this.apply([...selection].reduce((content, id) => setIcon(content, id, icon), this.content));
  }

  setSelectedOutlines(outline: Outline): void {
    const { selection } = this.getSnapshot();
    this.apply(
      [...selection].reduce((content, id) => setOutline(content, id, outline), this.content),
    );
  }

  deleteSelection(): void {
    this.apply(remove(this.content, this.getSnapshot().selection));
  }

  startEditing(id: NodeId | ArrowId): void {
    this.setState({ editing: id });
  }

  finishEditing(label: string): void {
    this.finish((content, id) =>
      content.nodes.some((node) => node.id === id && node.type === 'icon')
        ? setIconLabel(content, id, label, this.fittingSize)
        : setLabel(content, id, label),
    );
  }

  finishEditingTable(table: TableContents): void {
    this.finish((content, id) => setTable(content, id, table, this.fittingSize));
  }

  finishEditingRequirements(requirements: RequirementsContents): void {
    this.finish((content, id) => setRequirements(content, id, requirements, this.fittingSize));
  }

  finishEditingCode(code: CodeContents): void {
    this.finish((content, id) => setCode(content, id, code, this.fittingSize));
  }

  cancelEditing(): void {
    this.setState({ editing: null });
  }

  changeSelection(changes: readonly SelectionChange[]): void {
    const { selection } = this.getSnapshot();
    const effective = changes.filter(({ id, selected }) => selection.has(id) !== selected);
    if (effective.length === 0) return;
    const next = new Set(selection);
    for (const { id, selected } of effective) {
      if (selected) next.add(id);
      else next.delete(id);
    }
    this.setState({ selection: next });
  }

  selectAll(): void {
    const { nodes, arrows } = this.content;
    this.setState({ selection: new Set([...nodes, ...arrows].map(({ id }) => id)) });
  }

  copySelection(): void {
    const clip = copy(this.content, this.getSnapshot().selection);
    if (clip.nodes.length > 0) this.clipboard = clip;
  }

  paste(): void {
    const next = this.insertCopy(this.clipboard);
    // Pasting again then lands beside this copy instead of on top of it.
    if (next) this.clipboard = next;
  }

  duplicateSelection(): void {
    this.insertCopy(copy(this.content, this.getSnapshot().selection));
  }

  undo(): void {
    this.travel(undo(this.history));
  }

  redo(): void {
    this.travel(redo(this.history));
  }

  private get content(): DiagramContent {
    return this.history.present;
  }

  private finish(edit: (content: DiagramContent, id: string) => DiagramContent): void {
    const { editing } = this.getSnapshot();
    if (editing === null) return;
    this.setState({ editing: null });
    this.apply(edit(this.content, editing));
  }

  private insertCopy(clip: DiagramContent): DiagramContent | null {
    const { content, pasted } = paste(this.content, clip, PASTE_OFFSET, this.newId);
    if (pasted.size === 0) return null;
    this.apply(content, pasted);
    return copy(content, pasted);
  }

  private apply(next: DiagramContent, selection = this.getSnapshot().selection): void {
    this.travel(record(this.history, next), selection);
  }

  private travel(history: History, selection = this.getSnapshot().selection): void {
    if (history === this.history) return;
    this.history = history;
    const { nodes, arrows } = history.present;
    const existing = new Set([...nodes, ...arrows].map(({ id }) => id));
    this.setState({
      content: history.present,
      selection: new Set([...selection].filter((id) => existing.has(id))),
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
    });
    for (const listener of this.contentListeners) listener();
  }
}
