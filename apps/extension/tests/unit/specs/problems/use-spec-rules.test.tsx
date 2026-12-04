// @vitest-environment jsdom
/**
 * The rules as a spec's tab asks for them — a host that runs none says
 * nothing, or that the rules run elsewhere where it declared so; a host
 * that runs them is asked after each read of an OpenAPI or AsyncAPI
 * text that reads, under the tab's own name; the standing is pending
 * until the first answer, the last answer stays while the next check is
 * out, and an answer counts only for the latest text asked; a text that
 * stops reading is said nothing of, and the last answer shows again
 * once it reads; a person's ask goes through the host's second door and
 * says so until it is answered. A check carries the workspace's rules
 * file as text: nothing is asked until the file is known, a rules file
 * that changes or leaves is a new ask for the text that stands, an
 * answer under the rules that were counts for nothing, and the standing
 * keeps how each answered check stood to the file.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { RuleFinding } from '@openheaders/spec-rules/finding';
import { installSpecRulesHost, type RulesCheckOutcome, type SpecRulesHost } from '@openheaders/spec-rules/host';
import type { RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';
import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { useSpecRules } from '@openheaders/ui/workbench/components/specs/problems/use-spec-rules';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

const TEXT = 'openapi: 3.1.0\npaths: {}\n';
const LATER = 'openapi: 3.1.0\ninfo: {}\npaths: {}\n';

const HOUSE_RULES = '# Payments house rules\nrules:\n  operation-description: error\n';
const LATER_RULES = `${HOUSE_RULES}  operation-tags: warn\n`;

const NOT_KNOWN: SpecRulesFile = { known: false };
const NO_RULES_FILE: SpecRulesFile = { known: true, text: null };
const rulesFile = (text: string): SpecRulesFile => ({ known: true, text });

const FINDING: RuleFinding = {
  rule: 'info-contact',
  grade: 'warning',
  message: 'Info object must have "contact" object.',
  span: { start: { line: 0, character: 0 }, end: { line: 0, character: 7 } },
};

interface Ask {
  door: 'check' | 'checkAgain';
  asker: string;
  text: string;
  format: string;
  rules: string | null;
  answer(outcome: RulesCheckOutcome): Promise<void>;
}

/** A spec's tab asks about its own text, never about the rules file by itself. */
const notASpecTabsAsk: SpecRulesHost['checkRulesFile'] = () =>
  Promise.reject(new Error("a spec's tab asked about the rules file by itself"));

/** A host whose checks stay out until the case answers them. */
function installFakeHost(): Ask[] {
  const asks: Ask[] = [];
  const door =
    (name: Ask['door']): SpecRulesHost['check'] =>
    (asker, text, format, rules) =>
      new Promise((settle) => {
        asks.push({
          door: name,
          asker,
          text,
          format,
          rules,
          answer: async (outcome) => {
            await act(async () => settle(outcome));
          },
        });
      });
  installSpecRulesHost({
    check: door('check'),
    checkAgain: door('checkAgain'),
    checkRulesFile: notASpecTabsAsk,
    checkRulesFileAgain: notASpecTabsAsk,
  });
  return asks;
}

const findings = (...found: RuleFinding[]): RulesCheckOutcome => ({
  kind: 'findings',
  findings: found,
  leftOut: 0,
  rulesFile: { kind: 'none' },
});

interface Shown {
  text: string | null;
  reads: boolean;
  /** The workspace's rules file; a workspace with none where a case says nothing. */
  rules?: SpecRulesFile;
}

function mount(initial: Shown, format: 'openapi-3.1' | 'asyncapi' | 'graphql' = 'openapi-3.1') {
  return renderHook(({ text, reads, rules = NO_RULES_FILE }: Shown) => useSpecRules(text, format, reads, rules), {
    initialProps: initial,
  });
}

afterEach(() => {
  cleanup();
  installSpecRulesHost(null);
  unregisterCapability('specRulesElsewhere');
});

describe('useSpecRules — a host that runs no rules', () => {
  it('says nothing, and its press asks nobody', () => {
    const { result } = mount({ text: TEXT, reads: true });
    expect(result.current).toMatchObject({ standing: { kind: 'none' }, runHere: false });
    act(() => result.current.checkAgain());
    expect(result.current.standing).toEqual({ kind: 'none' });
  });

  it('says the rules run elsewhere where the host declared it, for a format that has rules', () => {
    registerCapability('specRulesElsewhere', () => true);
    expect(mount({ text: TEXT, reads: true }).result.current).toMatchObject({
      standing: { kind: 'elsewhere', format: 'openapi' },
      runHere: false,
    });
    expect(mount({ text: TEXT, reads: true }, 'asyncapi').result.current.standing).toEqual({
      kind: 'elsewhere',
      format: 'asyncapi',
    });
    expect(mount({ text: 'type Query { a: ID }', reads: true }, 'graphql').result.current.standing).toEqual({
      kind: 'none',
    });
  });
});

