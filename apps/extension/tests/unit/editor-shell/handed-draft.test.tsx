/**
 * The reprime hook's door for a handed version: an editor shows it as an
 * unsaved draft over the saved item — its own `populate` lays it in, the
 * baseline stays the saved item's — and says what became of it.
 *
 * The editor here is the environment editor's shape in small: a draft of
 * the variables, dirty derived by the hook.
 */

import type { NotAcceptedVersion } from '@openheaders/core/protocol';
import { ENVIRONMENT_ENTITY_TYPE, REQUEST_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Environment, Variable } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import { ActiveFieldFocusProvider } from '@openheaders/ui/shared/awareness/ActiveFieldFocus';
import { handDraft, handedItemOf, useReprime } from '@openheaders/ui/shared/editor-shell';
import { act, renderHook } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

const SAVED_ROW: Variable = { uid: 'var00001', name: 'API_BASE', value: 'https://api.openheaders.io', type: 'default' };
const OWN_ROW: Variable = {
  uid: 'var00001',
  name: 'API_BASE',
  value: 'https://staging.openheaders.io',
  type: 'default',
};
const TYPED_ROW: Variable = {
  uid: 'var00001',
  name: 'API_BASE',
  value: 'https://typed.openheaders.io',
  type: 'default',
};

function environment(uid: string, variables: Variable[], name = 'Staging'): Environment {
  return { schemaVersion: 5, uid, path: `staging-${uid}`, name, variables };
}

function versionOf(item: Environment): NotAcceptedVersion {
  return { itemType: ENVIRONMENT_ENTITY_TYPE, item };
}

const signature = (variables: readonly Variable[]): string => JSON.stringify(variables);

type Reader = (version: NotAcceptedVersion) => Environment | null;

interface EditorProps {
  saved: Environment | null;
  uid: string;
  handed?: Reader;
}

function useEnvironmentEditor({ saved, uid, handed }: EditorProps) {
  const [draft, setDraft] = useState<Variable[]>(() => saved?.variables ?? []);
  const reprime = useReprime<Environment>({
    liveEntity: saved,
    scope: { entityType: ENVIRONMENT_ENTITY_TYPE, entityId: uid },
    enabled: saved !== null,
    formFingerprint: signature(draft),
    signature: (entity) => signature(entity.variables),
    populate: (entity) => setDraft(entity.variables),
    handed,
  });
  return { draft, setDraft, isDirty: reprime.isDirty, primedFingerprint: reprime.primedFingerprint };
}

const wrapper = ({ children }: { children: ReactNode }): ReactNode => (
  <ActiveFieldFocusProvider>{children}</ActiveFieldFocusProvider>
);

const READS_ENVIRONMENT = handedItemOf(ENVIRONMENT_ENTITY_TYPE);

function mount(initialProps: EditorProps) {
  return renderHook((props: EditorProps) => useEnvironmentEditor(props), { wrapper, initialProps });
}

describe('a version handed to a mounted editor', () => {
  it('becomes its unsaved draft, the saved item still its baseline', () => {
    const saved = environment('env10001', [SAVED_ROW]);
    const { result } = mount({ saved, uid: saved.uid, handed: READS_ENVIRONMENT });
    expect(result.current.isDirty).toBe(false);
    const told = vi.fn();

    act(() => handDraft(saved.uid, versionOf(environment(saved.uid, [OWN_ROW])), told));

    expect(result.current.draft).toEqual([OWN_ROW]);
    expect(result.current.isDirty).toBe(true);
    expect(result.current.primedFingerprint).toBe(signature([SAVED_ROW]));
    expect(told.mock.calls).toEqual([['shown']]);
  });

  it('is clean again once the saved item reads as the draft does', () => {
    const saved = environment('env10002', [SAVED_ROW]);
    const own = environment(saved.uid, [OWN_ROW]);
    const { result, rerender } = mount({ saved, uid: saved.uid, handed: READS_ENVIRONMENT });
    act(() => handDraft(saved.uid, versionOf(own), vi.fn()));
    expect(result.current.isDirty).toBe(true);

    act(() => rerender({ saved: own, uid: saved.uid, handed: READS_ENVIRONMENT }));

    expect(result.current.isDirty).toBe(false);
    expect(result.current.draft).toEqual([OWN_ROW]);
  });

  it('is kept through a later save of the item by someone else', () => {
    const saved = environment('env10003', [SAVED_ROW]);
    const { result, rerender } = mount({ saved, uid: saved.uid, handed: READS_ENVIRONMENT });
    act(() => handDraft(saved.uid, versionOf(environment(saved.uid, [OWN_ROW])), vi.fn()));

    act(() => rerender({ saved: environment(saved.uid, [TYPED_ROW]), uid: saved.uid, handed: READS_ENVIRONMENT }));

    expect(result.current.draft).toEqual([OWN_ROW]);
    expect(result.current.isDirty).toBe(true);
  });
});

