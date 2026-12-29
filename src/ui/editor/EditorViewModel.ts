import { connect, styleArrow } from '../../domain/edit/arrows';
import { setAttached } from '../../domain/edit/boundaries';
import { copy, paste } from '../../domain/edit/clipboard';
import {
  type CodeContents,
  type DrawingContents,
  type FittingSize,
  type RequirementsContents,
  setCode,
  setDrawing,
  setIcon,
  setOutline,
  setPictureLabel,
  setRequirements,
  setTable,
  setText,
  setTextFormat,
  type TableContents,
  type TextFormat,
  toggleRequirement,
} from '../../domain/edit/details';
import { addLine, moveLineEnd, NEW_LINE_SIZE, styleLine } from '../../domain/edit/lines';
import {
  addDrawing,
  addImage,
  addNode,
  moveNodes,
  remove,
  resizeNode,
  setLabel,
  sizeForPicture,
} from '../../domain/edit/nodes';
import { type History, record, redo, startHistory, undo } from '../../domain/history/history';
import {
  type Arrow,
  type ArrowId,
  type DiagramContent,
  EMPTY_CONTENT,
  isEmpty,
  type Line,
  type LineEnd,
  type LineId,
  MAX_PICTURES_LENGTH,
  type NodeId,
  type Outline,
  type Point,
  picturesLength,
  type Rect,
  snap,
} from '../../domain/model/diagram';
import type { IconName } from '../../domain/model/iconNames';
import { NODE_TYPE_SPECS, type Size } from '../../domain/model/nodeTypes';
import type { Tool } from '../../domain/model/tools';
import type { DiagramDrawer } from '../../domain/ports/DiagramDrawer';
import type { ImageImporter, ImportError } from '../../domain/ports/ImageImporter';
import { Observable } from '../Observable';
import { DrawingPreview } from './DrawingPreview';