describe('useSpecRules — a host that runs the rules', () => {
  it('asks for a text that reads, under the tab’s own name, and is pending until the answer', async () => {
    const asks = installFakeHost();
    const { result } = mount({ text: TEXT, reads: true });
    expect(result.current).toMatchObject({ standing: { kind: 'pending' }, runHere: true });
    expect(asks).toHaveLength(1);
    expect(asks[0]).toMatchObject({ door: 'check', text: TEXT, format: 'openapi', rules: null });
    expect(asks[0].asker).not.toBe('');

    await asks[0].answer(findings(FINDING));
    expect(result.current.standing).toMatchObject({ kind: 'ran', format: 'openapi', leftOut: 0 });
    expect(result.current.standing).toHaveProperty('problems.0.source', { rule: 'info-contact' });
  });

  it('asks nothing for a format with no rules, before the first read, or for a text that does not read', () => {
    const asks = installFakeHost();
    expect(mount({ text: 'type Query { a: ID }', reads: true }, 'graphql').result.current).toMatchObject({
      standing: { kind: 'none' },
      runHere: false,
    });
    expect(mount({ text: null, reads: false }).result.current.standing).toEqual({ kind: 'none' });
    expect(mount({ text: 'paths: one: two', reads: false }).result.current).toMatchObject({
      standing: { kind: 'none' },
      runHere: true,
    });
    expect(asks).toHaveLength(0);
  });

  it('gives two tabs two names', () => {
    const asks = installFakeHost();
    mount({ text: TEXT, reads: true });
    mount({ text: LATER, reads: true });
    expect(asks).toHaveLength(2);
    expect(asks[0].asker).not.toBe(asks[1].asker);
  });

  it('keeps the last answer while the next check is out, and takes an answer only for the latest text', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: TEXT, reads: true });
    await asks[0].answer(findings(FINDING));
    const first = result.current.standing;

    rerender({ text: LATER, reads: true });
    expect(asks).toHaveLength(2);
    expect(asks[1]).toMatchObject({ text: LATER, asker: asks[0].asker });
    expect(result.current.standing).toBe(first);

    rerender({ text: TEXT, reads: true });
    await asks[1].answer(findings());
    expect(result.current.standing).toBe(first);
    await asks[2].answer(findings());
    expect(result.current.standing).toMatchObject({ kind: 'ran', problems: [] });
  });

  it('says nothing of a text that does not read, and shows the last answer again while the next check is out', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: TEXT, reads: true });
    await asks[0].answer(findings(FINDING));
    const last = result.current.standing;

    rerender({ text: 'paths: one: two', reads: false });
    expect(result.current.standing).toEqual({ kind: 'none' });
    expect(asks).toHaveLength(1);

    rerender({ text: LATER, reads: true });
    expect(asks).toHaveLength(2);
    expect(result.current.standing).toBe(last);
    await asks[1].answer(findings());
    expect(result.current.standing).toMatchObject({ kind: 'ran', problems: [] });
  });

  it('is pending when a text reads for the first time after one that did not', () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: 'paths: one: two', reads: false });
    rerender({ text: TEXT, reads: true });
    expect(result.current.standing).toEqual({ kind: 'pending' });
    expect(asks).toHaveLength(1);
  });

  it('says the rules were given up or could not run', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: TEXT, reads: true });
    await asks[0].answer({ kind: 'gave-up' });
    expect(result.current.standing).toEqual({ kind: 'gave-up' });
    rerender({ text: LATER, reads: true });
    await asks[1].answer({ kind: 'failed', error: 'The room did not load.' });
    expect(result.current.standing).toEqual({ kind: 'failed', error: 'The room did not load.' });
  });

  it('asks again through the host’s second door when a person asks, and says so until the answer', async () => {
    const asks = installFakeHost();
    const { result } = mount({ text: TEXT, reads: true });
    await asks[0].answer({ kind: 'gave-up' });
    act(() => result.current.checkAgain());
    expect(result.current.standing).toEqual({ kind: 'asked-again' });
    expect(asks[1]).toMatchObject({
      door: 'checkAgain',
      text: TEXT,
      format: 'openapi',
      rules: null,
      asker: asks[0].asker,
    });
    await asks[1].answer(findings(FINDING));
    expect(result.current.standing).toMatchObject({ kind: 'ran' });
  });

  it('keeps what stands when a check is answered as superseded', async () => {
    const asks = installFakeHost();
    const { result } = mount({ text: TEXT, reads: true });
    await asks[0].answer({ kind: 'superseded' });
    expect(result.current.standing).toEqual({ kind: 'pending' });
  });

  it('takes no answer after the tab is gone', async () => {
    const asks = installFakeHost();
    const { result, unmount } = mount({ text: TEXT, reads: true });
    unmount();
    await asks[0].answer(findings(FINDING));
    expect(result.current.standing).toEqual({ kind: 'pending' });
  });
});

