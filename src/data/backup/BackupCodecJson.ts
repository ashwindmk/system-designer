import {
  type Arrow,
  COLUMN_KEYS,
  type Column,
  type DiagramContent,
  type DiagramNode,
  LINE_HEADS,
  type Line,
  type LineEnd,
  MAX_CODE_LENGTH,
  MAX_COLUMN_TEXT,
  MAX_COLUMNS,
  MAX_ITEMS,
  MAX_LABEL_LENGTH,
  MAX_NODE_SIZE,
  MAX_PICTURE_LENGTH,
  OUTLINES,
  type Requirement,
  TEXT_ALIGNS,
  TEXT_STYLES,
} from '../../domain/model/diagram';
import { ICON_NAMES } from '../../domain/model/iconNames';
import { CODE_LANGUAGES, FORMAT_LANGUAGES } from '../../domain/model/languages';
import { NODE_TYPE_SPECS, NODE_TYPES } from '../../domain/model/nodeTypes';
import { err, ok, type Result } from '../../domain/model/result';
import type { Backup, BackupCodec, BackupError } from '../../domain/ports/BackupCodec';
import { type Fields, nestBoundaries, SCHEMA_VERSION, upgradeNode } from '../schema';

const APP = 'system-designer';
const MAX_NAME_LENGTH = 200;
const MAX_ID_LENGTH = 100;
const MAX_POSITION = 1_000_000;
const MAX_NODES = 5_000;
const MAX_ARROWS = 10_000;
const MAX_LINES = 10_000;
/** Never an address elsewhere, which would tell that server who opens the file. */
/** Exactly what `encodeURIComponent` gives. It is only ever shown as an image, so it cannot run. */
const DRAWING_SOURCE = /^data:image\/svg\+xml;charset=utf-8,[\w%.!~*'()-]+$/;
const PICTURE_SOURCE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Thrown and caught only inside this file, to leave nested parsing at the first wrong value. */
class InvalidValue extends Error {
  constructor(readonly path: string) {
    super(`Invalid value at ${path}`);
  }
}

function check(condition: boolean, path: string): asserts condition {
  if (!condition) throw new InvalidValue(path);
}

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function fields(value: unknown, path: string): Fields {
  check(isFields(value), path);
  return value;
}

function list(value: unknown, max: number, path: string): readonly unknown[] {
  check(Array.isArray(value) && value.length <= max, path);
  return value;
}

function text(value: unknown, max: number, path: string): string {
  check(typeof value === 'string' && value.length <= max, path);
  return value;
}

function id(value: unknown, path: string): string {
  const result = text(value, MAX_ID_LENGTH, path);
  check(result !== '', path);
  return result;
}

function number(value: unknown, min: number, max: number, path: string): number {
  check(typeof value === 'number' && value >= min && value <= max, path);
  return value;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], path: string): T {
  const match = options.find((option) => option === value);
  check(match !== undefined, path);
  return match;
}

function parseColumn(value: unknown, path: string): Column {
  const column = fields(value, path);
  return {
    name: text(column.name, MAX_COLUMN_TEXT, `${path}.name`),
    dataType: text(column.dataType, MAX_COLUMN_TEXT, `${path}.dataType`),
    key: oneOf(column.key, COLUMN_KEYS, `${path}.key`),
  };
}

function parseRequirement(value: unknown, path: string): Requirement {
  const { text: description, done } = fields(value, path);
  check(typeof done === 'boolean', `${path}.done`);
  return { text: text(description, MAX_LABEL_LENGTH, `${path}.text`), done };
}

