// @vitest-environment jsdom
/**
 * The rules file's own text as its tab asks about it — a host that runs
 * no rules says nothing, or that a rules file is read elsewhere where it
 * declared so; a host that runs them is asked about each text through
 * the door of the rules file alone, under the tab's own name; the
 * standing is pending until the first answer, the last answer stays
 * while the next ask is out, and an answer counts only for the latest
 * text asked; a refused text's rows are placed in the text that was
 * asked about; with no text nothing is asked and nothing said, and a
 * text that leaves takes its answer with it; a person's ask goes through
 * the host's second door and says so until it is answered.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { installSpecRulesHost, type RulesFileCheckOutcome, type SpecRulesHost } from '@openheaders/spec-rules/host';
import { useRulesFileCheck } from '@openheaders/ui/workbench/components/specs/rules-file/use-rules-file-check';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

const TEXT = '# Payments house rules\nrules:\n  operation-description: error\n';
const LATER = `${TEXT}  operation-tags: warn\n`;
const BROKEN = 'rules:\n  owner-is-named:\n    then:\n      function: checkOwner\n';

const READ: RulesFileCheckOutcome = { kind: 'read' };
const REFUSED: RulesFileCheckOutcome = {
  kind: 'refused',
  refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 3 }],
};

interface Ask {
  door: 'checkRulesFile' | 'checkRulesFileAgain';
  asker: string;
  rules: string;
  answer(outcome: RulesFileCheckOutcome): Promise<void>;
}

/** The rules file's tab asks about its own text, never about a spec's. */
const notTheRulesFileTabsAsk: SpecRulesHost['check'] = () =>
  Promise.reject(new Error("the rules file's tab asked about a spec's text"));

/** A host whose asks stay out until the case answers them. */
function installFakeHost(): Ask[] {
  const asks: Ask[] = [];
  const door =
    (name: Ask['door']): SpecRulesHost['checkRulesFile'] =>
    (asker, rules) =>
      new Promise((settle) => {
        asks.push({
          door: name,
          asker,
          rules,
          answer: async (outcome) => {
            await act(async () => settle(outcome));
          },
        });
      });
  installSpecRulesHost({
    check: notTheRulesFileTabsAsk,
    checkAgain: notTheRulesFileTabsAsk,
    checkRulesFile: door('checkRulesFile'),
    checkRulesFileAgain: door('checkRulesFileAgain'),
  });
  return asks;
}

function mount(initial: string | null) {
  return renderHook(({ text }: { text: string | null }) => useRulesFileCheck(text), {
    initialProps: { text: initial },
  });
}

afterEach(() => {
  cleanup();
  installSpecRulesHost(null);
  unregisterCapability('specRulesElsewhere');
});

describe('useRulesFileCheck — a host that runs no rules', () => {
  it('says nothing, and its press asks nobody', () => {
    const { result } = mount(TEXT);
    expect(result.current).toMatchObject({ standing: { kind: 'none' }, runHere: false });
    act(() => result.current.checkAgain());
    expect(result.current.standing).toEqual({ kind: 'none' });
  });

  it('says a rules file is read elsewhere where the host declared it, and nothing where the tab holds no text', () => {
    registerCapability('specRulesElsewhere', () => true);
    expect(mount(TEXT).result.current).toMatchObject({ standing: { kind: 'elsewhere' }, runHere: false });
    expect(mount(null).result.current).toMatchObject({ standing: { kind: 'none' }, runHere: false });
  });
});

