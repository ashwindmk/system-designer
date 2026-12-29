import { expect, test, vi } from 'vitest';
import { MAX_PICTURE_LENGTH } from '../../domain/model/diagram';
import { DiagramDrawerMermaid, SVG_ADDRESS, toPicture } from './DiagramDrawerMermaid';

const { render, detectType } = vi.hoisted(() => ({
  render: vi.fn<() => Promise<{ svg: string }>>(),
  detectType: vi.fn<() => string>(() => 'pie'),
}));
vi.mock('mermaid', () => ({ default: { initialize: () => undefined, render, detectType } }));

const svg = (body = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 0 370 56" width="100%" style="--a:red">${body}</svg>`;

test('a picture gets the size of its view box and keeps its styles', () => {
  const picture = toPicture(svg());
  expect(picture).toMatchObject({ width: 370, height: 56 });
  expect(decodeURIComponent(picture?.source.slice(SVG_ADDRESS.length) ?? '')).toBe(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 0 370 56" width="370" height="56" style="--a:red"></svg>',
  );
  expect(toPicture('<svg viewBox="0 0 0 0" width="100%"></svg>')).toBeNull();
});

test('a drawing over the limit is refused', async () => {
  render.mockResolvedValue({ svg: svg('x'.repeat(MAX_PICTURE_LENGTH)) });
  expect(await new DiagramDrawerMermaid({}).draw('pie')).toEqual({
    ok: false,
    error: { kind: 'tooLarge' },
  });
});

test('a text without a kind of diagram gets a hint', async () => {
  detectType.mockImplementationOnce(() => {
    throw new Error('No diagram type detected matching given configuration');
  });
  expect(await new DiagramDrawerMermaid({}).draw('')).toMatchObject({
    error: { kind: 'invalid', message: expect.stringContaining('Start with a kind of diagram') },
  });
});
