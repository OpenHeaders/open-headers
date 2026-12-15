// @vitest-environment jsdom
/**
 * The variable popover's Save, on the Save chord, under a dialog: the
 * popover names the token it hangs from as its place. Opened on a token
 * in the dialog it stands there and takes the press ahead of the
 * dialog's own Save; opened on a token of the page beneath, it is quiet
 * and the dialog's Save answers.
 */

import type { Collection, Variable } from '@openheaders/core/types';
import { useSaveKey } from '@openheaders/ui/shared/hooks/dom/useSaveKey';
import type { VariableLookupResult } from '@openheaders/ui/shared/hooks/variables/useVariableLookup';
import VariableHoverPopover from '@openheaders/ui/workbench/components/template-input/VariableHoverPopover';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, render } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../helpers/resize-observer';

const h = vi.hoisted(() => ({
  lookup: null as VariableLookupResult | null,
  collections: [] as Collection[],
}));

vi.mock('@openheaders/ui/shared/hooks/variables/useVariableLookup', () => ({
  useVariableLookup: () => h.lookup,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRules', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/shared/hooks/readers/useRules')>();
  return { ...actual, useRules: () => ({ ...actual.useRules(), localCollections: h.collections }) };
});

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/shared/hooks/readers/useRequests')>();
  return { ...actual, useRequests: () => ({ ...actual.useRequests(), collections: h.collections }) };
});

const TOKEN: Variable = { uid: 'var-token', name: 'token', value: 'first', type: 'default' };

/** A reference the resolver found in an environment. */
const KEPT: VariableLookupResult = {
  reference: 'token',
  namespace: null,
  name: 'token',
  active: { value: 'first', scope: 'environment', isSensitive: false },
  candidates: [
    { scope: 'environment', envUid: 'envstage', envName: 'staging', isActive: true, isDefault: false, variable: TOKEN },
  ],
  activeEnvName: 'staging',
  defaultEnvName: null,
};

/** A dialog's own Save, declared before a popover is opened over it. */
function DialogSave({ onSave, dialog }: { onSave: () => void; dialog: HTMLElement }): null {
  useSaveKey(onSave, true, () => dialog);
  return null;
}

function shownDialog(): HTMLElement {
  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  document.body.append(dialog);
  return dialog;
}

function tokenIn(parent: HTMLElement): HTMLElement {
  const token = document.createElement('span');
  parent.append(token);
  return token;
}

/** Dispatch the Save chord; `true` when the press was left as it came. */
const pressSave = (): boolean =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', metaKey: true, cancelable: true }));

function openPopoverOver(dialog: HTMLElement, token: HTMLElement, dialogSave: () => void): void {
  render(
    <App>
      <DialogSave onSave={dialogSave} dialog={dialog} />
      <VariableHoverPopover anchorEl={token} reference="token" onClose={vi.fn()} />
    </App>,
  );
  if (document.querySelector('[data-variable-popover-root]') === null) throw new Error('the popover is not shown');
}

beforeEach(() => {
  h.lookup = KEPT;
  h.collections = [];
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe('the variable popover, at a press of Save under a dialog', () => {
  it('takes the press ahead of the dialog’s own Save when its token is in the dialog', () => {
    const dialog = shownDialog();
    const dialogSave = vi.fn<() => void>();
    openPopoverOver(dialog, tokenIn(dialog), dialogSave);

    expect(pressSave()).toBe(false);
    expect(dialogSave).not.toHaveBeenCalled();
  });

  it('is quiet when its token is on the page beneath: the dialog’s Save answers', () => {
    const dialog = shownDialog();
    const dialogSave = vi.fn<() => void>();
    openPopoverOver(dialog, tokenIn(document.body), dialogSave);

    expect(pressSave()).toBe(false);
    expect(dialogSave).toHaveBeenCalledTimes(1);
  });
});