describe('useRulesFileCheck — a host that runs the rules', () => {
  it('asks about the text through the rules file’s own door, under the tab’s name, and is pending until the answer', async () => {
    const asks = installFakeHost();
    const { result } = mount(TEXT);
    expect(result.current).toMatchObject({ standing: { kind: 'pending' }, runHere: true });
    expect(asks).toHaveLength(1);
    expect(asks[0]).toMatchObject({ door: 'checkRulesFile', rules: TEXT });
    expect(asks[0].asker).not.toBe('');

    await asks[0].answer(READ);
    expect(result.current.standing).toEqual({ kind: 'read' });
  });

  it('asks nothing and says nothing where the tab holds no text', () => {
    const asks = installFakeHost();
    const { result } = mount(null);
    expect(result.current).toMatchObject({ standing: { kind: 'none' }, runHere: true });
    act(() => result.current.checkAgain());
    expect(asks).toHaveLength(0);
    expect(result.current.standing).toEqual({ kind: 'none' });
  });

  it('asks about an emptied text as a text', () => {
    const asks = installFakeHost();
    mount('');
    expect(asks).toHaveLength(1);
    expect(asks[0].rules).toBe('');
  });

  it('gives two tabs two names', () => {
    const asks = installFakeHost();
    mount(TEXT);
    mount(LATER);
    expect(asks).toHaveLength(2);
    expect(asks[0].asker).not.toBe(asks[1].asker);
  });

  it('lists a refused text’s refusals as rows placed in the text that was asked about', async () => {
    const asks = installFakeHost();
    const { result } = mount(BROKEN);
    await asks[0].answer(REFUSED);
    expect(result.current.standing).toEqual({
      kind: 'refused',
      rows: [{ reason: 'unknown-function', about: 'checkOwner', place: { start: 41, end: 61, line: 4 } }],
    });
  });

  it('keeps the last answer while the next ask is out, and takes an answer only for the latest text', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount(BROKEN);
    await asks[0].answer(REFUSED);
    const first = result.current.standing;

    rerender({ text: LATER });
    expect(asks).toHaveLength(2);
    expect(asks[1]).toMatchObject({ door: 'checkRulesFile', rules: LATER, asker: asks[0].asker });
    expect(result.current.standing).toBe(first);

    rerender({ text: TEXT });
    await asks[1].answer(READ);
    expect(result.current.standing).toBe(first);
    await asks[2].answer(READ);
    expect(result.current.standing).toEqual({ kind: 'read' });
  });

  it('asks nothing new for a text that is told again unchanged', () => {
    const asks = installFakeHost();
    const { rerender } = mount(TEXT);
    rerender({ text: TEXT });
    expect(asks).toHaveLength(1);
  });

  it('lets a text that leaves take its answer with it, and is pending for the next text', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount(BROKEN);
    await asks[0].answer(REFUSED);

    rerender({ text: null });
    expect(result.current.standing).toEqual({ kind: 'none' });

    rerender({ text: TEXT });
    expect(asks).toHaveLength(2);
    expect(result.current.standing).toEqual({ kind: 'pending' });
    await asks[1].answer(READ);
    expect(result.current.standing).toEqual({ kind: 'read' });
  });

  it('takes no answer for a text that left while its ask was out', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount(BROKEN);
    rerender({ text: null });
    await asks[0].answer(REFUSED);
    expect(result.current.standing).toEqual({ kind: 'none' });

    rerender({ text: TEXT });
    expect(result.current.standing).toEqual({ kind: 'pending' });
  });

  it('says the rules were given up or could not run', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount(TEXT);
    await asks[0].answer({ kind: 'gave-up' });
    expect(result.current.standing).toEqual({ kind: 'gave-up' });
    rerender({ text: LATER });
    await asks[1].answer({ kind: 'failed', error: 'The room did not load.' });
    expect(result.current.standing).toEqual({ kind: 'failed', error: 'The room did not load.' });
  });

  it('asks again through the host’s second door when a person asks, and says so until the answer', async () => {
    const asks = installFakeHost();
    const { result } = mount(TEXT);
    await asks[0].answer({ kind: 'gave-up' });
    act(() => result.current.checkAgain());
    expect(result.current.standing).toEqual({ kind: 'asked-again' });
    expect(asks[1]).toMatchObject({ door: 'checkRulesFileAgain', rules: TEXT, asker: asks[0].asker });
    await asks[1].answer(READ);
    expect(result.current.standing).toEqual({ kind: 'read' });
  });

  it('keeps what stands when an ask is answered as superseded', async () => {
    const asks = installFakeHost();
    const { result } = mount(TEXT);
    await asks[0].answer({ kind: 'superseded' });
    expect(result.current.standing).toEqual({ kind: 'pending' });
  });

  it('takes no answer after the tab is gone', async () => {
    const asks = installFakeHost();
    const { result, unmount } = mount(TEXT);
    unmount();
    await asks[0].answer(READ);
    expect(result.current.standing).toEqual({ kind: 'pending' });
  });
});
