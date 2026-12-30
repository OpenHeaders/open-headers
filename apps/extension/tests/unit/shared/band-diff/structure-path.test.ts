import { structurePaths } from '@openheaders/ui/shared/band-diff/model/structure-path';
import { describe, expect, it } from 'vitest';

const lines = (text: string): string[] => text.split('\n');

describe('structurePaths — JSON', () => {
  const catalog = lines(
    [
      '{',
      '  "catalog": "openheaders-samples",',
      '  "items": [',
      '    {',
      '      "sku": "OH-1000",',
      '      "tags": ["proxy", "rule"]',
      '    },',
      '    {',
      '      "sku": "OH-1001",',
      '      "owner": { "name": "John Doe", "mail": "john@openheaders.io" }',
      '    }',
      '  ],',
      '  "note": "a } brace and a \\" quote, [in] a string: here"',
      '}',
    ].join('\n'),
  );

  it('has no path at the root', () => {
    expect(structurePaths(catalog, 'json', [0, 1, 2])).toEqual([[], [], []]);
  });

  it('names the key of a list and the place of the item a line starts in', () => {
    expect(structurePaths(catalog, 'json', [3, 4, 6])).toEqual([['items'], ['items', '0'], ['items', '0']]);
    expect(structurePaths(catalog, 'json', [7, 8, 10])).toEqual([['items'], ['items', '1'], ['items', '1']]);
  });

  it('is out of a container on the line after the one that closes it', () => {
    expect(structurePaths(catalog, 'json', [11, 12, 13])).toEqual([['items'], [], []]);
  });

  it('reads a brace, a bracket, a colon and an escaped quote inside a string as text', () => {
    expect(structurePaths([...catalog, '"after"'], 'json', [14])).toEqual([[]]);
  });

  it('names a nested object by its key', () => {
    const nested = lines('{\n  "owner": {\n    "address": {\n      "city": "Cluj-Napoca"\n    }\n  }\n}');
    expect(structurePaths(nested, 'json', [3])).toEqual([['owner', 'address']]);
  });
});

describe('structurePaths — YAML', () => {
  const pipeline = lines(
    [
      'stages: [prepare, build]',
      '',
      'jobs:',
      '  header-3:',
      '    stage: build',
      '    script:',
      '      - pnpm install',
      '      # a comment',
      '',
      '  proxy-4:',
      '    needs: [header-3]',
      'headers:',
      '  - uid: e2eghdr3',
      '    key: X-Orders-Channel',
    ].join('\n'),
  );

  it('names the keys a line is indented under', () => {
    expect(structurePaths(pipeline, 'yaml', [0, 3, 4, 6])).toEqual([
      [],
      ['jobs'],
      ['jobs', 'header-3'],
      ['jobs', 'header-3', 'script'],
    ]);
  });

  it('keeps the place through a comment and an empty line, and leaves it at a shallower key', () => {
    expect(structurePaths(pipeline, 'yaml', [7, 8, 9, 10])).toEqual([
      ['jobs', 'header-3', 'script'],
      ['jobs', 'header-3', 'script'],
      ['jobs'],
      ['jobs', 'proxy-4'],
    ]);
  });

  it('reads the keys of one list item as peers', () => {
    expect(structurePaths(pipeline, 'yaml', [12, 13])).toEqual([['headers'], ['headers']]);
  });
});

describe('structurePaths — Markdown', () => {
  const handbook = lines(
    [
      '# Team handbook',
      '',
      '## Reviews',
      'Every change is read.',
      '### Small changes',
      'One reader.',
      '```sh',
      '# not a heading',
      '```',
      '## Releases',
      'On the word.',
    ].join('\n'),
  );

  it('names the headings a line stands under', () => {
    expect(structurePaths(handbook, 'markdown', [0, 3, 5])).toEqual([
      [],
      ['Team handbook', 'Reviews'],
      ['Team handbook', 'Reviews', 'Small changes'],
    ]);
  });

  it('reads no heading inside a fence and leaves a section at the next heading of its level', () => {
    expect(structurePaths(handbook, 'markdown', [8, 10])).toEqual([
      ['Team handbook', 'Reviews', 'Small changes'],
      ['Team handbook', 'Releases'],
    ]);
  });
});

describe('structurePaths — a language with no reader', () => {
  it('has no path to say', () => {
    expect(structurePaths(['export {};'], 'typescript', [0])).toBeNull();
    expect(structurePaths(['a line'], 'plaintext', [0])).toBeNull();
  });
});