function parseNode(value: unknown, version: number, path: string): DiagramNode {
  const node = upgradeNode(fields(value, path), version);
  const type = oneOf(node.type, NODE_TYPES, `${path}.type`);
  const { minSize } = NODE_TYPE_SPECS[type];
  const { attached } = node;
  check(typeof attached === 'boolean' && (type === 'boundary' || !attached), `${path}.attached`);
  const base = {
    id: id(node.id, `${path}.id`),
    label: text(node.label, MAX_LABEL_LENGTH, `${path}.label`),
    x: number(node.x, -MAX_POSITION, MAX_POSITION, `${path}.x`),
    y: number(node.y, -MAX_POSITION, MAX_POSITION, `${path}.y`),
    width: number(node.width, minSize.width, MAX_NODE_SIZE, `${path}.width`),
    height: number(node.height, minSize.height, MAX_NODE_SIZE, `${path}.height`),
    attached,
    boundaryId: node.boundaryId === null ? null : id(node.boundaryId, `${path}.boundaryId`),
  };
  switch (type) {
    case 'icon':
      return { ...base, type, icon: oneOf(node.icon, ICON_NAMES, `${path}.icon`) };
    case 'image': {
      const source = text(node.source, MAX_PICTURE_LENGTH, `${path}.source`);
      check(PICTURE_SOURCE.test(source), `${path}.source`);
      return { ...base, type, source };
    }
    case 'mermaid': {
      const source = text(node.source, MAX_PICTURE_LENGTH, `${path}.source`);
      check(DRAWING_SOURCE.test(source), `${path}.source`);
      return { ...base, type, text: text(node.text, MAX_CODE_LENGTH, `${path}.text`), source };
    }
    case 'requirements': {
      const items = list(node.items, MAX_ITEMS, `${path}.items`);
      return {
        ...base,
        type,
        items: items.map((item, index) => parseRequirement(item, `${path}.items[${index}]`)),
      };
    }
    case 'table': {
      const columns = list(node.columns, MAX_COLUMNS, `${path}.columns`);
      return {
        ...base,
        type,
        columns: columns.map((column, index) => parseColumn(column, `${path}.columns[${index}]`)),
      };
    }
    case 'format':
      return {
        ...base,
        type,
        language: oneOf(node.language, FORMAT_LANGUAGES, `${path}.language`),
        text: text(node.text, MAX_CODE_LENGTH, `${path}.text`),
      };
    case 'code':
      return {
        ...base,
        type,
        language: oneOf(node.language, CODE_LANGUAGES, `${path}.language`),
        text: text(node.text, MAX_CODE_LENGTH, `${path}.text`),
      };
    case 'boundary':
      return { ...base, type, outline: oneOf(node.outline, OUTLINES, `${path}.outline`) };
    case 'text':
      return {
        ...base,
        type,
        style: oneOf(node.style, TEXT_STYLES, `${path}.style`),
        align: oneOf(node.align, TEXT_ALIGNS, `${path}.align`),
      };
    default:
      return { ...base, type };
  }
}

function parseArrow(value: unknown, path: string): Arrow {
  const arrow = fields(value, path);
  return {
    id: id(arrow.id, `${path}.id`),
    source: id(arrow.source, `${path}.source`),
    target: id(arrow.target, `${path}.target`),
    label: text(arrow.label, MAX_LABEL_LENGTH, `${path}.label`),
    line: oneOf(arrow.line, ['solid', 'dashed'], `${path}.line`),
    direction: oneOf(arrow.direction, ['oneWay', 'twoWay'], `${path}.direction`),
  };
}

function parseLineEnd(value: unknown, path: string): LineEnd {
  const end = fields(value, path);
  const kind = oneOf(end.kind, ['free', 'stuck'], `${path}.kind`);
  if (kind === 'free') {
    return {
      kind,
      x: number(end.x, -MAX_POSITION, MAX_POSITION, `${path}.x`),
      y: number(end.y, -MAX_POSITION, MAX_POSITION, `${path}.y`),
    };
  }
  return {
    kind,
    nodeId: id(end.nodeId, `${path}.nodeId`),
    across: number(end.across, 0, 1, `${path}.across`),
    down: number(end.down, 0, 1, `${path}.down`),
  };
}

