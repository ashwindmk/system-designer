import { describe, expect, test } from 'vitest';
import { LANGUAGE_LABELS, type Language } from '../../domain/model/languages';
import { highlight, type TokenKind } from './highlight';
import { DARK_PALETTE, LIGHT_PALETTE } from './palette';

/** All parts of one kind, in order. */
const parts = (text: string, language: Language, kind: TokenKind): readonly string[] =>
  highlight(text, language)
    .flat()
    .filter((token) => token.kind === kind)
    .map((token) => token.text);
const joined = (text: string, language: Language): string =>
  highlight(text, language)
    .map((line) => line.map((token) => token.text).join(''))
    .join('\n');

interface Sample {
  readonly text: string;
  readonly expected: Readonly<Partial<Record<TokenKind, readonly string[]>>>;
}

const SAMPLES: Readonly<Record<Language, Sample>> = {
  json: {
    text: '{\n  "id": -1.5e+3,\n  "a \\" b" : ["true", true, null]\n}',
    expected: {
      name: ['"id"', '"a \\" b"'],
      string: ['"true"'],
      number: ['-1.5e+3'],
      keyword: ['true', 'null'],
    },
  },
  html: {
    text:
      '<!doctype html>\n<!-- <b> -->\n<a class="x > y" data-id=7 hidden>it\'s 5 < 6</a>\n' +
      '<script>if (a<b) "c"</script><br/>',
    expected: {
      comment: ['<!-- <b> -->'],
      name: ['doctype', 'html', 'a', 'class', 'data-id', 'hidden', 'a', 'script', 'script', 'br'],
      string: ['"x > y"', '7'],
    },
  },
  protobuf: {
    text: 'syntax = "proto3"; // message\nmessage Order {\n  repeated Item items = 12;\n}',
    expected: {
      comment: ['// message'],
      string: ['"proto3"'],
      number: ['12'],
      keyword: ['syntax', 'message', 'repeated'],
      name: ['Order', 'Item'],
    },
  },
  graphql: {
    text: '"""\nA type\n"""\ntype User { # type\n  name(first: Int = 10): String! @tag(is: "x")\n}',
    expected: {
      comment: ['# type'],
      string: ['"""', 'A type', '"""', '"x"'],
      number: ['10'],
      keyword: ['type'],
      name: ['User', 'Int', 'String'],
    },
  },
  javascript: {
    text: "/* if\n1 */ const a = `x\n{b}`; // new\nevent.new = [...await f('it\\'s', 0xff, $if), new Map()];",
    expected: {
      comment: ['/* if', '1 */', '// new'],
      string: ['`x', '{b}`', "'it\\'s'"],
      number: ['0xff'],
      keyword: ['const', 'await', 'new'],
      name: ['Map'],
    },
  },
  typescript: {
    text: 'interface A { readonly b: string } // c\nconst d: A = { b: "e" }, f = 1_000;',
    expected: {
      comment: ['// c'],
      string: ['"e"'],
      number: ['1_000'],
      keyword: ['interface', 'readonly', 'string', 'const'],
      name: ['A', 'A'],
    },
  },
  java: {
    text: 'public String a = """\n  "b" int\n  """; // c\nchar d = \'"\'; long e = 10L;',
    expected: {
      comment: ['// c'],
      string: ['"""', '  "b" int', '  """', "'\"'"],
      number: ['10L'],
      keyword: ['public', 'char', 'long'],
      name: ['String'],
    },
  },
  kotlin: {
    text: 'data class User(val id: Int = 1) // val\nfun a() = "fun $id"',
    expected: {
      comment: ['// val'],
      string: ['"fun $id"'],
      number: ['1'],
      keyword: ['data', 'class', 'val', 'fun'],
      name: ['User', 'Int'],
    },
  },
  swift: {
    text: 'struct User { let id: Int } // let\nfunc a() -> String { return "let" + 2.5 }',
    expected: {
      comment: ['// let'],
      string: ['"let"'],
      number: ['2.5'],
      keyword: ['struct', 'let', 'func', 'return'],
      name: ['User', 'Int', 'String'],
    },
  },
  go: {
    text: "func (s *Store) Get(id int) error { // func\n\treturn f(`a\n\"b`, 'c', 3)\n}",
    expected: {
      comment: ['// func'],
      string: ['`a', '"b`', "'c'"],
      number: ['3'],
      keyword: ['func', 'int', 'error', 'return'],
      name: ['Store', 'Get'],
    },
  },
  python: {
    text: 'def a(b): # def\n    """if\n    None"""\n    return User(f"{b}", \'c\', None, 4)',
    expected: {
      comment: ['# def'],
      string: ['"""if', '    None"""', 'f"{b}"', "'c'"],
      number: ['4'],
      keyword: ['def', 'return', 'None'],
      name: ['User'],
    },
  },
};
const LANGUAGES = Object.keys(LANGUAGE_LABELS) as readonly Language[];

describe('highlight', () => {
  test.each(LANGUAGES)('finds the parts of %s', (language) => {
    const { text, expected } = SAMPLES[language];
    const kinds = ['comment', 'string', 'number', 'keyword', 'name'] as const;
    const found = Object.fromEntries(kinds.map((kind) => [kind, parts(text, language, kind)]));
    const none = Object.fromEntries(kinds.map((kind) => [kind, []]));
    expect(found).toEqual({ ...none, ...expected });
  });

  test.each(LANGUAGES)('never changes the text, as %s', (language) => {
    for (const { text } of Object.values(SAMPLES)) {
      for (let length = 0; length <= text.length; length++) {
        const start = text.slice(0, length);
        expect(joined(start, language)).toBe(start);
      }
    }
  });

  test('colours no more than the line of a quote that is not closed', () => {
    expect(parts('a = "b\nreturn c', 'java', 'string')).toEqual(['"b']);
    expect(parts('a = "b\nreturn c', 'java', 'keyword')).toEqual(['return']);
  });

  test('colours whole words only, in any alphabet', () => {
    expect(parts('format éif ifé if_ for', 'javascript', 'keyword')).toEqual(['for']);
  });

  test.each(LANGUAGES)('stays fast for 20,000 awkward characters, as %s', (language) => {
    const awkward = ['"', "'", '`', '\\"', '\\`', '/*', '"""', "'''", '<a ', '<script>', '<!--'];
    const others = ['1', 'e+', '1e+', 'A', '$', '. ', ' ', '\n', '"\\\n', '> <', '="'];
    for (const piece of [...awkward, ...others]) {
      const text = `${piece.repeat(20_000 / piece.length)}\\`;
      const start = performance.now();
      expect(joined(text, language)).toBe(text);
      expect(performance.now() - start).toBeLessThan(200);
    }
  });
});

describe('code colours', () => {
  const luminance = (color: string): number => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
      const share = Number.parseInt(color.slice(at, at + 2), 16) / 255;
      return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string): number => {
    const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };

  // Blocks are drawn on the surface, and the editor has the colour of the canvas.
  test.each([
    ['light', LIGHT_PALETTE],
    ['dark', DARK_PALETTE],
  ])('can be read in the %s theme', (_, palette) => {
    for (const color of Object.values(palette.code)) {
      expect(contrast(color, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color, palette.canvas)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