describe('a version handed before its editor is mounted', () => {
  it('is laid in once the form has settled on the saved item, and reads as unsaved', () => {
    const saved = environment('env10004', [SAVED_ROW]);
    const told = vi.fn();
    handDraft(saved.uid, versionOf(environment(saved.uid, [OWN_ROW])), told);

    const { result } = mount({ saved, uid: saved.uid, handed: READS_ENVIRONMENT });

    expect(result.current.draft).toEqual([OWN_ROW]);
    expect(result.current.isDirty).toBe(true);
    expect(result.current.primedFingerprint).toBe(signature([SAVED_ROW]));
    expect(told.mock.calls).toEqual([['shown']]);
  });

  it('waits for the saved item where the editor has none yet', () => {
    const saved = environment('env10005', [SAVED_ROW]);
    const told = vi.fn();
    handDraft(saved.uid, versionOf(environment(saved.uid, [OWN_ROW])), told);
    const { result, rerender } = mount({ saved: null, uid: saved.uid, handed: READS_ENVIRONMENT });
    expect(told).not.toHaveBeenCalled();

    act(() => rerender({ saved, uid: saved.uid, handed: READS_ENVIRONMENT }));

    expect(result.current.draft).toEqual([OWN_ROW]);
    expect(result.current.isDirty).toBe(true);
    expect(told.mock.calls).toEqual([['shown']]);
  });
});

describe('a version the editor does not lay in', () => {
  it('leaves unsaved typing as it was, and says so', () => {
    const saved = environment('env10006', [SAVED_ROW]);
    const { result } = mount({ saved, uid: saved.uid, handed: READS_ENVIRONMENT });
    act(() => result.current.setDraft([TYPED_ROW]));
    expect(result.current.isDirty).toBe(true);
    const told = vi.fn();

    act(() => handDraft(saved.uid, versionOf(environment(saved.uid, [OWN_ROW])), told));

    expect(result.current.draft).toEqual([TYPED_ROW]);
    expect(told.mock.calls).toEqual([['typing-kept']]);
  });

  it('says nothing shows where the version changes nothing the draft holds', () => {
    const saved = environment('env10007', [SAVED_ROW]);
    const { result } = mount({ saved, uid: saved.uid, handed: READS_ENVIRONMENT });
    const told = vi.fn();

    act(() => handDraft(saved.uid, versionOf(environment(saved.uid, [SAVED_ROW], 'Renamed')), told));

    expect(result.current.draft).toEqual([SAVED_ROW]);
    expect(result.current.isDirty).toBe(false);
    expect(told.mock.calls).toEqual([['nothing-to-show']]);
  });

  it('says nothing shows where its reader answers no item', () => {
    const saved = environment('env10008', [SAVED_ROW]);
    const { result } = mount({ saved, uid: saved.uid, handed: () => null });
    const told = vi.fn();

    act(() => handDraft(saved.uid, versionOf(environment(saved.uid, [OWN_ROW])), told));

    expect(result.current.draft).toEqual([SAVED_ROW]);
    expect(result.current.isDirty).toBe(false);
    expect(told.mock.calls).toEqual([['nothing-to-show']]);
  });

  it('is not taken by an editor of another kind under the same id', () => {
    const saved = environment('env10009', [SAVED_ROW]);
    const { result } = mount({ saved, uid: saved.uid, handed: READS_ENVIRONMENT });
    const told = vi.fn();
    const request = buildEmptyRequest({ uid: saved.uid, path: 'requests/sign-in', name: 'Sign in' });

    act(() => handDraft(saved.uid, { itemType: REQUEST_ENTITY_TYPE, item: request }, told));

    expect(result.current.draft).toEqual([SAVED_ROW]);
    expect(told).not.toHaveBeenCalled();
  });
});

describe('an editor with no reader', () => {
  it('takes no version: it waits for one that has', () => {
    const saved = environment('env10010', [SAVED_ROW]);
    const told = vi.fn();
    const plain = mount({ saved, uid: saved.uid });

    act(() => handDraft(saved.uid, versionOf(environment(saved.uid, [OWN_ROW])), told));

    expect(plain.result.current.draft).toEqual([SAVED_ROW]);
    expect(told).not.toHaveBeenCalled();
    plain.unmount();

    const reading = mount({ saved, uid: saved.uid, handed: READS_ENVIRONMENT });
    expect(reading.result.current.draft).toEqual([OWN_ROW]);
    expect(told.mock.calls).toEqual([['shown']]);
  });
});
