import { describe, expect, test } from 'vitest';
import { MAX_CODE_LENGTH } from '../model/diagram';
import { formatJson } from './formatJson';

describe('formatting JSON', () => {
  test('indents nested values and keeps empty ones short', () => {
    expect(formatJson('{"a":[1,{"b":null}],"c":{},"d":[ ]}').text).toBe(
      '{\n  "a": [\n    1,\n    {\n      "b": null\n    }\n  ],\n  "c": {},\n  "d": []\n}',
    );
  });

  test('matches the standard layout, and leaves tidy text alone', () => {
    const value = {
      id: 1,
      tags: ['a', 'b'],
      address: { city: 'Köln', lines: [[], [1]] },
      ok: true,
    };
    const standard = JSON.stringify(value, null, 2);
    expect(formatJson(JSON.stringify(value)).text).toBe(standard);
    expect(formatJson(standard)).toEqual({ text: standard, problem: null });
  });

  test('never changes values', () => {
    const { text } = formatJson('{"id":12345678901234567890,"price":1.0,"x":1e3,"x":-0}');
    for (const part of ['12345678901234567890', '1.0', '"x": 1e3', '"x": -0']) {
      expect(text).toContain(part);
    }
  });

  test('leaves punctuation and escapes inside strings alone', () => {
    const string = String.raw`"a, {b}: [c] \" \\"`;
    expect(formatJson(`[${string}]`).text).toBe(`[\n  ${string}\n]`);
  });

  test.each(['42', '"text"', 'null'])('accepts the single value %s', (text) => {
    expect(formatJson(` ${text} `)).toEqual({ text, problem: null });
  });

  test('keeps invalid text exactly and says what is wrong', () => {
    const text = '{ "id": 1,  ... }';
    const result = formatJson(text);
    expect(result.text).toBe(text);
    expect(result.problem).toBeTruthy();
  });

  test('has no complaint about empty text', () => {
    expect(formatJson(' ')).toEqual({ text: ' ', problem: null });
  });

  test('keeps deeply nested text that would become too long', () => {
    const deep = '['.repeat(1000) + ']'.repeat(1000);
    expect(deep.length).toBeLessThan(MAX_CODE_LENGTH);
    expect(formatJson(deep)).toEqual({ text: deep, problem: null });
  });
});
