// @vitest-environment jsdom
/**
 * The rules file's tab's text as the tab holds it — nothing until the
 * page knows whether the workspace has a rules file; then the saved
 * text, followed while nobody typed in it; typing makes it work; a
 * started rules file is offered to Save and counts as no work until it
 * is typed in.
 */

import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import {
  RULES_FILE_STARTS,
  rulesFileStarter,
} from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-starter';
import { useRulesFileDraft } from '@openheaders/ui/workbench/components/specs/rules-file/use-rules-file-draft';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

const RULES_FILE_STARTER = rulesFileStarter('built-in');
const HOUSE = '# Payments house rules\nrules:\n  operation-description: error\n';
const TEAMMATES = `${HOUSE}  operation-tags: warn\n`;

const NOT_KNOWN: SpecRulesFile = { known: false };
const saved = (text: string | null): SpecRulesFile => ({ known: true, text });

function mount(initial: SpecRulesFile) {
  return renderHook(({ file }: { file: SpecRulesFile }) => useRulesFileDraft(file), {
    initialProps: { file: initial },
  });
}

afterEach(cleanup);

describe('useRulesFileDraft', () => {
  it('holds nothing until the page knows the rules file, then its text', () => {
    const { result, rerender } = mount(NOT_KNOWN);
    expect(result.current).toMatchObject({ text: null, isDirty: false, nothingTyped: false });
    rerender({ file: saved(HOUSE) });
    expect(result.current).toMatchObject({ text: HOUSE, isDirty: false, nothingTyped: false });
  });

  it('holds no text where the workspace has no rules file', () => {
    const { result } = mount(saved(null));
    expect(result.current).toMatchObject({ text: null, isDirty: false, nothingTyped: false });
  });

  it('follows a teammate’s change, and a removal, while nobody typed in it', () => {
    const { result, rerender } = mount(saved(HOUSE));
    rerender({ file: saved(TEAMMATES) });
    expect(result.current).toMatchObject({ text: TEAMMATES, isDirty: false });
    rerender({ file: saved(null) });
    expect(result.current).toMatchObject({ text: null, isDirty: false });
  });

  it('keeps what a person typed while the saved text changes, and is clean once that text is saved', () => {
    const { result, rerender } = mount(saved(HOUSE));
    act(() => result.current.setText('rules: {}\n'));
    expect(result.current).toMatchObject({ text: 'rules: {}\n', isDirty: true, nothingTyped: false });
    rerender({ file: saved(TEAMMATES) });
    expect(result.current).toMatchObject({ text: 'rules: {}\n', isDirty: true });
    rerender({ file: saved('rules: {}\n') });
    expect(result.current).toMatchObject({ text: 'rules: {}\n', isDirty: false });
  });

  it('starts a rules file with the starter text: offered to Save, and no work until it is typed in', () => {
    const { result } = mount(saved(null));
    act(() => result.current.start(RULES_FILE_STARTER));
    expect(result.current).toMatchObject({ text: RULES_FILE_STARTER, isDirty: true, nothingTyped: true });
    act(() => result.current.setText(`${RULES_FILE_STARTER}# ours\n`));
    expect(result.current).toMatchObject({ isDirty: true, nothingTyped: false });
  });

  it('counts the text of every start as nothing typed', () => {
    for (const start of RULES_FILE_STARTS) {
      const { result, unmount } = mount(saved(null));
      act(() => result.current.start(rulesFileStarter(start)));
      expect(result.current).toMatchObject({ text: rulesFileStarter(start), isDirty: true, nothingTyped: true });
      unmount();
    }
  });

  it('is clean once a started rules file is saved', () => {
    const { result, rerender } = mount(saved(null));
    act(() => result.current.start(RULES_FILE_STARTER));
    rerender({ file: saved(RULES_FILE_STARTER) });
    expect(result.current).toMatchObject({ text: RULES_FILE_STARTER, isDirty: false, nothingTyped: false });
  });

  it('keeps a typed-in text when the rules file is removed, as a rules file to save', () => {
    const { result, rerender } = mount(saved(HOUSE));
    act(() => result.current.setText(TEAMMATES));
    rerender({ file: saved(null) });
    expect(result.current).toMatchObject({ text: TEAMMATES, isDirty: true, nothingTyped: false });
  });
});