export interface EditorState {
  readonly content: DiagramContent;
  readonly selection: ReadonlySet<NodeId | ArrowId | LineId>;
  /** Node, arrow or line whose label or contents are being edited. */
  readonly editing: NodeId | ArrowId | LineId | null;
  /** An icon, image or drawing goes to `at` once the user has chosen or written one. */
  readonly adding: { readonly type: 'icon' | 'image' | 'mermaid'; readonly at: Point } | null;
  /** Whether an edit was refused because the diagram would hold too many pictures. */
  readonly tooManyPictures: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

export interface SelectionChange {
  readonly id: NodeId | ArrowId | LineId;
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
    private readonly importer: ImageImporter,
    private readonly drawer: DiagramDrawer,
  ) {
    super({
      content: EMPTY_CONTENT,
      selection: NOTHING,
      editing: null,
      adding: null,
      tooManyPictures: false,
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
      adding: null,
      tooManyPictures: false,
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

  /** Icons, images and drawings are added by `addIcon`, `addImage` and `saveDrawing` later. */
  add(tool: Tool, at: Point): void {
    if (tool === 'icon' || tool === 'image' || tool === 'mermaid') {
      this.setState({ adding: { type: tool, at } });
      return;
    }
    const id = this.newId();
    const next =
      tool === 'line'
        ? addLine(this.content, { id, at })
        : addNode(this.content, { id, type: tool, at });
    this.apply(next, new Set([id]));
  }

  addIcon(icon: IconName): void {
    const { adding } = this.getSnapshot();
    if (adding?.type !== 'icon') return;
    const id = this.newId();
    this.setState({ adding: null });
    const added = addNode(this.content, { id, type: 'icon', at: adding.at });
    this.apply(setIcon(added, id, icon), new Set([id]));
  }

  /** Returns why the file was refused. A picture that arrives after cancelling is dropped. */
  async addImage(file: Blob): Promise<ImportError | null> {
    const { adding } = this.getSnapshot();
    if (adding?.type !== 'image') return null;
    const result = await this.importer.read(file);
    if (this.getSnapshot().adding !== adding) return null;
    if (!result.ok) return result.error;
    const picture = result.value;
    const id = this.newId();
    const at = this.freeSpot(adding.at, sizeForPicture('image', picture));
    this.setState({ adding: null });
    this.apply(addImage(this.content, { id, at, picture }), new Set([id]));
    return null;
  }

  readonly createPreview = (): DrawingPreview => new DrawingPreview(this.drawer);

  /** Adds a drawing, or changes the one being edited. */
  saveDrawing(contents: DrawingContents): void {
    const { adding } = this.getSnapshot();
    if (adding?.type !== 'mermaid') {
      this.finish((content, id) => setDrawing(content, id, contents, this.fittingSize));
      return;
    }
    const id = this.newId();
    const at = this.freeSpot(adding.at, sizeForPicture('mermaid', contents.picture));
    this.setState({ adding: null });
    const added = addDrawing(this.content, { id, at, drawing: contents });
    this.apply(setDrawing(added, id, contents, this.fittingSize), new Set([id]));
  }

  cancelAdding(): void {
    this.setState({ adding: null });
  }

  dismissTooManyPictures(): void {
    this.setState({ tooManyPictures: false });
  }

  /** Adds near `at`, stepping aside so that repeated adds do not hide each other. */
  addNear(tool: Tool, at: Point): void {
    const size = tool === 'line' ? NEW_LINE_SIZE : NODE_TYPE_SPECS[tool].size;
    this.add(tool, this.freeSpot(at, size));
  }

  move(ids: ReadonlySet<NodeId | LineId>, delta: Point): void {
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

  moveLineEnd(id: LineId, which: 'start' | 'end', to: LineEnd): void {
    this.apply(moveLineEnd(this.content, id, which, to));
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

  styleSelectedLines(style: Partial<Pick<Line, 'line' | 'heads'>>): void {
    const { selection } = this.getSnapshot();
    this.apply([...selection].reduce((content, id) => styleLine(content, id, style), this.content));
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

  setSelectedTextFormats(format: TextFormat): void {
    const { selection } = this.getSnapshot();
    this.apply(
      [...selection].reduce(
        (content, id) => setTextFormat(content, id, format, this.fittingSize),
        this.content,
      ),
    );
  }

  deleteSelection(): void {
    this.apply(remove(this.content, this.getSnapshot().selection));
  }

  startEditing(id: NodeId | ArrowId | LineId): void {
    this.setState({ editing: id });
  }

  finishEditing(label: string): void {
    this.finish((content, id) => {
      switch (content.nodes.find((node) => node.id === id)?.type) {
        case 'icon':
        case 'image':
          return setPictureLabel(content, id, label, this.fittingSize);
        case 'text':
          return setText(content, id, label, this.fittingSize);
        default:
          return setLabel(content, id, label);
      }
    });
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
    const { nodes, arrows, lines } = this.content;
    this.setState({ selection: new Set([...nodes, ...arrows, ...lines].map(({ id }) => id)) });
  }

  copySelection(): void {
    const clip = copy(this.content, this.getSnapshot().selection);
    if (!isEmpty(clip)) this.clipboard = clip;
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

  private freeSpot(at: Point, size: Size): Point {
    const { nodes, lines } = this.content;
    const corners = [
      ...nodes,
      ...lines.flatMap(({ start }) => (start.kind === 'free' ? [start] : [])),
    ];
    const taken = (point: Point): boolean =>
      corners.some(
        ({ x, y }) => x === snap(point.x - size.width / 2) && y === snap(point.y - size.height / 2),
      );
    let spot = at;
    while (taken(spot)) spot = { x: spot.x + PASTE_OFFSET.x, y: spot.y + PASTE_OFFSET.y };
    return spot;
  }

  private finish(edit: (content: DiagramContent, id: string) => DiagramContent): void {
    const { editing } = this.getSnapshot();
    if (editing === null) return;
    this.setState({ editing: null });
    this.apply(edit(this.content, editing));
  }

  private insertCopy(clip: DiagramContent): DiagramContent | null {
    const { content, pasted } = paste(this.content, clip, PASTE_OFFSET, this.newId);
    if (pasted.size === 0 || !this.apply(content, pasted)) return null;
    return copy(content, pasted);
  }

  /** False when the edit is refused. */
  private apply(next: DiagramContent, selection = this.getSnapshot().selection): boolean {
    const length = picturesLength(next);
    if (length > MAX_PICTURES_LENGTH && length > picturesLength(this.content)) {
      this.setState({ tooManyPictures: true });
      return false;
    }
    this.travel(record(this.history, next), selection);
    return true;
  }

  private travel(history: History, selection = this.getSnapshot().selection): void {
    if (history === this.history) return;
    this.history = history;
    const { nodes, arrows, lines } = history.present;
    const existing = new Set([...nodes, ...arrows, ...lines].map(({ id }) => id));
    this.setState({
      content: history.present,
      selection: new Set([...selection].filter((id) => existing.has(id))),
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
    });
    for (const listener of this.contentListeners) listener();
  }
}