describe('useSpecRules — the workspace’s rules file', () => {
  it('asks nothing until the rules file is known, pending meanwhile, then asks once with its text', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: TEXT, reads: true, rules: NOT_KNOWN });
    expect(result.current).toMatchObject({ standing: { kind: 'pending' }, runHere: true });
    expect(asks).toHaveLength(0);

    rerender({ text: LATER, reads: true, rules: NOT_KNOWN });
    expect(asks).toHaveLength(0);

    rerender({ text: LATER, reads: true, rules: rulesFile(HOUSE_RULES) });
    expect(asks).toHaveLength(1);
    expect(asks[0]).toMatchObject({ door: 'check', text: LATER, format: 'openapi', rules: HOUSE_RULES });
    await asks[0].answer(findings(FINDING));
    expect(result.current.standing).toMatchObject({ kind: 'ran' });
  });

  it('keeps how each answered check stood to the rules file', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: TEXT, reads: true, rules: rulesFile(HOUSE_RULES) });
    await asks[0].answer({ kind: 'findings', findings: [FINDING], leftOut: 0, rulesFile: { kind: 'read' } });
    expect(result.current.standing).toMatchObject({ kind: 'ran', rulesFile: { kind: 'read' } });

    const refused: RulesFileStanding = {
      kind: 'refused',
      refusals: [{ reason: 'unknown-function', about: 'houseCheck', line: 4 }],
    };
    rerender({ text: TEXT, reads: true, rules: rulesFile(LATER_RULES) });
    await asks[1].answer({ kind: 'findings', findings: [], leftOut: 0, rulesFile: refused });
    expect(result.current.standing).toMatchObject({ kind: 'ran', rulesFile: refused });

    rerender({ text: TEXT, reads: true, rules: NO_RULES_FILE });
    await asks[2].answer(findings());
    expect(result.current.standing).toMatchObject({ kind: 'ran', rulesFile: { kind: 'none' } });
  });

  it('asks with none once the workspace is known to have no rules file', () => {
    const asks = installFakeHost();
    const { rerender } = mount({ text: TEXT, reads: true, rules: NOT_KNOWN });
    rerender({ text: TEXT, reads: true, rules: NO_RULES_FILE });
    expect(asks).toHaveLength(1);
    expect(asks[0].rules).toBeNull();
  });

  it('asks an empty rules file as a text, not as none', () => {
    const asks = installFakeHost();
    mount({ text: TEXT, reads: true, rules: rulesFile('') });
    expect(asks[0].rules).toBe('');
  });

  it('asks again for the text that stands when the rules file changes, and when it leaves', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: TEXT, reads: true, rules: rulesFile(HOUSE_RULES) });
    await asks[0].answer(findings(FINDING));
    const first = result.current.standing;

    rerender({ text: TEXT, reads: true, rules: rulesFile(LATER_RULES) });
    expect(asks).toHaveLength(2);
    expect(asks[1]).toMatchObject({ door: 'check', text: TEXT, rules: LATER_RULES, asker: asks[0].asker });
    expect(result.current.standing).toBe(first);

    rerender({ text: TEXT, reads: true, rules: NO_RULES_FILE });
    expect(asks).toHaveLength(3);
    expect(asks[2]).toMatchObject({ door: 'check', text: TEXT, rules: null });
    await asks[2].answer(findings());
    expect(result.current.standing).toMatchObject({ kind: 'ran', problems: [] });
  });

  it('asks nothing new for a rules file that is told again unchanged', () => {
    const asks = installFakeHost();
    const { rerender } = mount({ text: TEXT, reads: true, rules: rulesFile(HOUSE_RULES) });
    rerender({ text: TEXT, reads: true, rules: rulesFile(HOUSE_RULES) });
    expect(asks).toHaveLength(1);
  });

  it('takes no answer given under the rules that were', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: TEXT, reads: true, rules: rulesFile(HOUSE_RULES) });
    rerender({ text: TEXT, reads: true, rules: rulesFile(LATER_RULES) });
    await asks[0].answer(findings(FINDING));
    expect(result.current.standing).toEqual({ kind: 'pending' });
    await asks[1].answer(findings());
    expect(result.current.standing).toMatchObject({ kind: 'ran', problems: [] });
  });

  it('carries the rules file through the host’s second door when a person asks', async () => {
    const asks = installFakeHost();
    const { result } = mount({ text: TEXT, reads: true, rules: rulesFile(HOUSE_RULES) });
    await asks[0].answer({ kind: 'gave-up' });
    act(() => result.current.checkAgain());
    expect(asks[1]).toMatchObject({ door: 'checkAgain', text: TEXT, rules: HOUSE_RULES });
  });

  it('is tried again under new rules after the rules were given up on the text', async () => {
    const asks = installFakeHost();
    const { result, rerender } = mount({ text: TEXT, reads: true, rules: rulesFile(HOUSE_RULES) });
    await asks[0].answer({ kind: 'gave-up' });
    expect(result.current.standing).toEqual({ kind: 'gave-up' });
    rerender({ text: TEXT, reads: true, rules: rulesFile(LATER_RULES) });
    expect(asks).toHaveLength(2);
    expect(asks[1]).toMatchObject({ door: 'check', rules: LATER_RULES });
  });
});
