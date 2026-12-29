import { computeChanges, sameness, splitLines } from '@openheaders/ui/shared/band-diff/model/changes';
import { describe, expect, it } from 'vitest';

const base = [
  'name: Health Check',
  'method: GET',
  'url: https://api.openheaders.io/health',
  'headers:',
  '  - key: X-Probe',
  '    value: status',
  '    enabled: true',
  'body:',
  '  type: none',
];
const edit = (at: number, count: number, lines: string[]): string[] => [
  ...base.slice(0, at),
  ...lines,
  ...base.slice(at + count),
];
const trace = ['  - key: X-Trace', '    value: on', '    enabled: true'];

describe('splitLines', () => {
  it('reads an empty text as no line at all', () => {
    expect(splitLines('')).toEqual([]);
  });

  it('keeps the empty last line of a text that ends in a newline', () => {
    expect(splitLines('a\nb\n')).toEqual(['a', 'b', '']);
  });

  it('reads every line ending the same way', () => {
    expect(splitLines('a\r\nb\rc\nd')).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('computeChanges', () => {
  it('finds nothing between two empty texts', () => {
    expect(computeChanges([], [], 'none')).toEqual([]);
  });

  it('reads one changed line as a modified change of one line on each side', () => {
    const next = edit(2, 1, ['url: https://api.openheaders.io/v2/health?verbose=1']);
    expect(computeChanges(base, next, 'none')).toEqual([
      { kind: 'modified', oldStart: 2, oldEnd: 3, newStart: 2, newEnd: 3 },
    ]);
  });

  it('gives added lines an empty old range at the place they go', () => {
    expect(computeChanges(base, edit(7, 0, trace), 'none')).toEqual([
      { kind: 'added', oldStart: 7, oldEnd: 7, newStart: 7, newEnd: 10 },
    ]);
  });

  it('gives deleted lines an empty new range at the place they were', () => {
    expect(computeChanges(edit(7, 0, trace), base, 'none')).toEqual([
      { kind: 'deleted', oldStart: 7, oldEnd: 10, newStart: 7, newEnd: 7 },
    ]);
  });

  it('reads one line that became three as one modified change', () => {
    const next = edit(8, 1, ['  type: json', '  content: |', '    { "probe": true }']);
    expect(computeChanges(base, next, 'none')).toEqual([
      { kind: 'modified', oldStart: 8, oldEnd: 9, newStart: 8, newEnd: 11 },
    ]);
  });

  it('places lines added at the very top and at the very end', () => {
    expect(computeChanges(base, ['schemaVersion: 5', 'uid: e2egreq2', ...base], 'none')).toEqual([
      { kind: 'added', oldStart: 0, oldEnd: 0, newStart: 0, newEnd: 2 },
    ]);
    expect(computeChanges(base, [...base, 'settings:', '  timeoutMs: 5000'], 'none')).toEqual([
      { kind: 'added', oldStart: 9, oldEnd: 9, newStart: 9, newEnd: 11 },
    ]);
  });

  it('places lines deleted at the very top and at the very end', () => {
    expect(computeChanges(['schemaVersion: 5', 'uid: e2egreq2', ...base], base, 'none')).toEqual([
      { kind: 'deleted', oldStart: 0, oldEnd: 2, newStart: 0, newEnd: 0 },
    ]);
    expect(computeChanges([...base, 'settings:', '  timeoutMs: 5000'], base, 'none')).toEqual([
      { kind: 'deleted', oldStart: 9, oldEnd: 11, newStart: 9, newEnd: 9 },
    ]);
  });

  it('keeps a deletion and an addition one line apart as two changes', () => {
    const next = [
      'name: Health Check',
      'url: https://api.openheaders.io/health',
      'auth:',
      '  type: none',
      ...base.slice(3),
    ];
    expect(computeChanges(base, next, 'none')).toEqual([
      { kind: 'deleted', oldStart: 1, oldEnd: 2, newStart: 1, newEnd: 1 },
      { kind: 'added', oldStart: 3, oldEnd: 3, newStart: 2, newEnd: 4 },
    ]);
  });

  it('joins a deleted line and the changed line beside it into one change', () => {
    const next = ['name: Health Check', 'url: https://api.openheaders.io/v2/health', ...base.slice(3)];
    expect(computeChanges(base, next, 'none')).toEqual([
      { kind: 'modified', oldStart: 1, oldEnd: 3, newStart: 1, newEnd: 2 },
    ]);
  });

  it('reads a whole file added or deleted as one change over every line', () => {
    const readme = ['# Team workspace', '', 'Notes for the team.'];
    expect(computeChanges([], readme, 'none')).toEqual([
      { kind: 'added', oldStart: 0, oldEnd: 0, newStart: 0, newEnd: 3 },
    ]);
    expect(computeChanges(readme, [], 'none')).toEqual([
      { kind: 'deleted', oldStart: 0, oldEnd: 3, newStart: 0, newEnd: 0 },
    ]);
  });

  it('shows a newline added at the end of the file as one empty last line', () => {
    expect(computeChanges(splitLines('a\nb'), splitLines('a\nb\n'), 'none')).toEqual([
      { kind: 'added', oldStart: 2, oldEnd: 2, newStart: 2, newEnd: 3 },
    ]);
  });

  describe('with an ignore policy', () => {
    const indented = [
      'name: Health Check',
      'method: GET ',
      'url: https://api.openheaders.io/health',
      'headers:',
      '    - key: X-Probe',
      '      value: status',
      '      enabled: true',
      'body:',
      '  type: none',
    ];

    it('marks whitespace when nothing is ignored', () => {
      expect(computeChanges(base, indented, 'none').map((change) => change.kind)).toEqual(['modified', 'modified']);
    });

    it('finds nothing in an indent and a trailing space once the lines are trimmed', () => {
      expect(computeChanges(base, indented, 'trim')).toEqual([]);
    });

    it('still sees a space inside a line when only the ends are trimmed', () => {
      const spaced = edit(1, 1, ['method:  GET']);
      expect(computeChanges(base, spaced, 'trim')).toHaveLength(1);
      expect(computeChanges(base, spaced, 'whitespace')).toEqual([]);
    });

    it('keeps a blank line as a change when whitespace alone is ignored', () => {
      expect(computeChanges(base, edit(3, 0, ['']), 'whitespace')).toEqual([
        { kind: 'added', oldStart: 3, oldEnd: 3, newStart: 3, newEnd: 4 },
      ]);
    });

    it('finds nothing in a blank line when empty lines are ignored too', () => {
      expect(computeChanges(base, edit(3, 0, ['', '   ']), 'whitespace-and-empty-lines')).toEqual([]);
    });

    it('names a change by the lines of the texts themselves, past the blank lines it ignored', () => {
      const next = ['', '', ...edit(2, 1, ['url: https://api.openheaders.io/v2/health'])];
      expect(computeChanges(base, next, 'whitespace-and-empty-lines')).toEqual([
        { kind: 'modified', oldStart: 2, oldEnd: 3, newStart: 4, newEnd: 5 },
      ]);
    });
  });
});

describe('sameness', () => {
  it('says identical for the same text', () => {
    expect(sameness('a\nb', 'a\nb', [])).toBe('identical');
  });

  it('says line separators when the lines are the same and only their endings differ', () => {
    expect(sameness('a\r\nb', 'a\nb', [])).toBe('line-separators');
  });

  it('says ignored when the texts differ and the policy hid every difference', () => {
    const changes = computeChanges(['a  b'], ['a b'], 'whitespace');
    expect(sameness('a  b', 'a b', changes)).toBe('ignored');
  });

  it('says different as soon as there is a change', () => {
    const changes = computeChanges(['a'], ['b'], 'none');
    expect(sameness('a', 'b', changes)).toBe('different');
  });
});
