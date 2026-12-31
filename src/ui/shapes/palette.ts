import type { Tool } from '../../domain/model/tools';
import type { TokenKind } from './highlight';

export interface Palette {
  readonly canvas: string;
  readonly surface: string;
  readonly outline: string;
  readonly text: string;
  readonly mutedText: string;
  readonly arrow: string;
  readonly boundaryFill: string;
  readonly boundaryOutline: string;
  /** Behind code within a text. */
  readonly codeFill: string;
  /** Behind notes in Mermaid drawings. */
  readonly noteFill: string;
  /** Behind logos with dark parts. */
  readonly logoTile: string;
  readonly icons: Readonly<Record<Tool, string>>;
  readonly code: Readonly<Record<TokenKind, string>>;
}

export const LIGHT_PALETTE: Palette = {
  canvas: '#ffffff',
  surface: '#ffffff',
  outline: '#94a3b8',
  text: '#0f172a',
  mutedText: '#475569',
  arrow: '#475569',
  boundaryFill: '#f8fafc',
  boundaryOutline: '#94a3b8',
  codeFill: '#e2e8f0',
  noteFill: '#fef3c7',
  logoTile: 'none',
  icons: {
    client: '#0369a1',
    service: '#4338ca',
    database: '#047857',
    distributedDatabase: '#047857',
    cache: '#b91c1c',
    distributedCache: '#b91c1c',
    queue: '#b45309',
    loadBalancer: '#7e22ce',
    cdn: '#0e7490',
    proxy: '#7e22ce',
    reverseProxy: '#7e22ce',
    apiGateway: '#7e22ce',
    worker: '#4338ca',
    searchIndex: '#047857',
    objectStorage: '#0f766e',
    externalSystem: '#475569',
    icon: '#334155',
    image: '#0369a1',
    table: '#047857',
    format: '#b45309',
    code: '#4338ca',
    mermaid: '#be185d',
    requirements: '#4338ca',
    box: '#475569',
    round: '#475569',
    cloud: '#475569',
    line: '#475569',
    text: '#475569',
    boundary: '#475569',
  },
  code: {
    plain: '#0f172a',
    comment: '#64748b',
    string: '#047857',
    number: '#b45309',
    keyword: '#7e22ce',
    name: '#0369a1',
  },
};

export const DARK_PALETTE: Palette = {
  canvas: '#0f172a',
  surface: '#1e293b',
  outline: '#64748b',
  text: '#f1f5f9',
  mutedText: '#cbd5e1',
  arrow: '#cbd5e1',
  boundaryFill: '#131d33',
  boundaryOutline: '#64748b',
  codeFill: '#334155',
  noteFill: '#422006',
  logoTile: '#f1f5f9',
  icons: {
    client: '#7dd3fc',
    service: '#a5b4fc',
    database: '#6ee7b7',
    distributedDatabase: '#6ee7b7',
    cache: '#fca5a5',
    distributedCache: '#fca5a5',
    queue: '#fcd34d',
    loadBalancer: '#d8b4fe',
    cdn: '#67e8f9',
    proxy: '#d8b4fe',
    reverseProxy: '#d8b4fe',
    apiGateway: '#d8b4fe',
    worker: '#a5b4fc',
    searchIndex: '#6ee7b7',
    objectStorage: '#5eead4',
    externalSystem: '#cbd5e1',
    icon: '#e2e8f0',
    image: '#38bdf8',
    table: '#6ee7b7',
    format: '#fcd34d',
    code: '#a5b4fc',
    mermaid: '#f9a8d4',
    requirements: '#a5b4fc',
    box: '#cbd5e1',
    round: '#cbd5e1',
    cloud: '#cbd5e1',
    line: '#cbd5e1',
    text: '#cbd5e1',
    boundary: '#cbd5e1',
  },
  code: {
    plain: '#f1f5f9',
    comment: '#94a3b8',
    string: '#6ee7b7',
    number: '#fcd34d',
    keyword: '#d8b4fe',
    name: '#7dd3fc',
  },
};
