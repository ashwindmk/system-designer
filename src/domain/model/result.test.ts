import { expect, test } from 'vitest';
import { err, ok } from './result';

test('ok carries a value and err carries an error', () => {
  expect(ok(1)).toEqual({ ok: true, value: 1 });
  expect(err('bad')).toEqual({ ok: false, error: 'bad' });
});
