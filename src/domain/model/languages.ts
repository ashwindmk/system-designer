export const FORMAT_LANGUAGES = ['json', 'html', 'protobuf', 'graphql'] as const;
export const CODE_LANGUAGES = [
  'javascript',
  'typescript',
  'java',
  'kotlin',
  'swift',
  'go',
  'python',
] as const;

export type FormatLanguage = (typeof FORMAT_LANGUAGES)[number];
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];
export type Language = FormatLanguage | CodeLanguage;

export const LANGUAGE_LABELS: Readonly<Record<Language, string>> = {
  json: 'JSON',
  html: 'HTML',
  protobuf: 'Protobuf',
  graphql: 'GraphQL',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  java: 'Java',
  kotlin: 'Kotlin',
  swift: 'Swift',
  go: 'Go',
  python: 'Python',
};