function parseLine(value: unknown, path: string): Line {
  const line = fields(value, path);
  return {
    id: id(line.id, `${path}.id`),
    start: parseLineEnd(line.start, `${path}.start`),
    end: parseLineEnd(line.end, `${path}.end`),
    label: text(line.label, MAX_LABEL_LENGTH, `${path}.label`),
    line: oneOf(line.line, ['solid', 'dashed'], `${path}.line`),
    heads: oneOf(line.heads, LINE_HEADS, `${path}.heads`),
    boundaryId: line.boundaryId === null ? null : id(line.boundaryId, `${path}.boundaryId`),
  };
}

function parseContent(value: unknown, version: number): DiagramContent {
  const content = fields(value, 'content');
  const nodes = list(content.nodes, MAX_NODES, 'nodes').map((node, index) =>
    parseNode(node, version, `nodes[${index}]`),
  );
  const arrows = list(content.arrows, MAX_ARROWS, 'arrows').map((arrow, index) =>
    parseArrow(arrow, `arrows[${index}]`),
  );
  // Files from before version 4 have no lines.
  const lines = list(version < 4 ? [] : content.lines, MAX_LINES, 'lines').map((line, index) =>
    parseLine(line, `lines[${index}]`),
  );
  const result = { nodes, arrows, lines };
  checkReferences(result);
  return nestBoundaries(result, version);
}

function checkReferences({ nodes, arrows, lines }: DiagramContent): void {
  const seen = new Set<string>();
  const checkUnique = (value: string, path: string): void => {
    check(!seen.has(value), path);
    seen.add(value);
  };
  const byId = new Map(nodes.map((node) => [node.id, node]));

  nodes.forEach((node, index) => {
    checkUnique(node.id, `nodes[${index}].id`);
    const visited = new Set<string>();
    for (let current = node; current.boundaryId !== null; ) {
      const boundary = byId.get(current.boundaryId);
      check(boundary?.attached === true && !visited.has(boundary.id), `nodes[${index}].boundaryId`);
      visited.add(boundary.id);
      current = boundary;
    }
  });

  const pairs = new Set<string>();
  arrows.forEach((arrow, index) => {
    const path = `arrows[${index}]`;
    checkUnique(arrow.id, `${path}.id`);
    const joinable = [arrow.source, arrow.target].every((end) => {
      const node = byId.get(end);
      return node !== undefined && node.type !== 'text';
    });
    check(joinable && arrow.source !== arrow.target, path);
    const pair = JSON.stringify([arrow.source, arrow.target]);
    check(!pairs.has(pair), path);
    pairs.add(pair);
  });

  lines.forEach((line, index) => {
    const path = `lines[${index}]`;
    checkUnique(line.id, `${path}.id`);
    for (const which of ['start', 'end'] as const) {
      const end = line[which];
      if (end.kind === 'free') continue;
      const node = byId.get(end.nodeId);
      check(node !== undefined && node.type !== 'text', `${path}.${which}.nodeId`);
    }
    const { boundaryId } = line;
    check(boundaryId === null || byId.get(boundaryId)?.attached === true, `${path}.boundaryId`);
  });
}

function parseBackup(value: unknown): Result<Backup, BackupError> {
  const file = fields(value, 'file');
  check(file.app === APP, 'app');
  const version = number(file.schemaVersion, 1, Number.MAX_SAFE_INTEGER, 'schemaVersion');
  if (version > SCHEMA_VERSION) return err({ kind: 'newerVersion', version });
  return ok({
    name: text(file.name, Number.MAX_SAFE_INTEGER, 'name').slice(0, MAX_NAME_LENGTH),
    content: parseContent(file.content, version),
  });
}

/** Reads and writes backup files. A file is untrusted, so everything in it is checked. */
export class BackupCodecJson implements BackupCodec {
  encode({ name, content }: Backup): string {
    return JSON.stringify({ app: APP, schemaVersion: SCHEMA_VERSION, name, content }, null, 2);
  }

  decode(source: string): Result<Backup, BackupError> {
    let value: unknown;
    try {
      value = JSON.parse(source);
    } catch {
      return err({ kind: 'notJson' });
    }
    try {
      return parseBackup(value);
    } catch (error) {
      if (error instanceof InvalidValue) return err({ kind: 'invalid', path: error.path });
      throw error;
    }
  }
}
