import { computeChanges, splitLines } from '@openheaders/ui/shared/band-diff/model/changes';
import { changeKey, partialText, revertedText } from '@openheaders/ui/shared/band-diff/model/partial-text';
import { describe, expect, it } from 'vitest';

const changesOf = (oldText: string, newText: string) =>
  computeChanges(splitLines(oldText), splitLines(newText), 'none');
const take = (oldText: string, newText: string, ...taken: number[]): string =>
  partialText(oldText, newText, changesOf(oldText, newText), (index) => taken.includes(index));

// Three changes: line 2 modified, a line added after line 4, line 6 deleted.
const OLD = 'name: John Doe\nhost: openheaders.io\nport: 443\ntls: true\nretries: 2\nlegacy: yes\nend: here\n';
const NEW = 'name: John Doe\nhost: api.openheaders.io\nport: 443\ntls: true\ntimeout: 30\nretries: 2\nend: here\n';

describe('partialText', () => {
  it('reads three changes in the pair', () => {
    expect(changesOf(OLD, NEW).map((change) => change.kind)).toEqual(['modified', 'added', 'deleted']);
  });

  it('is the old text with no change taken and the new text with every change taken', () => {
    expect(take(OLD, NEW)).toBe(OLD);
    expect(take(OLD, NEW, 0, 1, 2)).toBe(NEW);
  });

  it('takes a modified line alone', () => {
    expect(take(OLD, NEW, 0)).toBe(OLD.replace('host: openheaders.io', 'host: api.openheaders.io'));
  });

  it('takes an added line alone, and a deleted line alone', () => {
    expect(take(OLD, NEW, 1)).toBe(OLD.replace('tls: true\n', 'tls: true\ntimeout: 30\n'));
    expect(take(OLD, NEW, 2)).toBe(OLD.replace('legacy: yes\n', ''));
  });

  it('takes two of three and leaves the third as the old text has it', () => {
    expect(take(OLD, NEW, 0, 2)).toBe(NEW.replace('timeout: 30\n', ''));
  });

  it('keeps each line’s own separator, and the old text’s on the lines it leaves', () => {
    const oldText = 'one\r\ntwo\r\nthree\r\n';
    const newText = 'one\nTWO\nthree\nfour\n';
    expect(changesOf(oldText, newText)).toHaveLength(2);
    expect(take(oldText, newText, 0)).toBe('one\r\nTWO\nthree\r\n');
    expect(take(oldText, newText, 1)).toBe('one\r\ntwo\r\nthree\r\nfour\n');
  });

  it('gives the old text’s last line a separator when a taken change adds a line after it', () => {
    expect(take('one\ntwo', 'one\ntwo\nthree', 0)).toBe('one\ntwo\nthree');
    expect(take('one', 'one\r\ntwo', 0)).toBe('one\r\ntwo');
    expect(take('one', 'one\ntwo')).toBe('one');
  });

  it('ends as the new text ends when the change at the end is taken, and as the old one when it is not', () => {
    expect(take('one\ntwo\n', 'one\ntwo', 0)).toBe('one\ntwo');
    expect(take('one\ntwo\n', 'one\ntwo')).toBe('one\ntwo\n');
    expect(take('one\ntwo', 'one', 0)).toBe('one');
    expect(take('one\ntwo', 'one\ntwo\n', 0)).toBe('one\ntwo\n');
  });

  it('makes a text of an empty old side and takes a whole text away', () => {
    expect(take('', 'one\ntwo\n', 0)).toBe('one\ntwo\n');
    expect(take('', 'one\ntwo\n')).toBe('');
    expect(take('one\ntwo\n', '', 0)).toBe('');
  });
});

describe('changeKey', () => {
  const keys = (oldText: string, newText: string): string[] =>
    changesOf(oldText, newText).map((change) => changeKey(change, splitLines(newText)));

  it('is one key for each change of a pair', () => {
    expect(new Set(keys(OLD, NEW)).size).toBe(3);
  });

  it('stays with a change while the new text is worked on elsewhere', () => {
    // Two lines stand over the pair, so an edit of the first is a change of its own.
    const head = 'owner: John Doe\nteam: openheaders\n';
    const before = keys(head + OLD, head + NEW);
    const after = keys(head + OLD, head.replace('owner: John Doe', 'owner: John A. Doe') + NEW);
    expect(after).toHaveLength(4);
    expect(after.slice(1)).toEqual(before);
  });

  it('is another key once the change’s own new lines are edited', () => {
    const edited = NEW.replace('host: api.openheaders.io', 'host: eu.openheaders.io');
    expect(keys(OLD, edited)[0]).not.toBe(keys(OLD, NEW)[0]);
    expect(keys(OLD, edited).slice(1)).toEqual(keys(OLD, NEW).slice(1));
  });
});

describe('revertedText', () => {
  const giveUp = (oldText: string, newText: string, reverted: number): string =>
    revertedText(oldText, newText, changesOf(oldText, newText), reverted);

  it('gives a modified line up alone: every other change stays as the new text has it', () => {
    expect(giveUp(OLD, NEW, 0)).toBe(NEW.replace('host: api.openheaders.io', 'host: openheaders.io'));
  });

  it('takes an added line away, and puts a deleted line back where it stood', () => {
    expect(giveUp(OLD, NEW, 1)).toBe(NEW.replace('timeout: 30\n', ''));
    expect(giveUp(OLD, NEW, 2)).toBe(NEW.replace('retries: 2\n', 'retries: 2\nlegacy: yes\n'));
  });

  it('is the old text once each change has been given up in turn, the last first', () => {
    const once = giveUp(OLD, NEW, 2);
    const twice = giveUp(OLD, once, 1);
    expect(giveUp(OLD, twice, 0)).toBe(OLD);
  });

  it('keeps the new text’s own separators on the lines it leaves, and the old line comes with its own', () => {
    const oldText = 'a\nb\nc\n';
    const newText = 'a\r\nB\r\nc\r\nd\r\n';
    expect(changesOf(oldText, newText).map((change) => change.kind)).toEqual(['modified', 'added']);
    expect(giveUp(oldText, newText, 0)).toBe('a\r\nb\nc\r\nd\r\n');
    expect(giveUp(oldText, newText, 1)).toBe('a\r\nB\r\nc\r\n');
  });

  it('ends as the old text ends where the change given up is the text’s end', () => {
    expect(giveUp('a\nb', 'a\nB\n', 0)).toBe('a\nb');
    expect(giveUp('a\nb\n', 'a\nB', 0)).toBe('a\nb\n');
  });

  it('is the new text for a change the pair does not hold', () => {
    expect(giveUp(OLD, NEW, 3)).toBe(NEW);
  });
});
